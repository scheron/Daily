# Changelog

## v0.45.0 - 2027-01-02

### ✨ New Features

- **Task hover previews and inline chips** — standalone task IDs in task descriptions, comments, subtask editors, and built-in AI Assistant chats automatically appear as compact status chips. Hovering a chip—or any linked task title in Assistant replies—opens a scrollable task preview with properties and attachments, and clicking opens the task while preserving unsaved edits.

### 🎨 Improvements

- **Activity** — task details now show the full expanded activity timeline inline instead of truncated comment previews and a separate View all screen, keeping the current date, time, and source markers pinned while scrolling through long comments and attachments.
- **AI Assistant** — the built-in AI Assistant can create or update multiple subtasks together in a single batch step instead of editing them one by one.

---

## v0.44.1 - 2026-12-17

### 🐛 Bug Fixes

- **Agents** — fixed Google Antigravity showing the generic AI icon instead of the Antigravity icon in connected agents and task activity.

---

## v0.44.0 - 2026-12-15

### ✨ New Features

- **Filtered task search** — search tasks by text, filters, or both across Planned date (any date, single day, date range, or undated), Projects, Milestones, Tags, and Status, with full formatted task previews beside the filters. Toggle **ID** in the search field to look up a task by its exact full ID without losing active filters.
- **Full Activity view** — **View all** in the Activity header opens the full timeline across the task panel, showing complete comments with attachments alongside history and keeping the current date, time, and source markers visible while scrolling.
- **Assistant task links** — task titles and standalone task IDs in built-in AI Assistant replies (including saved conversations) now link directly to that task in the main window, preserving unsaved edits if a switch is cancelled.
- **Subtask drafts** — new subtasks can be opened in the full Markdown editor immediately, even while empty. The inline row and full editor share one unsaved draft so formatting and attachments stay intact without creating duplicates.

### 🎨 Improvements

- **Activity** — individual days can be collapsed and expanded independently by clicking a day header. Comments longer than six lines in task details now show a persistent **View more** link below the preview.
- **Editor** — slash menu commands are grouped with separators. The new **Paragraph** command turns a heading or block back into a paragraph while keeping inline formatting and links, and slash-menu **Clear Formatting** resets the whole block to a plain paragraph.
- **Card menu** — the **Status** submenu now uses the same searchable status picker as task details, with colored icons, a checkmark on the current status, and options matching the active board mode.

### 🐛 Bug Fixes

- **Agents** — connected MCP agents and the built-in AI Assistant no longer update task status proactively when only reading or discussing the board; workflow updates apply only when work is linked to a specific task. Requires the latest Daily Server.
- **Task details** — fixed descenders on letters like `g`, `p`, and `y` being clipped at the bottom of task property values such as Backlog.
- **Settings** — fixed the **Source** link in Settings → General → About opening GitHub inside a separate Daily window instead of the default browser.

---

## v0.43.0 - 2026-11-24

### 💥 Breaking Changes

- The Quick Task window and its global shortcut have been removed. Tasks are created in the main window.

### ✨ New Features

- **Copy Task** — replaces Copy Task Content in the task toolbar and card menu. Copies the task ID, full text, and subtasks as structured YAML, ready to paste into AI agents or editors. Prompts to save first when the open task has unsaved edits.

### 🎨 Improvements

- **Agents** — Daily Server now shares board workflow guidance with connected MCP agents so they move tasks through statuses, check off subtasks, and leave summary comments proactively, while rejecting conflicting status and date updates. The built-in AI Assistant follows the same status rules. Requires the latest Daily Server.
- **Agents** — Antigravity and Qoder now display their own icons in connected agents and task activity.
- **Activity** — comments and history entries always show their time inline next to each row instead of on hover, comment actions fade in smoothly, and spacing around day headings is more balanced.

### 🐛 Bug Fixes

- Fixed the search field in the Milestone menu scrolling out of view on long lists; only the milestone choices now scroll.

---

## v0.42.0 - 2026-11-17

### ✨ New Features

- **Several projects at once** — Cmd+click projects in the dock to view them together. The Day view shows tasks from every selected project, and tasks created there go to No project.

### 🎨 Improvements

- **Project and milestone menus** — No project and No milestone are now rows in the list, and the chosen row is marked with a check, as in the priority and status menus.
- **Agents** — more MCP clients can connect through Daily Server, including ones such as Qoder that register themselves first. The approval window shows that the agent's name comes from the agent itself. Requires the latest Daily Server.

### 🐛 Bug Fixes

- **Search** — fixed searches within a project missing matches when tasks in other projects ranked higher.
- **Sync** — fixed edits made during a sync to Daily Server occasionally being lost, and sync failing to recover over slow connections. With the latest Daily Server, a large sync can take up to 15 minutes before timing out.

---

## v0.41.1 - 2026-11-11

### 🎨 Improvements

- **Sync logs** — a failed request now says whether the connection could not be opened or the server did not answer, and a retried attempt appears as its own entry.

### 🐛 Bug Fixes

- **Sync** — fixed actions such as revoking an agent failing when a new connection to the sync server stalls, for example over a VPN. Daily now gives up on a stalled connection after 5 seconds and retries on a fresh one.
- **Sync logs** — fixed secondary Macs logging a permission warning every time Daily opened.

---

## v0.41.0 - 2026-11-11

### ✨ New Features

- **Sync logs** — Settings → Sync shows requests between this Mac and the sync server in one list, with the date, time, and full cause of any failure. The whole log can be copied in one click. Server entries require the latest Daily Server.

### 🎨 Improvements

- **Sync** — sync errors appear next to the connection status with a retry button, and the reason shows on hover.

---

## v0.40.1 - 2026-11-09

### 🎨 Improvements

- Hover over a day in the calendar to see how many tasks are in each status.

### 🐛 Bug Fixes

- The subtask field stays focused after pressing Enter, so subtasks can be added one after another.
- Fixed time controls continuing to repeat after the time picker closed.

---

## v0.40.0 - 2026-11-09

### 💥 Breaking Changes

- The Focus Session window and its Pomodoro modes have been removed.

### ✨ New Features

- **Task timers** — start timers from Spent and manage them together in the stack. Hover over a timer to preview its task, or click to open it. Time is saved to Spent when a timer is paused or stopped, its task is completed, or Daily quits.

---

## v0.39.3 - 2026-11-08

### 🎨 Improvements

- Long linked task previews open in a shorter panel and scroll within it.
- Videos in What’s New play automatically and repeat.

### 🐛 Bug Fixes

- Fixed animated GIFs losing their animation when pasted or dropped into tasks.
- Fixed the Settings, Assistant, and standalone Focus windows sometimes failing to open on the first attempt.

---

## v0.39.2 - 2026-11-08

### ✨ New Features

- **Linked task previews** — hover over a dependency to see the linked task’s details, description, and images while keeping the current task open.

### 🎨 Improvements

- **Updates** — the update banner shows the installed version and the version available to install.

### 🐛 Bug Fixes

- Fixed What’s New failing to appear after a temporary connection problem.
- Fixed the app icon ignoring the system’s icon appearance on macOS Tahoe.

---

## v0.39.1 - 2026-11-08

### 🐛 Bug Fixes

- Fixed the date picker in task details cutting off the last week of some months.

---

## v0.39.0 - 2026-11-08

### ✨ New Features

- **What’s New** — starting with the next update, Daily shows release highlights once in the main window.

### 🎨 Improvements

- **Activity** — day headings in comments and task history use Today and Yesterday. Changes to a task’s date can also show Tomorrow.
- **Notifications** — in-app messages from Quick task, Settings, and the Assistant appear in the main window. Recent messages wait until the window is visible again.
- **Appearance** — all three text sizes are larger. Profiles that used Stone now display the Cool palette.

### 🐛 Bug Fixes

- **Board** — fixed the borders on hidden-column shortcuts to match their task cards.

---

## v0.38.3 - 2026-11-06

### 🎨 Improvements

- **Projects** — choose an emoji icon from a searchable picker when creating or editing a project. The form expands across the row to keep project names readable.

---

## v0.38.2 - 2026-11-06

### 🎨 Improvements

- **Board** — drag tasks directly onto the status chips at either edge of the board to move them to a hidden column without scrolling.

### 🐛 Bug Fixes

- **Board** — fixed hidden-column chips becoming transparent on hover.
- **Drag and drop** — fixed tasks picking up a previously hovered date or milestone when released elsewhere.

