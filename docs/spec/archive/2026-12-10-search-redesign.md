# Search tasks by text and filters

## Why

People often remember a task’s project, status or planned day before they remember its wording. Search should work from any of those clues. Showing the complete task beside the filters lets people recognize a match without opening each candidate.

## Done

1. Open desktop search → the expanded dialog has a query field and compact filter rows on the left and a wider Results pane on the right. The dialog fits the available window. At a normal desktop width, the dialog and its filter sidebar are wide enough to show “Planned date” and a selected range such as Dec 16, 2026 – Mar 26, 2027 together on one line. The dialog starts directly with these columns. An empty query with default filters prompts the user to enter text or select a filter.
2. Expand Planned date, Projects, Milestones, Tags or Status → its choices appear inline. Opening another group collapses the first. Collapsed rows summarize their current selections.
3. Open Projects, Milestones and Status in turn → each uses a vertical list. Projects show their own icon or the default project icon. Milestones show their progress indicator, target date when present, task count and completion percentage. Statuses show their usual colored icons. Tags appear as wrapping, colored hashtag chips.
4. Select two projects and two statuses with an empty query → Results shows tasks in either project with either status. Select two milestones or two tags → a match must have one of the selected values from each active group. Enter text to narrow those results. A combination with zero matches shows “No tasks found.”
5. Start search from a board scoped to one project → search covers all projects by default. Select projects A and B → milestone and tag choices cover those projects. Remove B → selections available only in B clear, while choices still available in A stay selected.
6. Clear the query → selected filters still apply. Reset filters → all filter groups return to their defaults and the query stays as entered.
7. Expand Planned date → Any date, Date, Range and Undated are horizontal choices. Any date allows tasks with or without a planned day. Undated admits only tasks without one. Press Date → a calendar popup opens. Pick a day → the popup closes, the button shows the formatted date and only tasks planned for that day match.
8. Press Range → one calendar popup accepts the start and then the end without visible step headings or prompts. Pick the start → the popup stays open for the end. Both date modes use the app calendar’s existing active-day appearance and task dots. Intervening days stay unshaded. Pick an end on or after the start → the popup closes and the button shows the compact formatted range. Results include both endpoints, including a same-day range, and exclude undated tasks.
9. Choose an end before the start → validation appears in the popup, which stays open for a valid end. Until a selection is complete, Results still uses the last applied filter. Press Escape or click outside the popup → the draft is discarded and the previous filter and button label are preserved.
10. Search for text in a long, formatted task → Results shows the entire rendered task text with matching text highlighted, its planned date or “No date,” project, status, milestone when present, and tags. Scrolling reaches the last paragraph. A subtask does not appear as an independent result.
11. Open a dated result → its project is in scope, its day opens and the task is highlighted. Open an undated result → its editor opens. If that would replace an unsaved edit, cancelling the existing confirmation keeps the draft and abandons navigation.
12. Search with desktop filters when other tasks have higher-ranked text matches → the displayed page contains the best eligible matches, and the count covers all eligible matches across pages. A filter-only search likewise counts every match.
13. An agent searches with a project or requests trash via list_tasks → its page and count reflect its own criteria, independent of desktop filters. Project search returns the highest-ranked matches in that project. Trash search ranks matching deleted tasks.

## Spec

+ task-search#dialog
Desktop search places compact filter disclosures beside full task results
  Why: People can refine their search and read long matches in the same view.
  Done: 1, 2, 3, 10
+ task-search#combined-filters
Desktop search accepts text, filters or both, matching any selection within a group and every active group
  Why: People can find work by remembered attributes even when they cannot recall its wording.
  Done: 4, 5, 6
+ task-search#planned-date
Desktop date filters match a task’s planned day, including a single day, an inclusive range or undated tasks
  Why: People can find scheduled and unscheduled work and see exactly which dates apply.
  Done: 7, 8, 9
+ task-search#open-result
Opening a result takes the user to its day or its editor and respects unsaved edits
  Why: A search result should lead directly to the task without losing an edit.
  Done: 11
~ task-search#filter-before-rank
Search applies all requested filters before ranking and paging, and the total counts every match
  Why: A page taken before filtering can omit eligible tasks and give the wrong total.
  Done: 12, 13
