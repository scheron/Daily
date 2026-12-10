/*
Storage Architecture (SQLite):

~/Library/Application Support/Daily/
├── db/
│   └── daily.sqlite (SQLite database)
└── assets/ (binary file assets)
*/

import fs from "fs-extra"

import {SYNC_CONFIG} from "@daily/protocol"
import {AsyncMutex, deepMerge} from "@daily/std"

import {logger} from "../utils/logger"
import {RequestLogBuffer} from "../utils/requestLog/RequestLogBuffer"
import {assertSingleActiveProvider, buildSyncRemotes, resolveActiveProvider} from "../utils/sync/syncProvider"
import {EMPTY_CHANGESET} from "../types/storage"
import {createStorageCore} from "./createStorageCore"
import {initDatabase} from "./database/instance"
import {ProviderMigrationService} from "./sync/ProviderMigrationService"
import {ServerProviderService} from "./sync/server/ServerProviderService"
import {SyncEngine} from "./sync/SyncEngine"
import {WorkStorage} from "./WorkStorage"

import type {
  ActorSource,
  Branch,
  DeviceRole,
  File,
  ISODate,
  MigrationDirection,
  MigrationPreview,
  Milestone,
  MoveTaskByOrderParams,
  ProtocolMismatchView,
  ServerConnectionStatus,
  Settings,
  Subtask,
  SubtaskCounts,
  SyncProvider,
  SyncRemote,
  SyncRemoteState,
  SyncSettings,
  SyncStatus,
  Tag,
  Task,
  TaskComment,
  TaskCommentCounts,
  TaskCommentSource,
  TaskEvent,
  TaskRelation,
  TaskRelationSets,
  TaskSearchPage,
  TaskSearchRequest,
  TaskSearchResult,
} from "@daily/protocol"
import type {PartialDeep} from "type-fest"
import type {AppPaths} from "../config/paths"
import type {SqliteDriver} from "../database/SqliteDriver"
import type {Changeset, IStorageController} from "../types/storage"
import type {StorageCore} from "./createStorageCore"
import type {IWorkStorage} from "./IWorkStorage"
import type {AgentTurn, SessionMeta} from "./models/AISessionModel"

export class StorageController implements IStorageController {
  rootDir: string

  private settingsService!: StorageCore["settingsService"]
  private branchesService!: StorageCore["branchesService"]
  private tasksService!: StorageCore["tasksService"]
  private taskRelationsService!: StorageCore["taskRelationsService"]
  private taskCommentsService!: StorageCore["taskCommentsService"]
  private tagsService!: StorageCore["tagsService"]
  private milestonesService!: StorageCore["milestonesService"]
  private filesService!: StorageCore["filesService"]
  private searchService!: StorageCore["searchService"]
  private syncEngine!: SyncEngine
  private serverProvider!: ServerProviderService
  private providerMigration!: ProviderMigrationService
  private localAdapter!: StorageCore["localAdapter"]
  private aiSessionModel!: StorageCore["aiSessionModel"]
  private workStorageInstance!: WorkStorage
  private readonly requestLog = new RequestLogBuffer()
  private readonly _settingsWrites = new AsyncMutex()
  private _remoteConfiguration: string | null = null
  private _stopped = false

  private notifyStorageStatusChange?: (status: SyncStatus, prevStatus: SyncStatus) => void
  private notifyStorageDataChange?: (changeset: Changeset) => void
  private notifySettingsChange?: () => void
  private notifyApprovalRequested?: () => void
  private notifyRevoked?: () => void
  private notifyProtocolMismatchChanged?: (mismatch: ProtocolMismatchView | null) => void
  private notifyRoleChanged?: (role: DeviceRole) => void
  private notifyAgentRequested?: () => void
  private notifyAgentsAcceptedChanged?: (acceptsAgents: boolean) => void
  private notifyConnectionChanged?: (connection: ServerConnectionStatus) => void

  constructor(
    private db: SqliteDriver,
    private paths: AppPaths,
  ) {
    this.rootDir = paths.appDataRoot()
  }