---

## v0.38.1 - 2026-11-04

### 🎨 Improvements

- **Updates** — Daily checks for new versions in the background and shows when an update is available.

### 🐛 Bug Fixes

- **Activity** — moving a task into or out of Backlog no longer adds a separate entry for an automatic date change. Manually set or cleared dates still appear in Activity.

---

## v0.38.0 - 2026-11-04

### 🎨 Improvements

- The **Markdown editor** shows formatting while editing tasks, subtasks, and comments. Markdown shortcuts still work. Edit table cells directly, move between them with Tab, and manage links in a dialog.
- **Search** highlights matches inside Markdown table cells.
- The **task panel** keeps its chosen width when the window narrows. The board groups its actions under **More actions** when space is tight.

---

## v0.37.2 - 2026-11-03

### 🎨 Improvements

- **Activity** — entries within a day sit closer together, without dividers between them. A line leading up to each date now separates the days.

---

## v0.37.1 - 2026-11-03

### 🎨 Improvements

- **Hidden columns** — the shortcuts to columns off screen now sit at the top of the board, under the column headers, where they are easier to notice.
- **Empty columns** — each one shows its own icon and colour instead of the same grey symbol.
- **Activity** — day headings are aligned to the right.

---

## v0.37.0 - 2026-10-31

### 🎨 Improvements

- **Activity** — comments and task history are grouped by day, newest first, with a button to switch to oldest first.
  - Changes made by the Daily Assistant or connected agents show their source icon; hovering or focusing it shows the name.
  - Status, priority, project and date changes show clearer before-and-after values. Hovering or focusing an entry shows its time.
- **Comments** — long comments show a six-line preview. The chevron opens the full comment for reading or editing.
- **Board view** — the Agents option in Settings → General is now called Agentic.

---

## v0.36.0 - 2026-10-31

### ✨ New Features

- **Activity** — changes to a task's status, day, priority and project each get their own entry, showing the previous and new values.
  - Changes made together stay in order, including after sync. Existing history is preserved.
  - Agents and the Daily Assistant can read these changes too.

### 🎨 Improvements

- **Tooltips** — controls use Daily's tooltips, and hovering a comment or activity timestamp shows its full local date and time.
- **Tags** — compact cards leave more room for tags, and +N opens the hidden tags in a coloured popover. Shorter tags stay visible when a longer one does not fit.
- **Sync** — update every Mac for the new sync format. Upgrade a self-hosted Daily Sync Server first.

### 🐛 Bug Fixes

- **Comment images** — images referenced only by task comments are retained during file cleanup.

---

## v0.35.0 - 2026-10-31

### ✨ New Features

- **To Do** — planned work has its own column, separate from In Progress.
  - New dated tasks start in To Do. Giving a Backlog task a day moves it to To Do; clearing its day returns it to Backlog.
  - Normal shows five columns and Agents shows seven. Existing tasks keep their status.
  - Agents and the Daily Assistant read and set To Do too.
- **Board navigation** — buttons at the board's edges show the status and task count of columns scrolled out of view. Clicking one brings its column into view, keeping its scroll position and collapsed state.

### 🎨 Improvements

- **Comments** — edit a comment in the task panel's full editor, with changes saved automatically. Back or Esc returns to the task where it was left.
- **Calendar** — month controls and monthly status counts share one row, with room for every count.
- **Sync** — update every Mac for the new sync format. Upgrade a self-hosted Daily Sync Server first so agents can work with To Do.

---

## v0.34.0 - 2026-10-30

### ✨ New Features

- **Subtask view** — the chevron on a subtask opens it in its own editor inside the task panel, with Back, Make a task, Delete and a Done checkbox. Typing is saved as it happens, with no Save button, and Esc returns to the task where it was left.
- **Subtasks and comments on a new task** — a task that has not been saved yet takes subtasks and comments. Save writes them with the task, and Discard drops them.

### 🎨 Improvements

- **Task panel** — a task reads in one scroll: properties, description, Subtasks and Activity, with no tabs.
  - The toolbar holds every task action — Copy ID, Copy content, Delete and Save next to Close — and shows the task's title once its first line scrolls away.
  - Status is a chip next to Date and Estimate.
  - The description grows with its text; on a short task, Subtasks and Activity sit at the bottom of the panel.
  - Subtasks are checked, renamed and added right in the list, and Hide completed hides the done ones.
  - Activity shows comments and history together, oldest first, with a toggle for comments only.
  - The comment field stays at the bottom of the panel and grows with its text; ⌘↵ or its button sends.

### 🐛 Bug Fixes

- Fixed the unsaved-changes prompt saving a task with an empty description.

---

## v0.33.0 - 2026-10-29

### ✨ New Features

- **Subtasks** — a task can hold subtasks in a new Subtasks tab next to Comments and History.
  - A subtask is a note with its own markdown and images, marked To do or Done. Its day, status, project and tags come from its task, and it never appears on the board.
  - Add subtask and ✎ open an editor that fills the tab, with Cancel and Save.
  - Make a task turns a subtask that has outgrown it into a task of its own, with its parent's status, day, project, milestone and tags, and opens it.
  - The card shows how many subtasks are done, like 2/4.
  - Agents and the Daily Assistant read, add, check off and delete subtasks.
- **Agent workflow** — tasks have six statuses: Backlog, Ready for Agent, In Progress, Ready to Merge, Done and Cancelled. Active is now In Progress, and Discarded is now Cancelled.
  - Ready for Agent marks work prepared for an agent, with or without a day; Ready to Merge marks work waiting for review.
  - Settings → General → Board View shows four columns (Default), with Ready for Agent under Backlog and Ready to Merge under In Progress, or all six (Agents). Switching changes only the view: every task keeps its status and day.
  - Agents and the Daily Assistant read and set all six statuses.
- **Column order** — drag the board's columns into the order you like, in both board views, in Days and in Milestones. The order and each column's collapsed state are kept across launches.

### 🎨 Improvements

- **Interface Size** — Settings → General → Task view is now Interface Size. Compact also narrows the board's columns by about 30%, so more of them fit on screen.
- **Settings** — every switch in Settings works from the keyboard with the arrow keys, and VoiceOver reads which option is on.
- **Sync** — Sync writes a new format, so every Mac has to be updated: one still on an earlier version stops syncing until it is. A self-hosted Daily Sync Server has to be upgraded first, or agents are told the server is out of date.

---

## v0.32.0 - 2026-10-15

### ✨ New Features

- **Compact task view** — Settings → General → Task view switches the board between Regular and Compact cards. A compact card shows the task's title in up to two lines, with its tags, time and priority beneath, so a column fits almost twice as many tasks. The board keeps the same task in view when the view changes.

### 🎨 Improvements

- **No project** — the built-in Main project now shows as No project, for tasks that are not in a project of their own.
  - It has its own icon in the project menus, and cards in All projects show no project for these tasks.
  - The task editor clears a task's project with a × next to its name.
  - Agents and the Daily Assistant still see it as `main`.

---

## v0.31.1 - 2026-10-07

### 🎨 Improvements

- **Sync** — the header shows Connecting… while Daily reaches the sync server at launch, then Connected for a moment before it hides. Reconnecting… still shows while the server does not answer.

---

## v0.31.0 - 2026-10-07

### ✨ New Features

- **Priority** — a task can be marked Urgent, High, Medium or Low; every task starts at No priority.
  - The card shows the priority as an icon in its bottom-right corner: a red `!` for Urgent, and orange, green or blue bars for High, Medium and Low. No priority shows nothing.
  - The priority is set in the task editor next to the project and milestone, from the card's menu, and from the `/` menu, Quick task included, where it shows as a chip.
  - A change is recorded in the task's history, and a duplicated task keeps its priority.
  - Agents and the Daily Assistant read and set it too; the assistant understands words like "urgent" or "not pressing".

### 🎨 Improvements

- **Sync** — Sync writes a new format, so every Mac has to be updated: one still on an earlier version stops syncing until it is. A self-hosted Daily Sync Server has to be upgraded first, or agents are told the server is out of date.

---

## v0.30.2 - 2026-10-06

### ✨ New Features

