# Task Editor

About: Editing a task and its properties and subtasks in the task panel.

## subtask-draft

The New subtask row offers Open subtask immediately, even when empty. The row and full Markdown editor share one unsaved draft. Back focuses the row again. Editing the first line there preserves the remaining Markdown and attachments.
Moving between the row and full editor neither saves nor discards the draft. Leaving the row for another control removes an empty draft and adds a nonempty one exactly once. For a new parent task, the subtask stays pending until the parent is saved.
Why: People can start with a short title, add detail and return to the list without losing work or creating duplicate subtasks.
Done: Open an empty New subtask row in the full editor and go Back -> the empty row has focus. Move focus elsewhere -> the row disappears and the subtask count is unchanged.
Done: Type a title, open the editor, add a formatted second paragraph and an attachment, go Back, edit the title and reopen -> the complete draft is present. Go Back and leave the row -> exactly one subtask contains the revised title, paragraph and attachment.
Done: Repeat with a new parent task -> the subtask appears once in the draft. Save and reopen the parent -> one copy remains with all its content.

## property-labels

Task property values show the full height of their letters at every interface size. Long values still fit on one line with an ellipsis when width runs out.
Why: Cutting off the bottoms of letters makes even short values like Backlog hard to read.
Done: In the Electron task panel, inspect Backlog at each interface size -> the entire lower curve of the g is visible and the icon stays aligned.
Done: Narrow the panel with a long project or milestone name containing g, p and y -> the visible letters retain their descenders and the name ends with an ellipsis.
