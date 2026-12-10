# Collapsible days in task Activity

## Why
A long activity history is easier to read when people can hide individual days and keep other days visible for comparison.

## Spec
+ activity#collapsible-days
When a task opens, every day in Activity is expanded. Each day's entire header is one button with the date on the left and a minus on the right. Activating it collapses that day's comments and history events and changes the minus to a plus. Activating it again restores the entries and the minus. Other days retain their state.
Why: People can compare days and hide the ones they have finished reading without having to aim at a small icon.
Done: Open a task with activity on two dates. Both days show their entries and a minus. Click the first date to collapse it, then activate the plus at the right to reopen it. Focus the header and toggle it with the keyboard. In each case the other day's entries stay visible.