  /** Wires every service off `core` and builds the one `WorkStorage` instance they and every shared tool read and write through — `init()`'s own first step, callable on its own by a test harness that skips the rest of it. */
  attachCore(core: StorageCore): void {
    this.settingsService = core.settingsService
    this.branchesService = core.branchesService
    this.tasksService = core.tasksService
    this.taskRelationsService = core.taskRelationsService
    this.taskCommentsService = core.taskCommentsService
    this.tagsService = core.tagsService
    this.milestonesService = core.milestonesService
    this.filesService = core.filesService
    this.searchService = core.searchService
    this.localAdapter = core.localAdapter
    this.aiSessionModel = core.aiSessionModel
    this.workStorageInstance = new WorkStorage(core, this.db, (changeset) => this.notifyLocalChange(changeset))
  }

  async init(): Promise<void> {
    await fs.ensureDir(this.rootDir)
    await fs.ensureDir(this.paths.assetsDir())

    this.attachCore(createStorageCore(initDatabase(this.db), this.paths))

    this.syncEngine = new SyncEngine(this.localAdapter, [], {
      assetsDir: () => this.paths.assetsDir(),
      onStatusChange: (status: SyncStatus, prevStatus: SyncStatus) => this.notifyStorageStatusChange?.(status, prevStatus),
      onDataChanged: (changeset: Changeset) => {
        this.notifyStorageDataChange?.(changeset)
      },
    })

    this.serverProvider = new ServerProviderService({
      requestLog: this.requestLog,
      loadSettings: () => this.loadSettings(),
      saveSettings: (partial, signal) => this.saveSettings(partial, {signal}),
      onBindingChanged: () => this.applyRemoteConfiguration(),
      runSyncCycle: async (observation) => {
        if (observation) this.syncEngine.observeRevision(observation.revision, observation.reconnected)
        else await this.forceSync()
      },
      onApprovalRequested: () => this.notifyApprovalRequested?.(),
      onAgentRequested: () => this.notifyAgentRequested?.(),
      disableAutoSync: () => this.syncEngine.disableAutoSync(),
      enableAutoSync: () => this.syncEngine.enableAutoSync(),
      onRevoked: () => this.notifyRevoked?.(),
      onProtocolMismatchChanged: (mismatch) => this.notifyProtocolMismatchChanged?.(mismatch),
      onRoleChanged: (role) => this.notifyRoleChanged?.(role),
      onAgentsAcceptedChanged: (acceptsAgents) => this.notifyAgentsAcceptedChanged?.(acceptsAgents),
      onConnectionChanged: (connection) => this.notifyConnectionChanged?.(connection),
    })

    this.providerMigration = new ProviderMigrationService({
      loadSettings: () => this.loadSettings(),
      saveSettings: (partial, migratedRemote) => this.saveSettings(partial, {migratedRemote}),
      loadLocalDocs: () => this.localAdapter.loadAllDocs(),
      buildRemotes: (sync) => buildSyncRemotes(sync, {icloudSyncDir: this.paths.remoteSyncPath(), requestLog: this.requestLog}),
      setRemotes: (remotes) => {
        this._remoteConfiguration = null
        this.syncEngine.setRemotes(remotes)
      },
      getRemoteStates: () => this.syncEngine.getRemoteStates(),
      disableAutoSync: () => this.syncEngine.disableAutoSync(),
      syncOnce: (strategy) => this.syncEngine.syncOnce(strategy),
      applyRemoteConfiguration: () => this.applyRemoteConfiguration(),
      stopProbe: () => this.serverProvider.stopProbe(),
    })

    logger.info(logger.CONTEXT.STORAGE, "Initializing search index")
    await this.searchService.initializeIndex()
    logger.info(logger.CONTEXT.STORAGE, `Search index initialized with ${this.searchService.getIndexSize()} tasks`)
    await this.applyRemoteConfiguration()
  }

  stopSync(): void {
    this._stopped = true
    this.serverProvider?.stopProbe()
    this.syncEngine?.disableAutoSync()
  }

