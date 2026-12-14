# Opening tasks, drafting subtasks and reading Activity in Daily

## Why

People have to search for tasks the Assistant just mentioned and save a subtask before they can format a long draft. Reading a discussion one comment at a time makes it hard to follow the history. In the editor, clipped letters make properties harder to read, and changing a heading back to a paragraph should let the writer choose which formatting to keep.

## Spec

+ assistant#task-links
About: Conversations with the built-in Daily Assistant.
In new replies, the Assistant links a referenced task's title to its full task ID. A standalone task ID in reply text is also a link, including in saved conversations. Each link targets the exact, case-sensitive ID consisting of `DT-` followed by 21 ASCII letters or digits. A title alone never triggers a lookup.
Activating a link opens the task in the main window, respecting the existing protection for unsaved edits. If the task is unavailable, Daily explains this and leaves the current editor intact. These rules apply only to built-in Assistant replies. MCP and task search keep their existing behavior.
Why: People can open the exact task the Assistant found or created, even when several tasks share a title.
Done: Ask about two tasks with identical titles -> each linked title opens its own task in the main window.
Done: Reopen a conversation with a bold task ID followed by punctuation -> the ID opens the task. A partial ID, an ID embedded in a longer identifier and an unlinked title stay plain text.
Done: Follow a link while editing another task and cancel the switch -> the current task and unsaved edits remain. Follow a link to a deleted task -> Daily reports that it is unavailable and preserves the edits.

+ task-editor#subtask-draft
About: Editing a task and its properties and subtasks in the task panel.
The New subtask row offers Open subtask immediately, even when empty. The row and full Markdown editor share one unsaved draft. Back focuses the row again. Editing the first line there preserves the remaining Markdown and attachments.
Moving between the row and full editor neither saves nor discards the draft. Leaving the row for another control removes an empty draft and adds a nonempty one exactly once. For a new parent task, the subtask stays pending until the parent is saved.
Why: People can start with a short title, add detail and return to the list without losing work or creating duplicate subtasks.
Done: Open an empty New subtask row in the full editor and go Back -> the empty row has focus. Move focus elsewhere -> the row disappears and the subtask count is unchanged.
Done: Type a title, open the editor, add a formatted second paragraph and an attachment, go Back, edit the title and reopen -> the complete draft is present. Go Back and leave the row -> exactly one subtask contains the revised title, paragraph and attachment.
Done: Repeat with a new parent task -> the subtask appears once in the draft. Save and reopen the parent -> one copy remains with all its content.

+ task-editor#property-labels
Task property values show the full height of their letters at every interface size. Long values still fit on one line with an ellipsis when width runs out.
Why: Cutting off the bottoms of letters makes even short values like Backlog hard to read.
Done: In the Electron task panel, inspect Backlog at each interface size -> the entire lower curve of the g is visible and the icon stays aligned.
Done: Narrow the panel with a long project or milestone name containing g, p and y -> the visible letters retain their descenders and the name ends with an ellipsis.

~ activity#comment-action-fade
In task details, the comment action panel fades in on hover or keyboard focus and out on leave, changing only opacity over 150 ms. A comment that fits in six rendered lines keeps its Open comment arrow in this panel. A longer comment shows six lines and a persistent View more link below them in place of the arrow.
Both controls open just that comment. Back or Escape returns to the same position in task details and restores focus to the opener.
Why: A visible link tells readers when there is more to read, while short comments keep their compact controls.
Done: Narrow the panel until a six-line comment wraps to seven lines -> View more appears below line six without hover. Widen it again -> the link disappears and the arrow is available on hover or keyboard focus.
Done: Open a clipped comment with View more and a short one with the arrow -> each shows the full comment. Return with Back or Escape -> focus and scroll position return to the corresponding control.
Done: Hover or focus either preview, then leave -> the action panel fades over 150 ms without sliding. Delete still asks for confirmation and View more stays visible whenever the preview is clipped.

+ activity#full-timeline
View all in the Activity header opens the timeline across the entire task panel. Dates and local times appear to the left of a vertical line, with day dots and source icons on the line. The right side shows history events and complete comments with their attachments. Comments have no preview limit, View more link, opening arrow or transition to a separate comment.
The timeline and task details share the sort order, Only comments filter and collapsed days. Back or Escape returns to the same task, restores its scroll position and focuses View all.
Why: People can read a whole discussion alongside task changes without opening each comment or losing their place.
Done: Open View all at panel widths of 320, 420 and 640 px -> a long comment and its attachment are fully readable in the timeline alongside history. Selecting comment text does not open a separate view.
Done: Collapse one of two days and choose Oldest first in task details, then open View all -> both choices carry over. Expand the day by keyboard, turn on Only comments and reverse the order -> comments appear newest first with history hidden. Return with Escape -> the task retains those choices and focus returns to View all.

+ activity#sticky-markers
In View all, the current date and its dot stay visible until the next day reaches them. The current entry's time and icon stay together below the date until the next entry takes their place.
Why: Readers can identify the day, time and source while scrolling through a comment longer than the panel.
Done: Scroll through a long comment from Today at 16:24 -> Today, its dot, 16:24 and the source icon remain visible. At the next entry that day only the time and icon change. At the next day the date and dot change too.
Done: Reverse the sort order and scroll through the same entries in a narrow panel -> the markers follow the visible entries without covering the text or overlapping each other.

+ markdown-editor#slash-menu-groups
About: Formatting Markdown in Daily's rich text editors.
The slash menu visually separates related groups of commands, including task properties where available, text styles and lists. Separators appear only between visible groups and are never selectable.
Why: Grouping helps people find a command quickly without adding stops to keyboard navigation.
Done: Open the slash menu and move across a separator with the arrow keys -> selection moves directly to the next command and Enter runs it. Filter to a single group -> no separators remain.

+ markdown-editor#block-formatting
In the slash menu, Paragraph turns the current text block into a paragraph and keeps inline styles and links. Clear Formatting turns the whole current block into a plain paragraph, removing inline styles and links while keeping their text. Both commands leave surrounding blocks untouched.
The compact selection toolbar keeps its existing controls. Its Clear Formatting removes inline formatting only from the selection, even when the selection spans the entire text of a heading.
Why: Writers can remove a heading while keeping emphasis, reset a whole block, or clean up just a few words.
Done: Use Paragraph in a heading containing bold, italic and linked text -> the heading becomes a paragraph with the same emphasis and working link.
Done: Use slash-menu Clear Formatting midway through that heading -> text on both sides of the cursor becomes plain paragraph text, including the link label. The adjacent formatted paragraph is unchanged.
Done: Select all the heading text and use the toolbar's Clear Formatting -> the inline styles and link disappear and the heading level remains. The toolbar has no extra block controls.