- **All projects** — the project menu in the header opens with All projects, which shows the tasks of every project on Days. The choice is remembered across launches.
  - Each card names its project, and the calendars mark the days of every project.
  - A card dragged or moved with Move lands between the cards it was dropped between, across projects too.
  - A tag filter covers the same-named tags of every project.
  - New tasks, ⌘N and Quick task create in Main while All projects is on.
  - The Milestones tab keeps to one project, the one picked last.

### 🎨 Improvements

- **Cards** — task cards have a new layout.
  - A thin line on top shows the milestone with its progress, and the project in All projects. An overdue milestone turns red.
  - The status icon is gone: the border shows the status, and an Active card now has a red border.
  - Tags sit at the bottom as coloured #tag text; the ones that do not fit fold into +N.
  - Time reads as one spent / estimate pair, like 45m / 2h, next to the relation and the comment count. The relation chip shows its icon and count, with the full text in a tooltip.
- **Quick task** — the estimate shows in the same short form as on cards.

### 🐛 Bug Fixes

- **Drag and drop** — fixed a task dragged between the backlog and a day sometimes landing in a different spot than where it was dropped.
- **Milestones** — fixed a milestone's calendar in Settings marking the days of the open project instead of its own.

---

## v0.30.1 - 2026-10-04

### 🎨 Improvements

- **Milestones** — the `/` menu sets and removes a task's milestone, in the task editor and in Quick task. Quick task shows the milestone as a chip next to the project.
- **Menu bar** — the menu gets Open Daily, which brings Daily forward or opens a new main window when every window is closed.
- **Quick task** — the ⌘Enter and Esc hints show as keys, the same way Settings lists shortcuts.

### 🐛 Bug Fixes

- **Projects** — a task moved to another project no longer keeps the old project's tags, whether moved from the app, the assistant or an agent. The task editor and Quick task clear its tags and milestone as soon as the new project is picked.

---

## v0.30.0 - 2026-10-03

### ✨ New Features

- **Menu bar** — Daily keeps an icon in the menu bar while it runs, even with every window closed.
  - The menu opens Quick task, Settings and Check for Updates, and quits Daily. Quick task's shortcut shows next to it.
  - Settings opens from the menu even when the main window is closed.
  - The icon follows the light and dark theme and can be hidden in Settings → General.

### 🎨 Improvements

- **Quick task** — Quick Capture is now called Quick task, and can be turned off in Settings → General, which frees its shortcut for other apps. A shortcut set earlier keeps working.
- **Settings** — Settings → General opens with Appearance, one group for theme, colors, text size and the menu bar icon.
- **Calendar** — the Open calendar while dragging option is removed; the calendar dock opens when a dragged card is held on its button.

### 🐛 Bug Fixes

- **Task text** — a code block with long lines now scrolls sideways as one block instead of line by line, in the editor, on cards, in comments and in search.

---

## v0.29.0 - 2026-10-03

### ✨ New Features

- **Quick Capture** — ⌘⌥Space opens a small panel to capture a task from any app, without bringing Daily forward.
  - The panel opens at the bottom of the screen under the cursor, over any app and over full-screen spaces.
  - Project and status sit as chips next to the text, and `/` sets status, date, project, estimate and tags. ⌘Enter saves, Esc closes.
  - The shortcut can be changed in Settings → General.

### 🎨 Improvements

- **Task editor** — the `/` menu now sets status, date, project and estimate, alongside adding and removing tags.
- **Cards** — time spent shows on a card even when the task has no estimate, and can be logged from the card's menu without one.

### 🐛 Bug Fixes

- **Task editor** — typing after `/Add Tag` or `/Remove Tag` now filters the list by any text, Cyrillic included.

---

## v0.28.1 - 2026-09-28

### 🎨 Improvements

- **Milestones** — a No milestone row below the open milestones gathers the tasks that belong to none, and a card dropped on it leaves its milestone. With no milestone picked, the milestone view shows every task of the project and is called All tasks.

### 🐛 Bug Fixes

- **Agents** — ChatGPT can now connect to Daily Sync Server as an agent.

---

## v0.28.0 - 2026-09-28

### ✨ New Features

- **One set of tools for the Daily Assistant and agents** — whatever an agent connected through Daily Sync Server can do, the Daily Assistant can do too.
  - The assistant sees the backlog and sends tasks there, reads and creates milestones, reads the tags of any project and a task's history, restores tasks from Recently Deleted and logs time.
  - The assistant looks at an image attached to a task when the model supports images; a text-only model answers that it cannot see it.
  - The assistant asks before any delete, and the card names the task, tag or project.
  - Agents can delete tags, projects and milestones, and every delete is marked as destructive for the agent's app.

### 🎨 Improvements

- **Daily Assistant** — deleted tasks go to Recently Deleted and stay there until emptied from Settings; the assistant no longer deletes permanently or switches the project on the board.

### 🐛 Bug Fixes

- **Projects** — a task moved to another project, from the app, the assistant or an agent, now always takes its comments with it.
- **Search** — tasks in the backlog now show up in search results.

---

## v0.27.0 - 2026-09-27

### ✨ New Features

- **Focus Mode** — work through a handful of tasks against a timer without leaving the board.
  - Drag cards from the board into the Focus dock, reorder them, and pick 25 / 5, 50 / 10 or a timer that counts up.
  - Done moves the current task to Done and brings up the next one. Time spent focusing, with pauses and breaks left out, is added to each task's time spent.
  - Cards in the session wear a moving dashed border on the board, and a summary lists what was finished and for how long.
  - The dock detaches into its own window that stays above other apps, and attaches back without stopping the clock.
  - A notification with sound marks the end of each interval and break while Daily is in the background. Both can be turned off in Settings → General → Focus.
- **Shortcuts** — Settings → General lists every keyboard shortcut in Daily.

### 🎨 Improvements

- **Sync** — when a self-hosted Daily Sync Server stops answering, the dock shows Reconnecting, then Reconnected once it is back. Try again sits there and in Settings → Sync.
- **Milestones** — cards show their milestone in the milestone view too.
- **Projects** — the project picker in the dock opens on hover.
- **Settings** — the AI tab is now called Daily AI, and Deleted Tasks is now Recently Deleted.
- **Task text** — headings use a calmer size scale, and the status buttons in the task editor are rounded.

### 🐛 Bug Fixes

- **Board** — tags used only by tasks in the backlog can now be picked in the tag filter above the board.

### ⚡ Performance

- Switching a large project to the milestone view no longer freezes the window: on a project with about 300 tasks it went from nearly a minute to under a tenth of a second. Columns also draw only the cards on screen, so long columns open and scroll faster.

---

## v0.26.0 - 2026-09-24

### ✨ New Features

- **Images for agents** — an agent connected through Daily Sync Server can save an image and get a link to put in a task, or delete an image after its links have been removed from every task. Images are limited to 5 MiB. The old `addAttachments` and `removeAttachmentIds` fields on `save_task` are replaced by the `save_attachment` and `delete_attachment` tools and links in task text.

### 🎨 Improvements

- **Attachments** — each image now has one place in a task: its link in the task text. Existing attachments are moved into the text automatically, including those arriving in older sync snapshots.
- **Comments** — Markdown in comments is now rendered with the same formatting as task text.
- **Sync** — snapshots use a new format. Update every Mac so they can keep syncing, and upgrade a self-hosted Daily Sync Server before updating the app.

### 🐛 Bug Fixes

- **Board** — collapsing a column no longer briefly squeezes its cards, and column headers clear the window controls.
- **Agent approval** — the browser's consent page now waits for a decision without reloading every two seconds.

---

## v0.25.0 - 2026-09-23

### ✨ New Features

- **Agents can do much more** — Claude Code, the Claude app and Codex can now look in the trash and put a task back, log time against a task, change many tasks in one call, set the order of tasks within a day, ask what was finished between two dates, see how many times a task has been pushed to another day, and attach or detach images. No new commands appeared — the thirteen an agent already had each learned more.
- **History records who made a change** — a task's timeline now keeps who did each thing: you, Daily's built-in assistant, or an agent under the name it was approved as. An agent reading a task's history sees it too. An agent cannot sign as someone else — the name comes from the approval, not from the agent.

### 🎨 Improvements

- **Sync** — Sync writes a new format, so every Mac has to be updated: one still on an earlier version stops syncing until it is. A self-hosted Daily Sync Server has to be upgraded first, or agents are told the server is out of date.

---

## v0.24.0 - 2026-09-23

### ✨ New Features