  //#region STORAGE
  setupStorageBroadcasts(callbacks: {
    onStatusChange: (status: SyncStatus, prevStatus: SyncStatus) => void
    onDataChange: (changeset: Changeset) => void
    onSettingsChange: () => void
    onApprovalRequested?: () => void
    onRevoked?: () => void
    onProtocolMismatchChanged?: (mismatch: ProtocolMismatchView | null) => void
    onRoleChanged?: (role: DeviceRole) => void
    onAgentRequested?: () => void
    onAgentsAcceptedChanged?: (acceptsAgents: boolean) => void
    onConnectionChanged?: (connection: ServerConnectionStatus) => void
  }) {
    this.notifyStorageStatusChange = callbacks.onStatusChange
    this.notifyStorageDataChange = callbacks.onDataChange
    this.notifySettingsChange = callbacks.onSettingsChange
    this.notifyApprovalRequested = callbacks.onApprovalRequested
    this.notifyRevoked = callbacks.onRevoked
    this.notifyProtocolMismatchChanged = callbacks.onProtocolMismatchChanged
    this.notifyRoleChanged = callbacks.onRoleChanged
    this.notifyAgentRequested = callbacks.onAgentRequested
    this.notifyAgentsAcceptedChanged = callbacks.onAgentsAcceptedChanged
    this.notifyConnectionChanged = callbacks.onConnectionChanged
  }

  async forceSync() {
    logger.info(logger.CONTEXT.STORAGE, "Force syncing")
    await this.syncEngine.sync("pull")
  }

  getSyncStatus(): SyncStatus {
    return this.syncEngine.syncStatus
  }

  getSyncRemoteStates(): SyncRemoteState[] {
    return this.syncEngine.getRemoteStates()
  }

  /** The Daily Sync Server provider: probing an address, binding this device, peer approval and disconnecting. */
  getServerProvider(): ServerProviderService {
    return this.serverProvider
  }

  /** What a provider holds and how it differs from this Mac, read without activating it or writing to it. */
  async previewMigration(target: Exclude<SyncProvider, "off">): Promise<MigrationPreview> {
    return this.providerMigration.preview(target)
  }

  /** Moves this Mac to another provider, or leaves it on the one it is already syncing with. */
  async migrateProvider(target: SyncProvider, direction: MigrationDirection | null): Promise<void> {
    await this.providerMigration.migrate(target, direction)
  }
  //#endregion

  //#region SETTINGS
  async loadSettings(): Promise<Settings> {
    return this.settingsService.loadSettings()
  }

  async saveSettings(
    newSettings: Partial<Settings>,
    {signal, migratedRemote}: {signal?: AbortSignal; migratedRemote?: SyncRemote} = {},
  ): Promise<void> {
    await this._settingsWrites.runExclusive(async () => {
      if (signal?.aborted) return
      if (newSettings.sync) {
        const current = await this.loadSettings()
        if (signal?.aborted) return
        assertSingleActiveProvider(deepMerge(structuredClone(current.sync), newSettings.sync))
      }

      await this.settingsService.saveSettings(newSettings)
      if (newSettings.sync) await this.applyRemoteConfiguration(migratedRemote)
      this.notifySettingsChange?.()
    })
  }
  //#endregion

  //#region ACTIVITY
  async getTaskHistory(taskId: Task["id"]): Promise<TaskEvent[]> {
    return this.tasksService.getHistoryByTask(taskId)
  }
  //#endregion

  //#region TASKS
  /** Every live task of every project, backlog included. Resolves no project — unlike `getTaskList`, which always narrows to one. */
  async getAllTasks(): Promise<Task[]> {
    return this.tasksService.getTaskList({includeBacklog: true})
  }

  async getTaskList(params?: {from?: ISODate; to?: ISODate; limit?: number; branchId?: Branch["id"]}): Promise<Task[]> {
    const branchId = await this.branchesService.resolveBranchId(params?.branchId)
    return this.tasksService.getTaskList({...params, branchId})
  }

  async getTask(id: Task["id"]): Promise<Task | null> {
    return this.tasksService.getTask(id)
  }

  async updateTask(id: Task["id"], updates: PartialDeep<Task>, source?: ActorSource, spentTimeDelta?: number): Promise<Changeset> {
    return this.workStorageInstance.updateTask(id, updates, source, spentTimeDelta)
  }

  async addTaskSpentTime(id: Task["id"], seconds: number): Promise<Changeset> {
    return this.workStorageInstance.addTaskSpentTime(id, seconds)
  }

  async toggleTaskMinimized(id: Task["id"], minimized: boolean): Promise<Changeset> {
    return this.updateTask(id, {minimized})
  }

  async moveTaskByOrder(params: MoveTaskByOrderParams, source?: ActorSource): Promise<Changeset> {
    return this.workStorage.moveTaskByOrder(params, source)
  }

