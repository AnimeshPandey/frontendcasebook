---
title: Longest-path layering for any graph in React Flow
description: A 43-line layout function put pipeline graphs in readable columns, matched dagre on 8 of 10 fixtures, and weighs about 1 KB.
date: 2026-12-26T23:50:00+05:30
tags: [react, performance, architecture]
cases: [local-storage-quota]
---

{% casey "tldr" %}React Flow draws a graph wherever you tell it to, so the layout is your job. Fixed columns by node type break as soon as one step depends on another step. Giving each node a column one past its latest source, then sorting each column by its neighbours, takes 43 lines, matched dagre on 8 of 10 test graphs and is about 1 KB minified against dagre's 50 KB. Its weak spot is long edges that pass behind cards. Save a person's own arrangement under the graph's structure, not its name, or a new node lands on top of an old one.{% endcasey %}

React Flow gives you pan, zoom, dragging and edges, and leaves positions to you. Every node needs an `x` and a `y` before it can be drawn. Layout libraries such as dagre and ELK do this, and they work. But a lot of graphs in frontend apps are pipeline-shaped: work flows one way, from inputs through steps to outputs. For those, a much smaller function does most of the job.

I built a small React Flow page with ten made-up build pipelines and laid each one out three ways: fixed columns by node type, a 43-line longest-path layering, and dagre. Then I measured each layout and drove the page in a browser.

## Fixed columns break on the first chain

The obvious first layout puts inputs in the first column, jobs in the second and outputs in the third. It's simple and it works until one job depends on another job. Then both sit in the middle column, one above the other, and the edge between them runs up or down through the column instead of left to right.

On my monorepo pipeline (15 nodes, 19 edges), fixed columns stacked 13 jobs in one column. 14 edges didn't go right, 5 passed behind a card, and 19 pairs of edges crossed. Across all ten graphs, 50 edges didn't go right.

![The same monorepo pipeline laid out twice. With three fixed columns, thirteen jobs stack in the middle column with edges zigzagging through them. With longest-path layering, the jobs spread over six columns from left to right.](images/monorepo-layouts.png)

## Rank from the edges

The fix is to let the edges decide the columns. A node with no sources goes in column 0. Every other node goes one column past its latest source, so every edge points right. That's longest-path layering:

```js
const rank = new Map();
const onPath = new Set();
const rankOf = (id) => {
  if (rank.has(id)) return rank.get(id);
  onPath.add(id);
  const r = Math.max(-1, ...preds.get(id).filter((p) => !onPath.has(p)).map(rankOf)) + 1;
  onPath.delete(id);
  rank.set(id, r);
  return r;
};
ids.forEach(rankOf);
const last = Math.max(...rank.values());
for (const id of ids) if (!succs.get(id).length && preds.get(id).length) rank.set(id, last);
```

The `onPath` set handles loops. A retry step that points back at the test it retries would otherwise make the walk go round forever; ignoring a source that's already on the current path drops exactly the edge that closes the loop. The last line moves every end point (a node with sources and no targets) to the final column, so deploys and releases line up on the right instead of stopping wherever their chain ends.

## Sort inside each column

Columns alone leave the order inside a column to chance, and that's where crossings come from. Four quick sweeps fix most of it: sort each column by the average row of the nodes it's connected to, using sources on the way right and targets on the way back.

```js
for (let sweep = 0; sweep < 4; sweep++) {
  const order = sweep % 2 ? [...columns].reverse() : columns;
  const neighbours = sweep % 2 ? succs : preds;
  for (const col of order) {
    col.sort((a, b) => mean(neighbours.get(a), row.get(a)) - mean(neighbours.get(b), row.get(b)));
    col.forEach((id, i) => row.set(id, i));
  }
}
```

After that, each node gets `x = column × (card width + gap)` and `y = row × (card height + gap)`, with each column centred against the tallest one. The whole function, from edges to positions, is 43 lines with no dependencies. It's in [the sample](/writing/graph-layout/sample.zip) as `layout.js`.

## Ten graphs against dagre

I measured each layout on ten pipelines, from a five-node diamond to a 34-node graph with thirty inputs. Each edge was a straight line from the right side of its source card to the left side of its target, which is roughly what React Flow draws.

| Layout | Edges not going right | Edges behind a card | Edge crossings |
|---|---|---|---|
| Three fixed columns | 50 | 21 | 20 |
| Longest path, 43 lines | 1 | 9 | 0 |
| dagre | 1 | 3 | 2 |