- **Comments** — a task now has a comments tab beside its editor and its history, and the three swap in place so the panel stays the size it was. Comments are written, edited and deleted in the app, they sync between Macs, and a card on the board shows how many a task carries.
- **Comments from agents** — Claude Code, the Claude app and Codex can leave comments through a Daily Sync Server, and the built-in assistant can leave them too. Every comment carries who wrote it: the agent's own icon and the name it was approved under, or Daily's mark for the built-in assistant. An agent cannot sign as someone else — the name comes from the approval, not from the agent.

### 🎨 Improvements

- **Sync settings** — the server is now the screen rather than one option in a row of providers: its state, its devices and its agents sit together, connecting an agent unfolds in place with the commands already carrying the address, and iCloud moves to a row at the bottom. The Remote tab is now called Sync, and the window can be resized.
- **Task editor** — the task navigator and the copy buttons moved down into the footer, and a task's history left its hover popover for a tab of its own, so the timeline can be read instead of glimpsed.
- **Board columns** — a column folds and unfolds by a click on its header, and the task count moved to where the menu used to be. The setting for hiding empty columns is gone; columns always show.
- **Task IDs** — a copied ID now says what it is. New tasks, tags, projects, milestones, attachments and comments carry a two-letter mark: `DT-`, `DG-`, `DP-`, `DM-`, `DF-`, `DC-`. IDs made earlier keep working unchanged.
- **Sync** — a revoke, an approval or a refusal that fails now says so on screen instead of failing quietly.

### 🐛 Bug Fixes

- **Confirmations** — Delete and Revoke now do what a click says they do. The confirming button ignored clicks and acted only on a half-second hold, with nothing on screen saying so, which made deleting a task, emptying the trash, deleting a project, a tag or a milestone, and revoking a device or an agent all look broken. Holding still deletes where holding is the whole gesture, in a card's own menu.
- **Agent approval** — the approval card appeared in the main window and in Settings at once, and answering it in one left the other stranded. It now appears in a single window and closes everywhere the moment it is answered.

---

## v0.23.1 - 2026-09-22

### 🎨 Improvements

- **Updates** — an update that fails to install now explains why, and the download stays ready to try again.

### 🐛 Bug Fixes

- **Sync** — the server's name in Settings now follows the server when it is renamed.

---

## v0.23.0 - 2026-09-22

### ✨ New Features

- **Agents** — Claude Code, the Claude app and Codex can now read and change tasks, projects, milestones and tags through a self-hosted Daily Sync Server. The server answers them itself, so no Mac has to be awake. It needs a domain with a trusted certificate; a server reached by IP turns agents away. The server and every Mac bound to it move to this version together: until they match, a Mac pauses syncing and Sync settings names the command to run. iCloud sync is not affected.
- **Connect an agent** — sits next to Add a device in Settings → Sync, on any Mac bound to the server. It shows the address to add to the agent and waits five minutes. The agent opens a page with a six-digit code, and an approval card on the Mac shows the same code and the agent's name.
- **Agents in the device list** — each Mac lists the agents it approved, each with a Revoke button. The Mac that set up the server sees every Mac's agents, and revoking a Mac revokes its agents with it.

---

## v0.22.1 - 2026-09-17

### 🎨 Improvements

- **Dragging a task** — the card following the cursor is now a compact translucent pill instead of a full-size copy, and it narrows further over a drop zone, so the column or day underneath stays readable right up to the drop.

### 🐛 Bug Fixes

- **Board** — a collapsed column now opens while a task is held over it and closes again once the pointer moves off, so a card can be dropped into a column that was hidden. A column the card lands in stays open.
- **Calendar** — holding a task over the month arrows now pages the calendar, so a task can be moved to a day in another month.
- **Settings** — the last row of the General section is no longer cut off at the bottom of the window.
- The controls floating over the board in the header now line up with each other.

---

## v0.22.0 - 2026-09-17

### ✨ New Features

- **Blocking tasks** — a task can wait on another inside a project, and the link reads from both ends. A card shows whether it is held up, holds others up, or both. The editor, the card menu and the assistant all write the same links.

### 🎨 Improvements

- **Settings** — theme, layout, the open project, AI settings and the window's size now stay on the Mac they were set on instead of following every device. Sync writes a new format for this, so every Mac has to be updated: one still on an earlier version stops syncing until it is.
- **Board layout** — the window's controls, tags, project, date and New now float over the board in the header, which frees the bottom strip. The calendar opens downward on hover and closes when the pointer leaves.
- **Task status** — the status is a static badge on the card instead of a popup, so a click on the card opens it. The status still changes from the card menu, the editor and a drag between columns.
- **Editor** — task properties sit in one area above the text: a status row, a two-column grid, then tags and relations each on a single scrolling line.
- **Card menu** — regrouped: project sits next to milestone, the two relation entries pair up, and Open editor is gone, because a click on the card does it.
- Picking up a card no longer opens the calendar over the board. Installs that already set that option keep their value.

### 🐛 Bug Fixes

- **Editor** — unsaved edits are no longer lost when the task already open is opened again. Clicking its card does nothing, and search asks first.
- **Board** — dropping the last task of a day no longer leaves a card stuck to the pointer.
- **Tags** — a newly created tag no longer appears twice in the list.
- The app icon is now the same size as every other icon in the Dock.

---

## v0.21.0 - 2026-09-15

### 💥 Breaking Changes

- **Sidebar** — the left sidebar is gone, along with its Activity, Stats and month calendar widgets and their settings. The calendar now sits over the board.
- **Sync** — this version writes a new sync format, so every Mac has to be updated. A Mac still on an earlier version stops syncing until it is.
- **Tags** — tags now belong to a project. Existing tags move to Main, and tasks in other projects keep the tags they already carry.

### ✨ New Features

- **Backlog** — a task no longer needs a day. The Backlog column holds undated tasks and shows next to every day: moving a card out gives it the day on screen, moving it back in takes the day away.
- **Milestones** — a project's tasks can gather under a milestone with an optional target date. Its diamond fills as tasks are resolved, and the board can show one milestone, or all of them, instead of a day. A new milestone can be created right from the milestone picker.
- **Calendar over the board** — the day button at the bottom grows into a month view with Days and Milestones tabs. A card dropped on a day moves to that day; dropped on a milestone, it joins it. A setting chooses whether the calendar opens as soon as a card is picked up or only when the card is held on the button.
- **Project settings** — each project has one screen for its description, milestones and tags. The Workflow section in Settings is now called Projects.

### 🎨 Improvements

- **Editor** — numbered lists renumber themselves and keep their start number, and brackets and quotes close automatically again.
- **Projects** — Main is always listed first.
- **Deleted tasks** — now live in Settings.
- Task IDs no longer show on cards or in the editor. The card menu and the editor toolbar still copy them.

### 🐛 Bug Fixes

- **Projects** — a project created from the project picker is now selected right away, and deleting a project now removes its tasks and tags instead of leaving them hidden.
- **Editor** — code typed in a code block opened inside a list item now stays in that item instead of jumping to the start of the line.
- **AI Assistant** — the model picker now highlights the model in use.
- **Updates** — a failed background update check no longer shows an error, for example when the Mac is offline. A check started by hand still reports why it failed.

### ⚡ Performance

- Switching days, projects and milestones no longer reloads tasks, and edits appear the moment they are made.

---

## v0.20.2 - 2026-09-09

### 🐛 Bug Fixes

- **Daily Sync Server** — two problems in setting up and maintaining a server are fixed: a domain with both IPv4 and IPv6 records was reported as pointing elsewhere, and the upgrade command that Sync settings names was not on the server's path.

### ⚡ Performance

- **Sync** — changes now reach a self-hosted server about half a second after the last edit, down from two seconds. iCloud keeps its own pace, where each write costs more.

---

## v0.20.1 - 2026-09-09

### 💥 Breaking Changes

- **Sync protocol** — this version speaks a new protocol, so a self-hosted server has to be upgraded alongside the app. Until it is, the Mac stops syncing and Sync settings names the side that is behind and the command to run. Syncing resumes on its own once both match.
- **Server membership** — the Mac that set up a server is now the only one that can add another Mac or take a Mac's access away. Every other Mac bound to it syncs and nothing more. If that Mac is lost, the server console moves the role to one you still have.

### ✨ New Features