  async moveTaskToBranch(taskId: Task["id"], branchId: Branch["id"]): Promise<Changeset> {
    return this.workStorage.moveTaskToBranch(taskId, branchId)
  }

  async createTask(task: Task, source?: ActorSource): Promise<Changeset> {
    return this.workStorage.createTask(task, source)
  }

  async deleteTask(id: Task["id"], source?: ActorSource): Promise<Changeset> {
    return this.workStorage.deleteTask(id, source)
  }

  async getDeletedTasks(params?: {limit?: number; branchId?: Branch["id"]}): Promise<Task[]> {
    const branchId = await this.branchesService.resolveBranchId(params?.branchId)
    return this.tasksService.getDeletedTasks({...params, branchId})
  }

  async restoreTask(id: Task["id"], source?: ActorSource): Promise<Changeset> {
    return this.workStorage.restoreTask(id, source)
  }

  /** Deleted tasks are already excluded from the live collection, so a permanent delete has nothing to name. Desktop-only — off `IWorkStorage`, so no shared tool can reach it. */
  async permanentlyDeleteTask(id: Task["id"]): Promise<boolean> {
    return this.workStorageInstance.permanentlyDeleteTask(id)
  }

  /** Desktop-only — off `IWorkStorage`, so no shared tool can reach it. */
  async permanentlyDeleteAllDeletedTasks(): Promise<number> {
    const branchId = await this.branchesService.getActiveBranchId()
    return this.workStorageInstance.permanentlyDeleteAllDeletedTasks(branchId)
  }
  //#endregion

  //#region RELATIONS
  /** Every live relation of every project. */
  async getAllTaskRelations(): Promise<TaskRelation[]> {
    return this.taskRelationsService.getRelationList()
  }

  /** The live tasks this task waits on and the live tasks waiting on it, within its project, resolved ones included, oldest link first. */
  async getTaskRelations(taskId: Task["id"]): Promise<{blockedBy: Task[]; blocks: Task[]}> {
    return this.taskRelationsService.getRelationsOfTask(taskId)
  }

  /** Makes the task's links exactly `next`, dropping what cannot be linked; `EMPTY_CHANGESET` when nothing changed. */
  async setTaskRelations(taskId: Task["id"], next: TaskRelationSets): Promise<Changeset> {
    return this.workStorage.setTaskRelations(taskId, next)
  }
  //#endregion

  //#region SUBTASKS
  async getSubtasksOfTask(taskId: Task["id"]): Promise<Subtask[]> {
    return this.workStorage.getSubtasksOfTask(taskId)
  }

  async getSubtaskCounts(): Promise<SubtaskCounts> {
    return this.workStorage.getSubtaskCounts()
  }

  async createSubtask(taskId: Task["id"], content: string): Promise<Changeset> {
    return this.workStorage.createSubtask(taskId, content)
  }

  async updateSubtask(id: Subtask["id"], updates: {content?: string; done?: boolean}): Promise<Changeset> {
    return this.workStorage.updateSubtask(id, updates)
  }

  async deleteSubtask(id: Subtask["id"]): Promise<Changeset> {
    return this.workStorage.deleteSubtask(id)
  }

  async makeTaskFromSubtask(id: Subtask["id"]): Promise<Task | null> {
    return this.workStorage.makeTaskFromSubtask(id)
  }
  //#endregion

  //#region COMMENTS
  /** One task's live comments, oldest first. */
  async getTaskComments(taskId: Task["id"]): Promise<TaskComment[]> {
    return this.workStorage.getCommentsOfTask(taskId)
  }

  /** How many live comments each task carries; a task with none is absent. */
  async getTaskCommentCounts(): Promise<TaskCommentCounts> {
    return this.taskCommentsService.getCommentCounts()
  }

  /** Writes a comment on a live task; `EMPTY_CHANGESET` for a task that cannot take one or content that is only whitespace. */
  async createTaskComment(taskId: Task["id"], content: string, source?: TaskCommentSource): Promise<Changeset> {
    return this.workStorage.createComment(taskId, content, source)
  }

  async updateTaskComment(id: TaskComment["id"], content: string): Promise<Changeset> {
    return this.workStorage.updateComment(id, content)
  }

  async deleteTaskComment(id: TaskComment["id"]): Promise<Changeset> {
    return this.workStorage.deleteComment(id)
  }
  //#endregion

