---
title: "Design a kanban board: move a card without dragging it"
description: "Columns, cards and moving them. How to store order, why drag cannot be the only way, and what happens when two people move the same card."
order: 80
checked: 2026-12-30
sources:
  - name: "WCAG 2.2: dragging movements"
    url: https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
  - name: "WCAG 2.2: status messages"
    url: https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
  - name: "MDN: the touch-action property"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action
cases: [the-list-you-could-only-drag, the-file-that-would-not-drop, optimistic-ui-rollback, layout-animation-flip]
book: []
related: [frontend/focus-and-keyboard, frontend/design-a-data-table]
---

## In brief

Moving a card means choosing a place, saving it and telling the others. Dragging is one way to choose a place. Build moving as a function first, give it a button and a menu, and add dragging on top.

## How it works

### The data

A card has a column and a position among its neighbours. If the position is its index, moving one card renumbers many. Give each card a sort key instead, and put a moved card between the keys of its two neighbours. Numbers run out of room after enough moves into one gap, as the exercise below shows, so use string keys that can always grow, or let the server renumber a column. Compare string keys by character code, in the browser and in the database, not with `localeCompare`.

### Moving without dragging

WCAG 2.2 asks that anything done by dragging can also be done with a single pointer without dragging, unless dragging is essential. A keyboard shortcut alone does not meet that, because it is not a pointer. A "Move" button on each card that opens a menu of columns and places meets it and works from the keyboard too.

```js
// one function, three callers: the menu, the keyboard and the drop handler
function moveCard(cardId, toColumn, beforeId) {}
```

### Saying what happened

After a move, say it in a status message: "Invoice moved to Done, 2 of 5". A status message is announced without moving focus. Keep focus on the moved card, or on its Move button, so the next action starts where the last one ended.

### Dragging

With pointer events, set `touch-action` on the drag handle so that the browser does not scroll the page with the same finger. Keep the rest of the card free for scrolling. With the HTML drag and drop events, a place accepts a drop only if it cancels `dragover`. Show where the card will land before it lands, and let Escape cancel.

### Saving

Move the card at once and save in the background. Send what the person meant, "put this card before that one", with the version of the board you saw. If the save fails, put the card back and say why. If someone else moved it first, the server decides, and the client shows the result.

## Where it breaks in production

- The only way to move a card is to drag it.
- Two cards get the same key after many moves and their order flips on reload.
- A failed save rolls back over a later move by the same person.
- A live update shifts the cards while one is being dragged, and it lands somewhere else.
- On a phone, a swipe to scroll picks up a card.
- Columns off screen cannot be reached because the board does not scroll during a drag.

## Trade-offs

- Index positions are easy to read and expensive to change. Sort keys change one row and need care.
- Updating before the save feels quick and needs a rollback. Waiting is honest and slow.
- A drag library handles many devices and adds weight and its own markup rules. A move menu is small and you need it anyway.

## Interview questions

### How can someone who cannot drag move a card? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Give each card a visible control that opens a list of places it can go, usable by click, tap and keyboard. Announce the result. Dragging stays as a quicker way for those who can use it.

**Follow-ups**

- Where does focus go after the move?
- Why is a keyboard shortcut not enough on its own?

**Red flags**

- Says screen reader users do not use boards.
- Adds only arrow key handling with no visible control.

</details>

### How do you store the order of cards? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** A sort key per card within its column. A move writes one card with a key between its neighbours. Keys must be able to keep growing, or the server renumbers when a gap closes. Break ties by id so the order is stable, and have the server give one of them a new key, since nothing fits between two equal keys.

**Follow-ups**

- What happens with whole numbers and many moves?
- What if two clients pick the same key?

**Red flags**

- Saves the whole column after every move.
- Uses the array index as the card's identity.

</details>

### Two people move cards at the same time. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Send the intent and a version, not the new list. The server applies moves in one order, rejects or adjusts a stale one and broadcasts the result. Clients apply their own move at once and reconcile when the server's order arrives, without pulling a card out from under a finger. Say what is lost when the two moves conflict, and show it.

**Follow-ups**

- What if the other person deleted the card?
- How do you keep undo correct?

**Red flags**

- Last write of the whole board wins.
- Locks the board for everyone during a drag.

</details>

## Practise

**Exercise.** A card's place is a number halfway between its neighbours. Cards keep being dropped just after the first card, at position 1, with the next at position 2. Predict how many drops work. Save as `kanban.mjs` and run `node kanban.mjs`.

```js
let above = 1;
let below = 2;
let moves = 0;
for (;;) {
  const middle = (above + below) / 2;
  if (middle === above || middle === below) break;
  below = middle;
  moves += 1;
}
console.log(moves, 'moves worked. The next card cannot go between', above, 'and', below);
```

**Expected result.** `52 moves worked. The next card cannot go between 1 and 1.0000000000000002`. Only drops into the same gap count, but nothing stops them happening. Renumber the column when two neighbours get close, or use keys that are strings.
