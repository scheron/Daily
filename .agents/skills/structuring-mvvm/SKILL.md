---
name: structuring-mvvm
description: Use when designing, extracting, or reviewing a Vue View and its local workflow composable. Applies when moving a workflow out of a component, introducing a ViewModel composable, or splitting a handler that mixes requests or subscriptions with dialogs, notifications, or grid updates.
---

# Structuring Vue MVVM

The Model owns business facts, rules, and operations. The ViewModel prepares the state and actions of one workflow for the View. The View presents that state and handles interaction. In Vue, a local ViewModel is a bounded composable in the component's `composables/`. It is not a class, a second store, or a copy of the component script.

## 1. Trace the workflow

Read the component, the composables and stores it calls, and the tests. Follow an action from its trigger through the request or state transition and back to the rendered result. For an extraction, pin the current behavior first. Trace success, failure, and any existing reset, replacement, or teardown path.

**Done when** each affected trigger has a known result and you can identify which late replies or updates must be discarded. Record any requested behavior change separately from the extraction.

## 2. Split mixed handlers by ownership

Apply the responsibility guide in **writing-composables**. Classify statements by what they decide, not by the function they happen to be in. Split a handler at the point where a workflow result becomes a presentation decision.

- **Model:** owns business rules and operations that do not depend on a screen. Use the existing domain types, API, and stores. Do not create a new layer to satisfy the name.
- **ViewModel:** owns workflow state and prepares the data the screen needs. It decides which data belongs to the current selection, which actions are available, and why an action is blocked. It coordinates domain operations, requests, subscriptions, pending state, and invalidation.
- **View:** binds prepared state and adapts it to concrete controls. It owns UI events, focus, dialogs, messages, and calls to child instances or grid APIs. A UI mechanism may have its own composable. That does not make it a ViewModel.

Judge a change by the state it changes, not by whether the result is visible. Changing a record or its eligibility for an action is workflow or domain logic. Closing a dialog or refreshing a grid row is a View effect. If replacing the grid with a plain list would not change a decision about the data or available actions, keep that decision out of the View.

**Done when** a read of a mixed handler shows which part can run without the View and which part needs the View. Moving both parts to a new file does not count.

## 3. Make the boundary data-shaped

Return only the state, commands, and domain outcomes the View consumes. Use a reactive value for state and an event for an occurrence the View must observe, including repeated invalidation when the stored value is already empty. Expose an event only when state alone cannot distinguish what happened.

A workflow can report that a snapshot was replaced or a command was rejected. It cannot receive `closeDialog`, `showToast`, or `refreshRows` callbacks to perform UI work indirectly. The View subscribes to the outcome and chooses the effect. Keep domain validity separate from the model of a modal and from the shape expected by a renderer. When a command can outlive a dialog, guard the request in the workflow and check the dialog identity in the View before applying the result to it.

For a live grid, a confirmation dialog, or a mixed subscription handler, read the [live list example](references/live-list.md).

**Done when** the workflow can run in a composable harness with fake I/O and no grid, modal, or template stub. The View does not reconstruct the request, the context check, or the merge rule from returned refs.

## 4. Check the split where behavior is observable

Move tests for domain decisions to the ViewModel's public seam. Keep tests for wiring and visible behavior at the View or in the browser. Re-run the existing scenarios that exercise moved effects in order, especially asynchronous updates, selection changes, and teardown. Follow **writing-tests** for test placement.

For a refactor, compare the outgoing operation, the state after loading or failure, and the visible result with the baseline. A passing render test does not cover a late reply, and a passing composable test does not prove a dialog closes or the grid updates.

**Done when** every affected trigger still has the same observable result, unless the task explicitly changed it, and the workflow and UI checks catch failures in their own layer.
