# Assistant

About: Conversations with the built-in Daily Assistant.

## task-links

In Assistant replies, a linked task title (`[Title](daily://task/DT-…)`) stays a readable text link and shows the task preview popup on hover or keyboard focus when the target task is live, without any native browser tooltip.
A standalone task ID (`DT-` followed by 21 ASCII letters or digits) that resolves to a live, non-deleted task renders as a compact inline task chip (status icon and 6-character short hash in status color, without a native browser tooltip) in both Assistant replies and user messages, including saved conversations. Hovering or focusing the chip opens the task preview popup placed above or below inside the compact Assistant window. IDs inside inline code or code blocks, partial or embedded IDs, legacy unprefixed IDs, and unknown or deleted standalone IDs remain plain text.
Activating a task link or chip opens the referenced task in the main window, respecting the existing protection for unsaved edits. If a linked title's task is unavailable, Daily explains this and leaves the current editor intact. The Assistant window stays synchronized with task changes so chip statuses and hover previews reflect current task data. MCP and task search keep their existing behavior.
Why: People can distinguish tasks with identical titles, inspect referenced tasks immediately inside the compact Assistant window, and open the exact target task safely in the main window.
Done: Ask about two tasks with identical titles -> each linked title stays readable text, shows its task preview popup on hover without a native tooltip, and opens its own task in the main window.
Done: Reopen or send a conversation containing a live standalone task ID in both a user message and an Assistant reply (including formatted text followed by punctuation) -> each renders as a compact status chip, previews on hover inside the Assistant window, and opens the task in the main window. A partial ID, an embedded ID, a code-formatted ID, an unknown or deleted standalone ID, and an unlinked title stay plain text.
Done: Follow a task link or chip while editing another task with unsaved changes and cancel -> the current task and unsaved edits remain. Follow a linked title to a deleted task -> Daily reports that it is unavailable and preserves the edits.
Done: Change a referenced task's status or delete it while the Assistant window is open -> its chip updates its status color/icon or reverts to plain text immediately without reopening the window.