- **Devices on your server** — Sync settings on the Mac that set the server up lists every Mac bound to it: which one you are on, when each was last seen, and when it was added. A Mac that lost access stays in the list, marked, rather than disappearing.
- **Add a device** — adding a Mac starts here. Press it and the server accepts a request for five minutes. The other Mac shows a six-digit code, and an approval card opens on its own naming the code, the device, and the address the request came from — tagged when it came from your own network.
- **Revoke a Mac** — every other Mac in the list has a Revoke button. That Mac stops syncing and its row stays, marked.
- **On a Mac you don't administer from** — Sync shows what this Mac is called, which Mac approved it and when, and where devices are managed.

### 🐛 Bug Fixes

- **Updates** — an update that failed partway could leave the app unable to start. The new version is now checked before it replaces the old one, and if anything goes wrong the previous version is put back and opened instead.
- **Daily Sync Server** — `daily.sh upgrade` now carries a server across a protocol change. It used to re-pull the version it already had, so a server could never catch up with an app that had moved ahead. It also takes a backup first and restores it if the upgrade fails.

### ⚡ Performance

- **Sync** — an edit made on one Mac now reaches the others within seconds instead of minutes. Changes are sent a couple of seconds after you stop editing, and the other Mac picks them up as they arrive rather than on a timer.

---

## v0.19.0 - 2026-09-07

### 💥 Breaking Changes

Sync has been rebuilt around two providers — iCloud and a self-hosted Daily Sync Server — and the pieces that no longer fit have been removed.

- **Sync over SSH** — the SSH remote is gone. A Mac that synced over SSH keeps its local data and reverts to no remote until iCloud or a Daily Sync Server is chosen; the stored SSH host and folder are cleared on first launch.
- **Daily CLI** — the `daily` command-line tool and the settings row that installed it have been removed. The CLI ran as its own sync node over the SSH remote, so it went with it.

### ✨ New Features

- **Daily Sync Server** — a self-hosted alternative to iCloud sync. Run the server on a machine of your own with a single install command, then bind each Mac to it: the first with the six-digit claim code the server prints, the rest by approval from a Mac already connected. A self-signed certificate is pinned by fingerprint on first use, and a later certificate that does not match is refused before any credential is sent.
- **Switching providers is a migration** — Sync settings hold one control with three positions: Off, iCloud, Self-hosted. Moving between them compares what each side holds, asks for a direction only where the two genuinely disagree, and completes only once both sides carry the merged result. A migration that fails rolls back and leaves sync running where it started.

### 🔒 Security

- **Sync** — hardened settings merging against a crafted key in a synced snapshot that could reach shared app internals.

---

## v0.18.0 - 2026-08-15

### ✨ New Features

- **Text size** — General settings gains small, normal, and large text size. The setting stays on the device it's set on, and panel widths scale with it.
- **CLI projects** — the `daily` CLI can now create, rename, delete, and switch the active project, and `tasks move-project` moves a task between projects without touching its content, schedule, status, tags, or time.
- **CLI tags** — `tags create` and `tags update` round out tag management from the terminal: create a tag with a color, rename or recolor an existing one, with task assignments preserved.
- **CLI task details** — `daily task <id>` now prints a full field view — status, schedule, project, tags, estimate, tracked time, timestamps, and attached files with their paths on disk — instead of a one-line row. The same view is available as `--full` on `tasks`, `today`, and `tasks deleted`.

### 🐛 Bug Fixes

- **Attachments** — pasted and uploaded images are re-encoded to WebP, but were saved under the original file's extension and type, so a screenshot landed on disk as `.png` while its contents were WebP. The extension and type are now read from the file's actual contents, and the alt text an image gets on upload no longer carries an extension at all.
- **Editor** — fixed the source of a link or image showing up mangled when the cursor entered its line, leaving fragments like `image.png =500x209)` behind instead of the full markup.
- **Daily CLI** — fixed `daily` exiting silently without running the command when installed globally from npm.

---

## v0.17.5 - 2026-07-29

### ✨ New Features

- **CLI task tags** — the `daily` CLI gains `tasks tag add` and `tasks tag remove` for attaching and detaching an existing tag on a task, without touching any other field.

---

## v0.17.4 - 2026-07-25

### ✨ New Features

- **Activity previews** — hovering a task ID in the Activity feed shows a preview card with the task's content, tags, status, and tracked time. Tasks that no longer exist show a short "Task deleted" note instead.

### 🐛 Bug Fixes

- **Activity** — the feed now lists every event recorded for a task on a day, instead of collapsing them to the most recent one.

---

## v0.17.3 - 2026-07-20

### ✨ New Features

- **CLI sync doctor** — the `daily` CLI gains a `sync doctor` command that inspects the sync setup without changing anything: whether the sync folder is reachable, whether the snapshot is valid, its version, and how many tasks, tags, branches, and files it holds. Exits non-zero on a blocking problem so scripts and cron can react, and `--json` emits a machine-readable report.

### 🎨 Improvements

- **Task IDs** — a short task ID now shows on each board card and in the task editor's details, so a specific task is easy to reference.
- **Sync** — each device now keeps its own remote configuration (iCloud on/off, SSH host and folder) locally instead of carrying it in the synced data, so setting up a remote on one Mac no longer overwrites another device's sync settings.

---

## v0.17.2 - 2026-07-18

### 🎨 Improvements

- **Sync** — the Sync settings are cleaner: each remote shows its status as a dot next to its name (a spinner while syncing), and the last-sync time plus a single **Sync Now** button now sit in one shared footer for iCloud and SSH together.

---

## v0.17.1 - 2026-07-18

### 🎨 Improvements

- **Daily CLI** — the `@scheron/daily-cli` package now ships with its own documentation on npm.

---

## v0.17.0 - 2026-07-18

### ✨ New Features

- **Daily CLI** — a companion `daily` command-line tool (via `@scheron/daily-cli`) to manage tasks, tags, and projects from the terminal. It outputs stable JSON and ships a `daily schema` contract so scripts and AI agents can drive it, and runs against the desktop app's database or standalone as its own sync node.
- **Sync over SSH** — Daily can now sync with an external node over SSH, alongside iCloud, so a headless machine or server running the CLI stays in sync. The renamed **Remote** settings section configures the SSH host and folder and shows per-remote sync status.
- **Ornith 1.0 9B** — an agentic coding model (Qwen3.5-9B fine-tune) with native tool calling joins the downloadable local model catalog.

### 🔒 Security

- **Sync** — hardened attachment syncing against a path-traversal edge case where a folder named like the assets directory could be used to read or write files outside it.

---

## v0.16.3 - 2026-07-08

### ✨ New Features

- **Self-updating model catalog** — the local AI model list now refreshes from an online catalog, so new models appear without updating the app.
- **Qwythos 9B** — a Claude-style reasoning model (Qwen3.5-9B fine-tune) joins the downloadable catalog.

### 🎨 Improvements

- Local models dropped from the catalog now stay installed and can be removed manually, instead of disappearing on their own.

---

## v0.16.2 - 2026-07-04

### ✨ New Features

- **Main Color** — Settings now includes five base palettes that tint the app background and text across light and dark themes, separate from the accent color.
- **Tag slash commands** — the task editor slash menu now includes Add Tag and Remove Tag actions with tag autocomplete, so task tags can be changed without leaving the editor body.

### 🐛 Bug Fixes

- Fixed header tag filters crowding the toolbar when a day has many tags; extra tags now stay in a compact hover menu.
- Fixed selected text in the task editor being too dark to read on light themes.

---

## v0.16.1 - 2026-07-02

### 🎨 Improvements

- Tag lists are now sorted alphabetically — in Settings, pickers, and comboboxes.
- **Stats** — periods without completed tasks show a clean empty chart instead of bare axis labels, and the histograms have clearer titles.
- New tasks open with the cursor already in the body, ready to type.

### 🐛 Bug Fixes

- Fixed an empty history popover showing on tasks that have no recorded changes yet.

---

## v0.16.0 - 2026-07-02

### ✨ New Features