  //#region BRANCHES
  async getBranchList(): Promise<Branch[]> {
    return this.workStorage.getBranchList()
  }

  async getBranch(id: Branch["id"]): Promise<Branch | null> {
    return this.workStorage.getBranch(id)
  }

  async createBranch(branch: Pick<Branch, "name"> & Partial<Pick<Branch, "description" | "emoji">>): Promise<Branch | null> {
    const changeset = await this.workStorage.createBranch(branch)
    return changeset.branches?.upserted?.[0] ?? null
  }

  async updateBranch(id: Branch["id"], updates: Partial<Pick<Branch, "description" | "name" | "emoji">>): Promise<Branch | null> {
    const changeset = await this.workStorage.updateBranch(id, updates)
    return changeset.branches?.upserted?.[0] ?? null
  }

  async deleteBranch(id: Branch["id"]): Promise<boolean> {
    const changeset = await this.workStorage.deleteBranch(id)
    return (changeset.branches?.removed?.length ?? 0) > 0
  }

  async setActiveBranch(id: Branch["id"]): Promise<void> {
    await this.branchesService.setActiveBranch(id)
    this.notifyLocalChange(EMPTY_CHANGESET)
  }
  //#endregion

  //#region TAGS
  async getTagList(branchId?: Branch["id"]): Promise<Tag[]> {
    return this.workStorage.getTagList(branchId)
  }

  async getTag(id: Tag["id"]): Promise<Tag | null> {
    return this.workStorage.getTag(id)
  }

  async updateTag(id: Tag["id"], updates: Partial<Tag>): Promise<Tag | null> {
    const changeset = await this.workStorage.updateTag(id, updates)
    return changeset.tags?.upserted?.[0] ?? null
  }

  async createTag(tag: Omit<Tag, "id" | "createdAt" | "updatedAt">): Promise<Tag | null> {
    const changeset = await this.workStorage.createTag(tag)
    return changeset.tags?.upserted?.[0] ?? null
  }

  async deleteTag(id: Tag["id"]): Promise<boolean> {
    const changeset = await this.workStorage.deleteTag(id)
    return (changeset.tags?.removed?.length ?? 0) > 0
  }

  async addTaskTags(taskId: Task["id"], tagIds: Tag["id"][]): Promise<Changeset> {
    const updatedTask = await this.tasksService.addTaskTags(taskId, tagIds)
    if (!updatedTask) return EMPTY_CHANGESET

    await this.searchService.updateTaskInIndex(updatedTask)
    const changeset: Changeset = {tasks: {upserted: [updatedTask]}}
    this.notifyLocalChange(changeset)
    return changeset
  }

  async removeTaskTags(taskId: Task["id"], tagIds: Tag["id"][]): Promise<Changeset> {
    const updatedTask = await this.tasksService.removeTaskTags(taskId, tagIds)
    const changeset: Changeset = updatedTask ? {tasks: {upserted: [updatedTask]}} : EMPTY_CHANGESET
    if (updatedTask) {
      await this.searchService.updateTaskInIndex(updatedTask)
      this.notifyLocalChange(changeset)
    }
    this.notifyLocalChange(changeset)
    return changeset
  }
  //#endregion

  //#region MILESTONES
  async getMilestoneList(branchId?: Branch["id"]): Promise<Milestone[]> {
    return this.workStorage.getMilestoneList(branchId)
  }

  async getMilestone(id: Milestone["id"]): Promise<Milestone | null> {
    return this.workStorage.getMilestone(id)
  }

  async createMilestone(milestone: Omit<Milestone, "id" | "createdAt" | "updatedAt" | "orderIndex">): Promise<Changeset> {
    return this.workStorage.createMilestone(milestone)
  }

  async updateMilestone(
    id: Milestone["id"],
    updates: Partial<Pick<Milestone, "name" | "description" | "targetDate" | "orderIndex">>,
  ): Promise<Changeset> {
    return this.workStorage.updateMilestone(id, updates)
  }

  /** Also nulls `milestoneId` on the tasks it held; those ids are not surfaced here since `MilestonesService.deleteMilestone` only reports success. */
  async deleteMilestone(id: Milestone["id"]): Promise<Changeset> {
    return this.workStorage.deleteMilestone(id)
  }
  //#endregion

  //#region SEARCH
  async searchTasks(query: string): Promise<TaskSearchResult[]> {
    return this.workStorage.searchTasks(query)
  }

