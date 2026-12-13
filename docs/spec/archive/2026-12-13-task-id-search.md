# Find a task by ID in desktop search

## Why

A task's ID can be absent from its own text and appear in another task's notes. People who paste an ID need a way to find the task it identifies while keeping ordinary text search useful for finding mentions. This change is limited to desktop search. MCP list_tasks keeps its existing behavior.

## Spec

+ task-search#id-mode
Desktop search opens in text mode each time. A compact ID toggle sits at the right end of the search field beside the clear button. Its pressed state and the field's placeholder indicate the active mode. Switching modes preserves the query and selected filters and refreshes results immediately.
In ID mode, Daily trims surrounding whitespace and requires an exact, case-sensitive match against the full stored task ID. Legacy IDs without a DT- prefix work as stored. Only the identified task can appear, and it must satisfy the same filters and visibility rules as in text mode. An empty or whitespace-only query prompts for a full ID even when filters are active.
Why: An explicit mode separates a lookup from a search for references and lets people switch between the two without retyping.
Done: Task A's text omits its ID and task B mentions it. Search for that ID in text mode -> B appears. Turn ID on -> only A appears. Turn ID off -> B appears again with the same query and filters.
Done: Turn ID on and paste a full legacy ID with spaces around it -> the matching task appears. Enter a wrong-case variant or a partial ID that matches no other task -> no results.
Done: Enter a matching ID and select a project that excludes the task -> no results. Reset filters -> the task reappears without retyping the ID.
Done: With a project selected in ID mode, clear the field or enter only spaces -> ID stays on, the field prompts for a task ID and no tasks appear. Turn ID off -> the selected project's tasks appear.
Done: Close search with ID on and reopen it -> the ID toggle is off and the field prompts for a text search.
