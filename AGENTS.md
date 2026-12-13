# Daily

Daily is a local-first macOS task manager. SQLite holds the app's data. Optional sync uses one provider at a time (iCloud or a self-hosted Daily server) and resolves conflicts with last-write-wins.

Use English for code, documentation and UI text. See [CONTEXT.md](./CONTEXT.md) for product terminology, [product specs](./docs/spec/README.md) for behavior and [architecture decisions](./docs/adr/) for rationale.

## Development

Run commands from the workspace root. Desktop development targets Apple silicon Macs. Use Node.js 24 or later and the pnpm version pinned in `package.json`. Packaging the app also requires `swiftc`.

```bash
pnpm install                  # Install dependencies and rebuild native modules for Electron
pnpm dev                      # Open the Electron app with hot reload
pnpm lint                     # Check ESLint rules
pnpm lint:fix                 # Apply ESLint fixes
pnpm typecheck:all            # Check all packages before committing
pnpm test                     # Run Vitest under Electron
pnpm check:all                # Lint, typecheck, detect circular imports and run tests
```

Run an individual test file through the same Electron runtime.

```bash
pnpm evitest run packages/core/tests/storage/sync/convergence.test.ts
```

## Desktop testing

Verify user-visible changes in the Electron window. Development mode uses `~/Library/Application Support/Daily-dev`. Test data there can be created, changed and deleted. Keep personal Daily data out of tests.

To inspect the development window over the Chrome DevTools Protocol (CDP), launch it with debugging enabled on `127.0.0.1:9225`.

```bash
pnpm --filter @daily/desktop exec electron-vite dev -- --remote-debugging-address=127.0.0.1 --remote-debugging-port=9225
```

For a fresh profile, launch the built app with a temporary home and data directory. Use a different free port for each concurrent instance.

```bash
pnpm --filter @daily/desktop build:compress && (
  cd apps/desktop || exit 1
  profile=$(mktemp -d) || exit 1
  HOME="$profile" NODE_ENV=production ../../node_modules/.bin/electron . \
    --user-data-dir="$profile" \
    --remote-debugging-address=127.0.0.1 --remote-debugging-port=9225
)
```

## Workspace

- `apps/desktop` contains the Electron main process, preload and Vue 3 renderer. The renderer communicates with main through `window.BridgeIPC`, exposed by `apps/desktop/src/main/preload.ts`. Keep filesystem and Electron access out of the renderer.
- `apps/server` serves sync and MCP. See [server setup](./apps/server/README.md) for deployment.
- `packages/core` owns SQLite storage. `packages/core/src/storage/createStorageCore.ts` wires models and services. Models map database rows through `_rowMappers`. Services enforce business rules. Desktop operations reach the UI through `StorageController`, IPC, Pinia stores and Vue components.
- `packages/protocol` defines shared data and sync contracts. `packages/std` provides shared types and utilities.
- `packages/tools` defines the tools that MCP clients and the Daily Assistant use through `IWorkStorage`. The Assistant uses `respond` for user-visible replies and `read_url` for web content. Its policy hook in `apps/desktop/src/main/ai/policy/policyHook.ts` requires confirmation for destructive calls.

Keep shared packages independent of Electron.

## Data and sync

- Every task belongs to a project. The built-in project `main` appears as **No Project** and cannot be deleted. Use **project** in user-facing text. In code and snapshots, `Branch`, `branchId` and `branches` refer to projects.
- Soft-delete synced records by setting `deletedAt` so deletions propagate to other devices.
- When the snapshot shape changes, extend `Snapshot.version` in `packages/protocol/src/types/sync.ts`. Update both `buildSnapshot` and `KNOWN_SNAPSHOT_VERSION` in `packages/core/src/utils/sync/snapshot/`. Support older snapshots on read and reject newer versions with `SnapshotVersionAheadError`.

## Code conventions

Project-specific guides live in [`.agents/skills/`](./.agents/skills/).

- Put public exports and methods before private helpers. Place constructors after fields.
- Prefer `type`. Reserve `interface` for contracts implemented by classes.
- Keep types and constants close to their use. Move desktop definitions into `apps/desktop/src/shared/` when they cross the process boundary.
- Group shared desktop errors by domain in `apps/desktop/src/shared/errors/`. Give each error subclass its own file and use domain error codes for inline throws.
- Comment only on external constraints and non-obvious invariants. Explain why in the present tense. See [writing comments](./.agents/skills/writing-comments/SKILL.md).
- Keep app animations independent of the OS Reduce Motion setting.
- Keep Tailwind in `devDependencies` to exclude its native build tools from the packaged app.

## Builds and releases

```bash
pnpm --filter @daily/desktop build    # Package the arm64 macOS disk image
pnpm build:server                     # Bundle the sync server
pnpm build:server:package             # Create the standalone server package
node scripts/release.js --status      # Show pending changes for each artifact
```

To run the standalone server after packaging, install its dependencies for Node.js. The workspace copy of `better-sqlite3` targets Electron's native module ABI.

```bash
(cd apps/server/dist-server && npm install --omit=dev && node index.js start)
```

Use `node scripts/release.js app --dry-run` or `node scripts/release.js server --dry-run` to preview a release. Group changelog entries by change type and describe user-visible changes in an impersonal voice. See the [release guide](./.agents/skills/release-daily/SKILL.md).