  async searchTaskPage(request: TaskSearchRequest): Promise<TaskSearchPage> {
    return this.searchService.searchTaskPage(request)
  }
  //#endregion

  //#region FILES
  async saveFile(filename: string, data: Buffer): Promise<File["id"]> {
    return await this.filesService.saveFile(filename, data)
  }

  getFilePath(id: File["id"]): string {
    return this.workStorage.getFilePath(id)
  }

  async deleteFile(fileId: File["id"]): Promise<boolean> {
    return this.workStorage.deleteFile(fileId)
  }

  async getFiles(fileIds: File["id"][]): Promise<File[]> {
    return this.workStorage.getFiles(fileIds)
  }

  async createFileResponse(id: File["id"]): Promise<Response> {
    return this.filesService.createFileResponse(id)
  }

  /** Desktop-only — off `IWorkStorage`, so no shared tool can reach it (the server's assets directory has no room to spare a GC accident). */
  async cleanupOrphanFiles(): Promise<void> {
    return this.workStorageInstance.cleanupOrphanFiles()
  }

  /**
   * Hard-delete soft-deleted records past the GC TTL, independent of sync.
   * The sync engine only purges during merges, so without iCloud the trash would
   * grow forever; this runs the same TTL-based purge once on startup.
   */
  async collectGarbage(): Promise<void> {
    const purged = await this.localAdapter.purgeExpiredDeleted(SYNC_CONFIG.garbageCollectionInterval)
    const total = purged.tasks + purged.tags + purged.branches + purged.files
    if (total > 0) logger.info(logger.CONTEXT.STORAGE, `Garbage collected ${total} expired soft-deleted records`, purged)
  }
  //#endregion

  //#region AI SESSIONS
  /**
   * Append a finished turn to the active session, creating the session lazily
   * on the first call after a fresh app start (or after `archiveActiveAiSession`).
   */
  async appendAiTurn(turn: AgentTurn, meta: SessionMeta = {}): Promise<void> {
    let session = this.aiSessionModel.getActiveSession()
    if (!session) session = this.aiSessionModel.createSession(meta)
    this.aiSessionModel.appendTurn(session.id, turn)
  }

  async archiveActiveAiSession(): Promise<boolean> {
    const active = this.aiSessionModel.getActiveSession()
    if (!active) return false
    return this.aiSessionModel.archiveSession(active.id)
  }

  /** Returns the last N turns of the active session, oldest first; empty when no session. */
  async getActiveAiSessionTurns(limit = 20): Promise<AgentTurn[]> {
    const active = this.aiSessionModel.getActiveSession()
    if (!active) return []
    return this.aiSessionModel.getSessionTurns(active.id, limit)
  }
  //#endregion

  /** The one read and write path a shared tool runs against — the same instance for this controller's whole lifetime, built once by `attachCore`. */
  get workStorage(): IWorkStorage {
    return this.workStorageInstance
  }

  private notifyLocalChange(changeset: Changeset): void {
    this.notifyStorageDataChange?.(changeset)
    this.syncEngine?.requestPush()
  }

  private async applyRemoteConfiguration(migratedRemote?: SyncRemote): Promise<void> {
    const {sync} = await this.loadSettings()
    if (this._stopped) return
    const provider = resolveActiveProvider(sync)
    const configuration = this._remoteConfigurationKey(sync, provider)
    if (configuration === this._remoteConfiguration) return

    this._remoteConfiguration = configuration
    this.serverProvider.stopProbe()
    const remotes = migratedRemote
      ? [migratedRemote]
      : buildSyncRemotes(sync, {icloudSyncDir: this.paths.remoteSyncPath(), requestLog: this.requestLog})
    this.syncEngine.setRemotes(remotes)
    if (provider === "off") this.syncEngine.disableAutoSync()
    else this.syncEngine.enableAutoSync({reconciled: Boolean(migratedRemote)})

    if (provider === "server") this.serverProvider.startProbe()
  }

  private _remoteConfigurationKey(sync: SyncSettings, provider: SyncProvider): string {
    const binding = sync.server.binding
    if (provider !== "server" || !binding) return provider
    const {baseUrl, fingerprint, token, serverId, deviceId} = binding
    return JSON.stringify([provider, baseUrl, fingerprint, token, serverId, deviceId])
  }
}
