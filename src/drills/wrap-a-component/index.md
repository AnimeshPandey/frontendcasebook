---
title: "Wrap a component with a function"
description: "Write higher order components as plain functions and compose them in a clear order."
level: mid
topic: components
minutes: 20
order: 69
---

## The task

A component here is a function from props to a string. Write `withLoading(Component)`: it returns `'Loading'` when `props.loading` is true, else calls the component with the other props. Write `withDefaults(defaults)(Component)`: it fills in missing props. Write `compose(...wrappers)(Component)` so that the first wrapper is the outermost. Each result has a `displayName` such as `withLoading(Price)`.

{% practice 'drills/wrap-a-component/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A wrapper takes a function and returns a function.

</details>

<details>
<summary>Hint 2</summary>

`compose` applies the list from right to left.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Mention what goes wrong in React: props collisions, static members that are not copied, refs that need forwarding before React 19, and wrappers created during render that remount the tree every time. Hooks replaced most uses, and higher order components remain useful for cross cutting wrappers around many components.

</details>
