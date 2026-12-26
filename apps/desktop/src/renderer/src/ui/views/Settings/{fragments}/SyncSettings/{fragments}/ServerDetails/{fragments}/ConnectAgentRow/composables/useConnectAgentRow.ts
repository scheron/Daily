import {computed, ref, watch} from "vue"
import {useIntervalFn} from "@vueuse/core"

import {useSyncServerStore} from "@/stores/sync-server"
import {useWindowCountdown} from "../../../composables/useWindowCountdown"

import type {IconName} from "@/types/icons"

type AgentStep = {
  text: string
  copy?: string
  mark?: IconName
  textAfter?: string
}

type AgentGuide = {
  id: string
  name: string
  steps: AgentStep[]
}

export function useConnectAgentRow() {
  const syncServerStore = useSyncServerStore()

  const openAgentId = ref<string | null>("claude-code")

  const expiresAt = computed(() => (syncServerStore.agentWindow?.isThisMac ? syncServerStore.agentWindow.expiresAt : null))
  const isWaiting = computed(() => expiresAt.value !== null)
  const agentAddress = computed(() => syncServerStore.agentWindow?.agentAddress ?? "")
  const agents = computed(() => toAgents(agentAddress.value))

  const {countdownLabel, isWarning, isExpired} = useWindowCountdown(expiresAt, syncServerStore.listAgents)

  const isPolling = computed(() => isWaiting.value && !isExpired.value)

  const {pause, resume} = useIntervalFn(syncServerStore.listAgents, 3_000, {immediate: false})

  function onToggle(agentId: string) {
    openAgentId.value = openAgentId.value === agentId ? null : agentId
  }

  async function onCancel() {
    try {
      await syncServerStore.closeAgentWindow()
    } catch (error) {
      console.error("Failed to close the Agent window:", error)
    }
  }

  watch(isPolling, (value) => (value ? resume() : pause()), {immediate: true})

  return {
    openAgentId,
    expiresAt,
    isWaiting,
    agents,
    countdownLabel,
    isWarning,
    onToggle,
    onCancel,
  }
}

function toAgents(mcpUrl: string): AgentGuide[] {
  return [
    {
      id: "claude-code",
      name: "Claude Code",
      steps: [
        {text: "Run in the terminal", copy: `claude mcp add --transport http daily ${mcpUrl}`},
        {text: "Then, inside Claude Code", copy: "/mcp"},
        {text: "Pick daily, then Authenticate"},
      ],
    },
    {
      id: "claude",
      name: "Claude",
      steps: [
        {text: "In Claude: Customize → Connectors →", mark: "plus", textAfter: "→ Add custom connector"},
        {text: "Paste this as the remote MCP server URL", copy: mcpUrl},
        {text: "Press Add, then Connect, and sign in"},
      ],
    },
    {
      id: "chatgpt",
      name: "ChatGPT",
      steps: [
        {text: "In ChatGPT: Settings → Apps & Connectors → Advanced settings → turn on Developer mode"},
        {text: "Back in Apps & Connectors, press Create and paste this as the MCP server URL", copy: mcpUrl},
        {text: "Press Create, and sign in"},
      ],
    },
    {
      id: "codex",
      name: "Codex",
      steps: [
        {text: "Run in the terminal", copy: `codex mcp add daily --url ${mcpUrl}`},
        {text: "Then sign in", copy: "codex mcp login daily"},
        {text: "Approve in the browser"},
      ],
    },
  ]
}
