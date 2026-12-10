# Task search

About: Text search over tasks, with filters, ranking and pages.

## filter-before-rank

Search applies all requested filters before ranking and paging, and the total counts every match
Why: A page taken before filtering can omit eligible tasks and give the wrong total.
Done: 12, 13

## dialog

Desktop search places compact filter disclosures beside full task results
Why: People can refine their search and read long matches in the same view.
Done: 1, 2, 3, 10

## combined-filters

Desktop search accepts text, filters or both, matching any selection within a group and every active group
Why: People can find work by remembered attributes even when they cannot recall its wording.
Done: 4, 5, 6

## planned-date

Desktop date filters match a task’s planned day, including a single day, an inclusive range or undated tasks
Why: People can find scheduled and unscheduled work and see exactly which dates apply.
Done: 7, 8, 9

## open-result

Opening a result takes the user to its day or its editor and respects unsaved edits
Why: A search result should lead directly to the task without losing an edit.
Done: 11