- **Kanban Task Board** — tasks now live on a persistent three-column board (active, discarded, done) with drag-and-drop between columns and statuses. Clicking a task opens a resizable slide-in editor with property rows (status, date, project, time, tags), a markdown body with a floating toolbar, and prev/next navigation; duplicate, copy, and delete are available right from the editor header. Tasks can be dropped onto the calendar widget to reschedule.
- **Task Activity History** — every meaningful task change (created, completed, edited, moved, deleted, restored) is logged and synced across devices. The new Activity widget shows a day-by-day feed of what changed, with inline restore for tasks deleted the same day, and each task gets its own history popover in the editor.
- **Markdown Editor Upgrades** — fenced code blocks get real syntax highlighting with a copy button, markdown tables render as live click-to-edit tables, and typing "/" opens a menu for inserting headings, lists, quotes, checkboxes, and other blocks.
- **Assistant Web Access** — the assistant can now read a web page on request. Fetches are guarded: private and internal addresses are blocked, page content is treated as untrusted, and the first fetch asks for confirmation (with a settings toggle to allow it automatically). Long pages can be read in parts.
- **Context-Window Indicator** — a ring next to the send button shows how full the model's context window is, sized to the active model and tracked per turn.
- **More Local Models** — GLM-4 9B, Mistral Nemo 12B, and Llama 3.1 8B join the downloadable catalog alongside the Qwen3.5 family.

### 🎨 Improvements

- **Refreshed design** — flat full-bleed panels with hairline dividers replace bordered cards across the app, and the 14 named themes are simplified to a light/dark/system mode plus 9 accent presets (existing settings migrate automatically).
- **Settings redesign** — reorganized into General, iCloud, AI, Workflow, and Debug sections, with drag-to-reorder widget management and a cleaner AI provider setup.
- **Stats widget** — redesigned with resolution and tag-composition rings, weekday/hour histograms, peak highlights, and a week/month toggle.
- **Pickers** — project and tag pickers are now searchable comboboxes with inline create.
- **Editor ergonomics** — hanging indents for wrapped list items, automatic ordered-list renumbering, and keyboard navigation for autocomplete.
- **Assistant chat** — copy and clear actions, smarter auto-scroll while streaming, grouped collapsing tool calls, and polished markdown output that formats tasks and tables properly.
- **Trash cleanup** — old deleted items are cleaned up automatically on every launch; the Trash settings page is replaced by same-day restore in the Activity widget.

### 🐛 Bug Fixes

- Fixed selected text in the task editor being nearly invisible instead of clearly highlighted.
- **AI Settings** — fixed hitting "Connect" resetting an already-chosen model back to the first one in the list.
- **Assistant chat** — fixed long unbroken text and wide tables overflowing the chat bubble width.
- Fixed raw markdown syntax staying visible on a line after the editor loses focus.

---

## v0.15.1 - 2026-06-07

### 🐛 Bug Fixes

- **Local Models** — fixed the model catalog appearing empty in AI settings after the v0.15.0 update.

---

## v0.15.0 - 2026-06-07

### ✨ New Features

This release focuses on the AI assistant — it now streams responses live, remembers conversations, and ships a new local model catalog.

**Live AI Streaming**

- Responses stream as they're generated, with reasoning shown in a collapsible panel that displays how long the model spent thinking.
- Markdown rendering and syntax-highlighted code blocks for replies.
- New Retry button to redo a response from scratch.

**Stateful AI Assistant**

- Conversations persist across app restarts, so the assistant remembers context from yesterday.
- Destructive tool calls require explicit confirmation before running.
- Live status updates show what the assistant is working on at each step.
- Backed by a scenario-based eval harness — destructive-confirmation, cancellation mid-execution, and respond-tool invariants run on every change to the agent loop.

**Local Models — Qwen3 and Hermes 3**

- New agent-friendly model catalog with Qwen3 and Hermes 3.
- Pause and resume large downloads without starting from zero.
- Models unload automatically after a configurable idle window to free memory.
- Every sampling control (temperature, top_p, top_k, min_p, repeat penalties, etc.) is exposed in settings.

### 🎨 Improvements

- **Local model setup** — clearer feedback while downloading: Continue button when paused, verifying spinner during sha256 check, and a live percent for partial downloads.
- **Compatibility mode for older models** — tool calls now work for OpenAI-compatible models that don't natively support function calls, including Qwen 3.5 and similar fine-tunes.

### 🐛 Bug Fixes

- **Sync** — fixed sync hanging when iCloud was still downloading the remote snapshot in the background.
- **AI Assistant** — fixed remote thinking-mode models (DeepSeek R1 and similar) failing to make tool calls.
- **Local Models** — fixed the local server staying loaded after the active model was deleted. Concurrent connection checks no longer create overlapping retry loops.
- **Stability** — reduced memory pressure on M1/M2 machines during model verification (sha256 is now chunked).

### ⚡ Performance

- Listing installed local models is noticeably faster, especially when several models are installed — disk checks now run in parallel instead of one at a time.

---

## v0.14.3 - 2026-04-05

### 🐛 Bug Fixes

- Fixed tag filter not resetting when all tasks with a filtered tag are moved, deleted, or change status.
- Fixed images getting distorted instead of scaling proportionally in narrow task cards.
- Added automatic retry for images that fail to load after sync, with a manual retry button as fallback.
- Fixed markdown checkboxes being vertically centered instead of top-aligned on multi-line text.
- Added a "Copy" button to the image preview modal for copying images to clipboard.

---

## v0.14.2 - 2026-04-01

### 🐛 Bug Fixes

- **Sync** — fixed crash during pull that caused every sync attempt to fail with a database constraint error
- **iCloud Sync** — improved snapshot loading so iCloud placeholders no longer behave like missing remote data during sync

---

## v0.14.1 - 2026-03-25

### 🔄 Storage & Sync Improvements

- **Sync Engine Architecture** - Robust synchronization system
  - SyncEngine orchestrates pull/push operations between local and remote storage
  - Snapshot-based sync with metadata comparison for efficient updates
  - Snapshot integrity validation with SHA-256 hashing
  - Auto-sync scheduler with configurable intervals
  - Event broadcasting for real-time UI updates

---

## v0.14.0 - 2026-03-24

### 🔄 iCloud Sync Improvements

Complete sync system overhaul: replaced snapshot-based approach with incremental delta synchronization and field-level merge.

**New architecture:**

- **Delta sync engine** — incremental sync of only changed fields via iCloud Drive
- **Field-level merge** — concurrent edits to different fields of the same document on different devices are both preserved
- **Change log** — SQLite triggers automatically capture all field-level mutations
- **Offline queue** — changes accumulate in local queue and sync when connectivity is restored
- **Audit trail** — structured log of each sync cycle (`sync_audit`) for debugging
- **New device bootstrap** — new devices automatically pull data from baseline

**Technical changes:**

- `SyncEngine` fully rewritten: push-delta → pull-delta → field-merge → apply

---

## v0.13.0 - 2026-03-23

### ✨ New Features

- Drag & drop tasks to footer days or calendar popup to reschedule them to a different day

### 🎨 UI/UX Improvements

- Footer calendar now opens on hover instead of click, and closes when mouse leaves

---

## v0.12.14 - 2026-03-15

### 🎨 UI/UX Improvements

- Improve a new compact interface

---

## v0.12.13 - 2026-03-14

### ✨ New Features

- Redesigned UI: Introduced a new compact interface, removing the sidebar and reorganizing sections for a more minimalist workflow.
- Settings: Now opens in a separate window.
- Search: Available as a modal within the main window; accessible via toolbar, menu, or shortcut.
- AI Assistant: Launched in its own standalone window.
- Tags Management: Now a modal in the main window; accessible via toolbar, menu, or shortcut.
- Deleted Tasks: Managed through a dedicated modal window; accessible from the menu or shortcut.

### 🐛 Bug Fixes

- Fixed settings not syncing via iCloud

---

## v0.12.12 - 2026-03-14

### 🏗️ Storage Migration — PouchDB → SQLite

- **SQLite Storage Backend** — Replaced PouchDB with SQLite
- **Disk-Based File Storage** — Files stored on disk instead of base64-encoded in database
- **Simplified Storage Layer** — Removed PouchDB-specific complexity
- **iCloud Sync Improvements** — More reliable cross-device synchronization

### 🧹 Cleanup

- Removed PouchDB legacy code and migration bridge
- Removed `pouchdb` dependencies

---

## v0.12.10 - 2026-03-10

### ✨ New Features

- Replace `sh` install script with homebrew
- Add Auto Update App system

---

## v0.12.2 - 2026-02-22

### 🐛 Bug Fixes

- Fixed main window state restore on app restart:
  - Window size is now persisted and restored correctly.
  - Fullscreen and maximized states are restored correctly between sessions.

