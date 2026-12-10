# Task Activity

About: Comments and history events shown together in task details.

## visible-time

Comments and history events always show small, aligned local HH:mm before the retained icon, without timestamp hover or focus tooltips


- Open Activity on a task with comments and history, including an entry at 01:05 → every row shows small, muted `HH:mm` before the retained icon, with aligned columns and a leading zero
- Hover or focus a comment or history row → no timestamp tooltip appears; source badge explanations remain available and full timestamps remain accessible
- Inspect Activity in a narrow right panel with a long comment → time and icons remain legible, previews wrap or clip normally, and actions remain reachable
Why: time should be scannable without hovering or obscuring entry content.

## comment-action-fade

Comment actions preserve hover and keyboard access and fade in and out through opacity only over 150 ms


- Hover a comment or focus its controls from the keyboard, then leave → its existing action panel fades in and out over 150 ms without sliding; opening a comment and deletion confirmation still work
Why: actions remain easy to reach while appearing smoothly without distracting movement.

## collapsible-days

When a task opens, every day in Activity is expanded. Each day's entire header is one button with the date on the left and a minus on the right. Activating it collapses that day's comments and history events and changes the minus to a plus. Activating it again restores the entries and the minus. Other days retain their state.
Why: People can compare days and hide the ones they have finished reading without having to aim at a small icon.
Done: Open a task with activity on two dates. Both days show their entries and a minus. Click the first date to collapse it, then activate the plus at the right to reopen it. Focus the header and toggle it with the keyboard. In each case the other day's entries stay visible.
