# Task Activity

About: Comments and history events shown together in task details.

## visible-time

Comments and history events always show small, aligned local HH:mm before the retained icon, without timestamp hover or focus tooltips


- Open Activity on a task with comments and history, including an entry at 01:05 → every row shows small, muted `HH:mm` before the retained icon, with aligned columns and a leading zero
- Hover or focus a comment or history row → no timestamp tooltip appears; source badge explanations remain available and full timestamps remain accessible
- Inspect Activity in a narrow right panel with a long comment → time and icons remain legible, the full text wraps, and actions remain reachable
- Verify the source labels for manual comments, Daily Assistant and MCP. A named MCP client shows its provider name and a blank name falls back to MCP.
Why: time should be scannable without hovering or obscuring entry content.

## comment-action-fade

Hovering a comment or navigating to its actions with the keyboard reveals Edit and Delete inside the top-right corner of that comment. The controls fade in and out over 150 ms without shifting the text. Delete asks for confirmation.
Edit opens the selected comment in the full task panel. Back or Escape restores the task's scroll position and returns focus to Edit.
Why: Readers can select text and follow links without opening the editor.
Done: Move between a short comment, a long comment and a history event. Only the hovered comment shows actions. They stay within its bounds as the task scrolls. Tab to Edit and open it. Return with Escape, then repeat with Back. Cancel a deletion and verify the comment remains.

## full-timeline

Activity always shows the full timeline in the task's scroll area. Each day has a plain date heading above its entries. All days stay expanded. Only the local time sits to the left of the line. Day dots and source icons sit on the line. Dates, history events and complete comments with attachments align on the right.
Why: People can read the whole discussion alongside task changes without switching views.
Done: At panel widths of 320, 420 and 640 px, scroll from the task description through a long comment to its attachment and the next history event. Selecting text leaves the task open.
Done: Choose Oldest first and enable Only comments. Edit a comment and return. The comments are still ordered oldest first with history hidden.

## sticky-markers

In Activity, the current date and its dot stay visible until the next day reaches them. The current entry's time and icon stay together below the date until the next entry takes their place.
Why: Readers can identify the day, time and source while scrolling through a comment longer than the panel.
Done: Scroll through a long comment from Today at 16:24 -> Today, its dot, 16:24 and the source icon remain visible. At the next entry that day only the time and icon change. At the next day the date and dot change too.
Done: Reverse the sort order and scroll through the same entries in a narrow panel -> the markers follow the visible entries without covering the text or overlapping each other.