The one edge that doesn't go right in both is the retry loop, which has to point backwards somewhere. On 8 of the 10 graphs, longest path and dagre gave exactly the same numbers.

The difference is cost. Laying out all ten graphs took 0.07 ms with the small function and about 6.2 ms with dagre, about 90 times longer. Bundled and minified, the function is 1,043 bytes (562 gzipped). The dagre layout is 50,676 bytes (17,531 gzipped). Neither time matters for one graph on one screen; the bundle size does, on every page that shows a graph.

{% casey "gotcha" %}dagre computes routing points for every edge, but React Flow draws its own edges and ignores them unless you write a custom edge component. In a plain React Flow setup you pay for routing you never see.{% endcasey %}

## The hard cases

**Long edges.** This is where dagre earns its size. An edge that skips columns, like a test that feeds a build two steps later, is a straight line through whatever sits in between. On my monorepo graph, the edge from `docs test` to `docs build` passes behind `ui build`, so it reads as if `docs test` fed `ui build`. Longest path had 9 edges behind a card across the ten graphs, dagre had 3. dagre adds invisible placeholder nodes in the skipped columns while it orders them, which keeps those lanes clear. If your graphs have many long edges, use dagre or ELK.

**Loops.** The `onPath` check keeps the layout from hanging, and the edge that closes the loop is drawn pointing left, which is what a loop looks like.

**Tall columns.** Thirty inputs make a column 2,136 px tall in every layout. React Flow's `fitView` can only zoom out as far as `minZoom`, which defaults to 0.5. At that zoom, 6 of 34 cards were off the canvas at 1440 × 900 and 31 of 34 at 375 × 812, and `fitView` silently stopped short. With `minZoom={0.1}`, every card fit: zoom 0.36 on the desktop and 0.3 on the phone. At 0.3, React Flow's 12 px labels are under 4 px tall, so a graph that tall needs a different answer (grouping the inputs, or a list), but at least every card is on the canvas.

**Width.** Every edge pointing right means long chains get wide: 2,080 px for a nine-step chain. Fixed columns kept every graph 640 px wide or less, but only by stacking steps that depend on each other.

## Save the arrangement under the structure

Once people can drag cards, they expect the arrangement to stay. Saving positions in `localStorage` is easy. The key needs more thought.

Keyed by the graph's name, the saved positions survived a reload. Then I added a `format` step between `install` and `lint`. The saved positions had nothing for `format`, so it landed at 0,0, on top of `repo`, and its edges cut back across the graph.

Keyed by the graph's structure, the same change made the saved entry stop matching, and the page laid the graph out again with `format` between `install` and `lint`:

```js
export function structureKey(graphName, nodes, edges) {
  const text = JSON.stringify([nodes.map((n) => n.id).sort(), edges.map((e) => `${e.source}>${e.target}`).sort()]);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return `layout:${graphName}:${hash.toString(36)}`;
}
```

Sorting first means the same graph gets the same key whatever order the API returns it in. Three more rules keep the saved data from growing or breaking things: entries expire after 30 days, at most 20 layouts are kept with the oldest dropped first, and an entry with a missing node, a position that isn't a number, or unreadable JSON is removed instead of used. An "Auto layout" button runs the layout again for anyone who wants a clean start.

![The web app pipeline after adding a format step. Saved by graph name, the new format card sits on top of the repo card. Saved by graph structure, the graph is laid out again with format between install and lint.](images/saved-after-new-step.png)

{% casey "tip" %}Write the saved-layout rules as plain functions that take `storage` as an argument. Then a Node test can run expiry, the size cap and bad entries against a `Map` in milliseconds, without a browser.{% endcasey %}

## The results

| | Three columns | Longest path | dagre |
|---|---|---|---|
| Edges not going right (10 graphs) | 50 | 1 | 1 |
| Edges behind a card | 21 | 9 | 3 |
| Edge crossings | 20 | 0 | 2 |
| Time for all 10 graphs | | 0.07 ms | about 6.2 ms |
| Minified size | | 1,043 bytes | 50,676 bytes |

| Saved arrangement after adding a step | Keyed by name | Keyed by structure |
|---|---|---|
| Overlapping cards | 1 | 0 |
| New step between its neighbours | No | Yes |

## How to test it

Download the [whole sample](/writing/graph-layout/sample.zip), then run `npm install`, `npx playwright install chromium` and `npm run check`. It takes about 15 seconds, builds the page, measures every graph with all three layouts and prints the results as JSON. `npm run serve` opens the page on port 4179, where you can switch graphs and layouts and drag cards. `node --test saved.test.mjs` runs the saved-layout rules on their own.
