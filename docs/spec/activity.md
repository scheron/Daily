# Task Activity

About: Comments and history events shown together in task details.

## visible-time

Comments and history events always show small, aligned local HH:mm before the retained icon, without timestamp hover or focus tooltips


- Open Activity on a task with comments and history, including an entry at 01:05 → every row shows small, muted `HH:mm` before the retained icon, with aligned columns and a leading zero
- Hover or focus a comment or history row → no timestamp tooltip appears; source badge explanations remain available and full timestamps remain accessible
- Inspect Activity in a narrow right panel with a long comment → time and icons remain legible, previews wrap or clip normally, and actions remain reachable
Why: time should be scannable without hovering or obscuring entry content.

## comment-action-fade

In task details, the comment action panel fades in on hover or keyboard focus and out on leave, changing only opacity over 150 ms. A comment that fits in six rendered lines keeps its Open comment arrow in this panel. A longer comment shows six lines and a persistent View more link below them in place of the arrow.
Both controls open just that comment. Back or Escape returns to the same position in task details and restores focus to the opener.
Why: A visible link tells readers when there is more to read, while short comments keep their compact controls.
Done: Narrow the panel until a six-line comment wraps to seven lines -> View more appears below line six without hover. Widen it again -> the link disappears and the arrow is available on hover or keyboard focus.
Done: Open a clipped comment with View more and a short one with the arrow -> each shows the full comment. Return with Back or Escape -> focus and scroll position return to the corresponding control.
Done: Hover or focus either preview, then leave -> the action panel fades over 150 ms without sliding. Delete still asks for confirmation and View more stays visible whenever the preview is clipped.

## collapsible-days

When a task opens, every day in Activity is expanded. Each day's entire header is one button with the date on the left and a minus on the right. Activating it collapses that day's comments and history events and changes the minus to a plus. Activating it again restores the entries and the minus. Other days retain their state.
Why: People can compare days and hide the ones they have finished reading without having to aim at a small icon.
Done: Open a task with activity on two dates. Both days show their entries and a minus. Click the first date to collapse it, then activate the plus at the right to reopen it. Focus the header and toggle it with the keyboard. In each case the other day's entries stay visible.

## full-timeline

View all in the Activity header opens the timeline across the entire task panel. Dates and local times appear to the left of a vertical line, with day dots and source icons on the line. The right side shows history events and complete comments with their attachments. Comments have no preview limit, View more link, opening arrow or transition to a separate comment.
The timeline and task details share the sort order, Only comments filter and collapsed days. Back or Escape returns to the same task, restores its scroll position and focuses View all.
Why: People can read a whole discussion alongside task changes without opening each comment or losing their place.
Done: Open View all at panel widths of 320, 420 and 640 px -> a long comment and its attachment are fully readable in the timeline alongside history. Selecting comment text does not open a separate view.
Done: Collapse one of two days and choose Oldest first in task details, then open View all -> both choices carry over. Expand the day by keyboard, turn on Only comments and reverse the order -> comments appear newest first with history hidden. Return with Escape -> the task retains those choices and focus returns to View all.

## sticky-markers

In View all, the current date and its dot stay visible until the next day reaches them. The current entry's time and icon stay together below the date until the next entry takes their place.
Why: Readers can identify the day, time and source while scrolling through a comment longer than the panel.
Done: Scroll through a long comment from Today at 16:24 -> Today, its dot, 16:24 and the source icon remain visible. At the next entry that day only the time and icon change. At the next day the date and dot change too.
Done: Reverse the sort order and scroll through the same entries in a narrow panel -> the markers follow the visible entries without covering the text or overlapping each other.