---

## v0.12.0 - 2026-02-22

### ✨ New Features

- **Compact Mode Footer Navigation** — Introduce new compact navigation UI mode

- **Projects / Branches Workflow** — Added Git-like project branches for task isolation
  - Added dedicated `Settings -> Project Management` section for create/rename/delete flows
  - Added move-task-to-project action in task context menu
  - Search now shows project for each result and switches to the target branch before navigation

### 🎨 UI/UX Improvements

- Image preview modal for task content images
- Task context menu now has separate actions: `Copy ID` and `Copy Task`.
- Added `Delete All` in `Settings -> Deleted Tasks` with confirmation.

---

## v0.11.0 - 2026-02-21

This release focuses on faster task organization, clearer layouts, and smoother day-to-day planning.

### ✨ New Features

- **Flexible Task Layouts** — Switch between `List` and `Board` layouts
  - Keep empty board columns hidden or collapsed
  - In board view, tasks move between columns automatically when status changes

- **Drag-and-Drop Task Management** — Move tasks across board columns
  - Reorder tasks in list view
  - Reorder tasks within columns in board view

- **Task Context Menu** — Faster access to common actions

- **Inline Tag Commands in Editor** — Manage tags while you type
  - Type `#tag` to attach a tag and `-#tag` to detach
  - Use autocomplete suggestions for faster selection

### 🎨 UI/UX Improvements

- **Refined Layout & Tags Settings** — Easier control over workspace behavior
  - New settings section with layout previews
  - Improved tag controls and clearer tag display
  - Extended tag name limit for better naming flexibility

- **Smoother Month Navigation** — Navigate calendar months with wheel or horizontal swipe gestures

- **Expanded Global Shortcuts** — Faster workspace navigation and actions

### 🐛 Bug Fixes

- Fixed an issue where task editor content could shrink while editing in scrollable board columns.
- Fixed incorrect relative date labels for `Today` and `Yesterday`.
- Fixed inconsistent tag ordering.
- Fixed an issue where the current day was not highlighted in the Quick Actions date picker.

---

## v0.10.0 - 2026-02-09

### ✨ New Features

- **AI Assistant** — Built-in AI chat assistant accessible from the sidebar
  - Chat with AI asistant
  - AI can create, update, complete, and manage tasks
  - Configurable OpenAI API key and model selection in settings

- **Glass UI Theme** — New theme with semi-transparent background
  - Glass UI theme with semi-transparent background for modern aesthetic
  - Can be applied simultaneously with other themes for layered visual effects

- **Deleted Tasks Management** — Enhanced control over recently deleted tasks
  - Restore deleted tasks to their original dates
  - Permanently delete tasks with confirmation
  - Manage all recently deleted tasks from dedicated interface

---

## v0.9.0 - 2026-01-25

### ✨ New Features

- **In-Place Task Editor** - Redesigned task editing experience with inline editing
  - TaskEditorCard component replaces modal editor for seamless editing workflow
  - Edit tasks directly in the task list without opening separate windows
  - Real-time content editing with CodeMirror integration
  - Support for creating new tasks with placeholder in task list
  - Keyboard shortcuts: `Cmd/Ctrl+Enter` to save and close, `Cmd/Ctrl+Shift+Enter` to save and continue
  - Automatic focus management for better editing flow

- **Deleted Tasks Management** - Complete system for managing deleted tasks
  - New DeletedTasks module accessible from sidebar
  - View all deleted tasks with full task details and metadata
  - Restore deleted tasks with automatic navigation to restored task's date
  - Permanent deletion with confirmation popup
  - Visual highlighting of restored tasks for easy identification
  - Loading states and empty state handling

- **Calendar Month View** - Enhanced calendar navigation
  - New CalendarMonth component for month-based date selection
  - Integrated with sidebar for improved date navigation
  - Shows task activity indicators on calendar days

- **Confirm Popup Component** - Reusable confirmation dialog
  - ConfirmPopup component with customizable messages and actions
  - Progress fill animation for destructive actions
  - Flexible positioning and styling options
  - Used for permanent task deletion and other critical confirmations

### 🎨 UI/UX Improvements

- **Enhanced Task Editing Experience** - Improved editor workflow and feedback
  - Unsaved changes detection with confirmation dialog on close
  - Initial state tracking to detect content, tags, and time estimation changes
  - Better visual feedback for editing state
  - Improved placeholder instructions for markdown editing
  - Seamless transition between task card and editor views

- **Improved Task Filtering** - Refactored task filtering logic
  - Better integration with tag filtering
  - More efficient filtering performance
  - Cleaner code organization for filter logic

---

## v0.8.0 - 2025-12-04

### ✨ New Features

- **Search** - Search across all tasks with intelligent fuzzy matching
  - Search panel accessible from sidebar (search icon)
  - Fuzzy matching handles typos and partial matches automatically
  - Click any result to navigate directly to that day and automatically scroll to the task
  - Tasks are highlighted when navigated from search results for easy identification
  - Filter search results by task status (all, active, done, discarded)
  - Results sorted by relevance score and recency

---

## v0.7.1 - 2025-12-03

### ✨ New Features

- **CodeMirror Integration** - Complete markdown editor overhaul with advanced editing capabilities
  - WYSIWYG support for visual markdown editing
  - Enhanced markdown support with GFM features

---

## v0.6.3 - 2025-12-02

### 🐛 Bug Fixes

- Fixed an issue where sidebar does not shows menu

---

## v0.6.2 - 2025-12-02

### 🔄 Time Tracking Improvements

- **Redesigned Time Estimation & Tracking** - Changed approach to time estimation and task time tracking
  - Removed timer functionality for automatic time tracking
  - Added manual time addition/subtraction with preset buttons or input field
  - More flexible and precise control over time spent on tasks

---

## v0.6.1 - 2025-12-01

### 🎨 UI/UX Improvements

- **Redesigned Sidebar Navigation** - Replaced accordion panels with bottom menu bar navigation
  - Removed collapsible accordion panels for cleaner, more focused interface
  - New bottom menu bar with icon-based navigation (Calendar, Tags, Cloud Sync, Themes, Help)
  - Active sections display labels with smooth slide animations
  - Combined Calendar and Active Tasks into single section for related features
  - On mobile/tablet, toggle button always in main header for consistency
  - Collapsed sidebar shows minimal week calendar view

