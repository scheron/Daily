# Assistant

About: Conversations with the built-in Daily Assistant.

## task-links

In new replies, the Assistant links a referenced task's title to its full task ID. A standalone task ID in reply text is also a link, including in saved conversations. Each link targets the exact, case-sensitive ID consisting of `DT-` followed by 21 ASCII letters or digits. A title alone never triggers a lookup.
Activating a link opens the task in the main window, respecting the existing protection for unsaved edits. If the task is unavailable, Daily explains this and leaves the current editor intact. These rules apply only to built-in Assistant replies. MCP and task search keep their existing behavior.
Why: People can open the exact task the Assistant found or created, even when several tasks share a title.
Done: Ask about two tasks with identical titles -> each linked title opens its own task in the main window.
Done: Reopen a conversation with a bold task ID followed by punctuation -> the ID opens the task. A partial ID, an ID embedded in a longer identifier and an unlinked title stay plain text.
Done: Follow a link while editing another task and cancel the switch -> the current task and unsaved edits remain. Follow a link to a deleted task -> Daily reports that it is unavailable and preserves the edits.
