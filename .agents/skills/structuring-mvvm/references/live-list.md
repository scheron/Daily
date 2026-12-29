# A live list with a confirmation dialog

A user can remove an item from the active list. The subscription sends a full snapshot followed by incremental updates. The grid clears its rows only when it receives an empty array.

| Trigger                   | ViewModel                                                                                                        | View                                                      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| A subscription starts     | Keep the snapshot absent until the first full list arrives. Ignore incremental updates until then.               | Bind `items ?? []` to clear the grid while waiting.       |
| An update arrives         | Check the subscription identity, merge the accepted update and report the affected items.                        | Refresh the affected rows if the grid needs it.           |
| The selection changes     | Invalidate the old subscription, clear the snapshot and report the reset even if the snapshot is already absent. | Dismiss the confirmation and clear its selection.         |
| The user confirms removal | Check eligibility, build the request for the current list, track pending state and return the outcome.           | Show progress and close the submitting dialog on success. |

A request can finish after the user opens another dialog for the same item. The ViewModel guards its state against stale replies. The View checks the identity of the dialog before closing it. Here each opening creates a fresh dialog object.

```ts
async function confirmRemoval() {
  const submitted = dialog.value
  if (!submitted) return

  const result = await list.remove(submitted.itemId)
  if (result === "removed" && dialog.value === submitted) {
    dialog.value = null
  }
}
```

Test the workflow with fake I/O. Send an update before the first snapshot, then switch lists and deliver a late reply from the first list. Neither update should change the active list. In the mounted View or browser, check row clearing and refresh. Reopen the confirmation before the first request succeeds and verify the new dialog stays open.