- **Simplified Tag System** - Streamlined tag creation and management
  - Removed emoji support from tags for cleaner, more minimal interface
  - All tags now consistently use hash (#) symbol
  - Redesigned tag creation form with inline input and color picker
  - Tag input now includes hash symbol prefix and clear button
  - Added 10 carefully selected colors with no duplicates
  - Tags list and creation form now visible simultaneously

---

## v0.6.0 - 2025-11-30

### ✨ New Features

- **iCloud Synchronization** - Smart sync system for seamless cross-device experience
  - Automatic background synchronization pulls changes from iCloud every 5 minutes
  - Manual push to upload local changes to iCloud when needed
  - Smart sync strategy: automatic pull for downloads, manual push for uploads
  - Real-time sync status with visual indicators (inactive, active, syncing, error)
  - Sync settings persisted across app restarts
  - Minimum 1-second sync duration for better user feedback
  - Local-first architecture: PouchDB remains source of truth
  - Backend initialization only when sync is enabled (privacy-focused)

- **File Attachments System** - Full support for attaching files to tasks
  - CRUD operations for file attachments with PouchDB `_attachments`
  - Custom protocol handler (`daily://file/{id}`) for secure file access
  - File metadata storage with FileModel and FilesService
  - Integrated attachment management directly in tasks

- **Enhanced Tag Management** - Improved tag system with database integration
  - Full CRUD operations for tags through TagModel and TagsService
  - Task-tag associations with normalized storage (tags stored as string references)
  - Tag hydration in service layer for rich domain objects
  - O(1) tag lookup with Map-based caching

- **DB Viewer Tool** - Developer tool for database inspection
  - In-app database viewer accessible via menu
  - IPC integration for document management
  - Real-time view of PouchDB documents and structure

### 🏗️ Architecture Refactoring

- **Storage Layer Redesign** - Multi-layered storage architecture
  - Implemented StorageController facade pattern coordinating all services
  - Created Service Layer (TasksService, TagsService, FilesService, SettingsService)
  - Built Model Layer for direct PouchDB operations (TaskModel, TagModel, FileModel, SettingsModel)
  - Added Mapper Layer for bidirectional transformation between domain models and documents

- **Document Mappers** - Clean separation between domain and storage
  - `taskToDoc()` / `docToTask()` - Task ↔ TaskDoc transformation
  - `tagToDoc()` / `docToTag()` - Tag ↔ TagDoc transformation
  - `settingsToDoc()` / `docToSettings()` - Settings ↔ SettingsDoc transformation
  - `fileToDoc()` / `docToFile()` - File ↔ FileDoc transformation
  - Document ID strategy with type prefixes (task:, tag:, file:, settings:)

- **IPC Reorganization** - Improved IPC handler structure
  - Reorganized IPC setup into logical modules (storage, window, timer, menu, devtools)
  - Better separation of concerns for IPC handlers
  - Updated window handling for better lifecycle management
  - Enhanced storage interaction patterns

### 🔄 Storage & Sync Improvements

- **Sync Engine Architecture** - Robust synchronization system
  - SyncEngine orchestrates pull/push operations between PouchDB and remote storage
  - Snapshot-based sync with metadata comparison for efficient updates
  - LWW (Last Write Wins) merge strategy for conflict resolution
  - Snapshot integrity validation with SHA-256 hashing
  - Auto-sync scheduler with configurable intervals
  - Event broadcasting for real-time UI updates

---

## v0.5.0 - 2025-11-24

### ✨ New Features

- **🚀 New Data Storage System** - Completely redesigned storage architecture
  - Significantly faster loading and saving of tasks
  - Improved performance when working with large amounts of data
  - More reliable data storage
  - Automatic migration of existing data without data loss

- **📎 File Attachments** - Added support for attaching files and images to tasks
  - Drag and drop files directly into the task editor
  - Images are automatically scaled for convenient viewing
  - All attachments are stored locally and available offline

- **🏷️ Enhanced Tag System** - Faster and more convenient tag management
  - Instant search and filtering by tags
  - Improved performance when working with large numbers of tags
  - More stable task-tag associations

### ⚡ Performance Improvements

- **⚙️ Settings Optimization** - Improved application settings management
  - Faster saving and applying of settings changes
  - Improved synchronization of settings between application components

### 🐛 Bug Fixes

- Fixed issue with duplicate file attachments
- Improved sorting of filtered tasks by status
- Fixed Markdown header styles for better readability
- Improved visibility of interface element borders

---

## v0.4.2 - 2025-09-22

### ✨ New Features

- **Calendar Navigation** - Added "Today" button functionality for quick navigation to current date
- **Sidebar Navigation** - Added navigation buttons for previous and next week in minimized sidebar

### 🐛 Bug Fixes

- **Tags Display** - Fixed issue where tags were showing for all daily tasks instead of only filtered tasks
- **Timer Window** - Fixed timer window not closing when main window is closed
- **Styles** - Updated checkbox colors to use accent color variables for better consistency
- **Markdown Elements** - Fixed background color for markdown elements to use muted background variable

### 🏗️ Build Improvements

- **Build Configuration** - Removed Windows and Linux build configurations, focusing on macOS-only support
- **Icon Generation** - Update icon generation script for new macOS Tahoe version

---

## v0.4.1 - 2025-08-31

### 🐛 Bug Fixes

- Fixed color fill not working when holding delete task button

## v0.4.0 - 2025-08-31

### ✨ New Features

- **🎯 Focus Timer** - Introducing a dedicated focus timer window to help user stay concentrated on each tasks
  - Track time spent on individual tasks
  - Visual progress indicators showing completion percentage
  - Separate timer window for distraction-free focus sessions
  - Real-time timer statistics and focus session tracking

- **⏱️ Estimated Time Tracking** - Plan your day better with time estimation features
  - Set estimated time for tasks during creation or editing
  - Visual indicators showing actual vs estimated time
  - TimePicker component for easy time selection
  - Smart duration formatting and display

### 🎨 UI/UX Improvements

- **🎨 Major Interface Redesign** - Complete visual overhaul of the interface

- **Enhanced Task Cards** - Redesigned task items with better visual hierarchy
  - Better visual indicators for task status
  - Cleaner presentation of time information
  - Enhanced quick actions and status management

- **Restructured Main Interface** - Complete reorganization for better workflow
  - New header component with improved navigation
  - Redesigned toolbar with dedicated edit and filter panels
  - Better content organization and layout structure
  - Improved day picker with calendar integration

- **📱 Interactive Tooltips** - Added tooltip support throughout the interface for better user guidance

---

## v0.3.5 - 2025-08-18

- fix: issue where save&continue not saves tags
- refactor(ui): reorganize components into common directory structure
  feat: add watch on add or delete current robot portfolios for subscribe

## v0.3.6 - 2025-08-25

### ✨ New Features

- **Task Rescheduling** - Tasks are now flexible! Move them to any day you want with the new **Move Task** option in edit mode.

---

## v0.3.5 - 2025-08-17

### 🐛 Bug Fixes

- **Task Editor** - Fixed issue where "Save & Continue" action was resetting previously assigned tags instead of preserving them

### 🏗️ Code Organization

- Improved UI components structure for better maintainability

---

## v0.3.4 - 2025-07-06

### 🎨 UI/UX Improvements

- **Theme flexibility** - Dark themes can now be used with light mode system preferences
- **Task styling** - Removed line-through style for completed tasks for better readability

### 🏗️ Architecture Refactoring

- **Enhanced app lifecycle management** - Consolidated setup functions and improved protocol handling
- Improved CSP (Content Security Policy) setup
- Better protocol handling for deep links and file associations
- Optimized cache utility performance

---

## v0.3.3 - 2025-06-26

### 🏗️ Architecture Refactoring

- **Major storage architecture refactoring** - Complete overhaul of the storage system with new modular architecture
- Streamlined storage migration process with consolidated migration logic
- Enhanced asset and config handling capabilities

### 🔧 Code Organization Improvements

- Reorganized main process structure for better maintainability:
  - Moved core functionality to dedicated `core/` directory
  - Split IPC handlers into logical modules (`core/ipc.ts`)
  - Reorganized menu handlers (`core/menu/`)
  - Improved setup modules (`core/setup/`)
- Updated main entry point architecture for better static file handling
- Consolidated utility functions with new helper modules
- Added caching utilities and improved file handling

### 🧹 Cleanup & Performance

- Removed legacy storage manager implementation
- Eliminated deprecated helper functions and unused code
- Improved development server and build scripts

---

## v0.3.2 - 2025-06-25

### 🔄 Storage Improvements

- Performance improvements with caching system

---

## v0.3.1 - 2025-06-23

### 🔄 Storage Synchronization

- Cross-device storage sync with automatic synchronization
- Performance improvements for large storage operations
- Real-time sync status with loading indicators

---

## v0.3.0 - 2025-06-22

### ✨ Obsidian-like File Storage

- Tasks now stored as individual markdown files with YAML frontmatter
- Organized by date in Documents/Daily/YYYY-MM-DD/ structure
- Local-first approach with cloud sync compatibility
- Assets stored separately in assets/ folder
- Automatic migration from previous storage system

---

## v0.2.1 - 2025-06-16

### Bug Fixes

- Fixed the issue where the app wouldn't apply the system theme on launch

---

## v0.2.0 - 2025-06-14

### First Public Release

🚀 **Daily** — a minimalist, offline-first task manager designed around your daily Markdown notes.

No cloud. No accounts. Just tasks, just days.

#### 📦 Download

| OS       | Installer                                                                                    |
| -------- | -------------------------------------------------------------------------------------------- |
| 🖥 macOS | [Download `.dmg`](https://github.com/scheron/Daily/releases/download/v0.2.0/Daily-0.2.0.dmg) |

> If you see a warning about an unverified developer, [follow the update instructions](https://github.com/scheron/Daily#-updating).

#### ✨ Features

- Organize tasks by day 📅
- Markdown support 📝
- Keyboard-first UX ⌨️
- Tags & multiple themes 🎨
- Dotfiles integration (`~/.config/daily`)
- Local-first & exportable as `.md`

#### 🔄 Updating

Daily doesn’t auto-update. You’re in control.  
Update instructions: [#-updating](https://github.com/scheron/Daily#-updating)

Let Daily help you stay on track — one day at a time. ☀️
