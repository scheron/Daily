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

## id-mode

Desktop search opens in text mode each time. A compact ID toggle sits at the right end of the search field beside the clear button. Its pressed state and the field's placeholder indicate the active mode. Switching modes preserves the query and selected filters and refreshes results immediately.
In ID mode, Daily trims surrounding whitespace and requires an exact, case-sensitive match against the full stored task ID. Legacy IDs without a DT- prefix work as stored. Only the identified task can appear, and it must satisfy the same filters and visibility rules as in text mode. An empty or whitespace-only query prompts for a full ID even when filters are active.
Why: An explicit mode separates a lookup from a search for references and lets people switch between the two without retyping.
Done: Task A's text omits its ID and task B mentions it. Search for that ID in text mode -> B appears. Turn ID on -> only A appears. Turn ID off -> B appears again with the same query and filters.
Done: Turn ID on and paste a full legacy ID with spaces around it -> the matching task appears. Enter a wrong-case variant or a partial ID that matches no other task -> no results.
Done: Enter a matching ID and select a project that excludes the task -> no results. Reset filters -> the task reappears without retyping the ID.
Done: With a project selected in ID mode, clear the field or enter only spaces -> ID stays on, the field prompts for a task ID and no tasks appear. Turn ID off -> the selected project's tasks appear.
Done: Close search with ID on and reopen it -> the ID toggle is off and the field prompts for a text search.
