---
title: Design a news feed
description: "Build the feed when someone posts or when someone reads: the costs of each, the account with millions of followers and the hybrid."
order: 4
checked: 2026-12-27
sources:
  - name: "Meta engineering: Serving Facebook Multifeed"
    url: https://engineering.fb.com/2015/03/10/production-engineering/serving-facebook-multifeed-efficiency-performance-gains-through-redesign/
  - name: "Discord engineering: How Discord stores trillions of messages"
    url: https://discord.com/blog/how-discord-stores-trillions-of-messages
related:
  - system-design/capacity-estimates
  - backend/queues-and-delivery
---

## In brief

Each person sees recent posts from the accounts they follow, ranked, in pages. The design turns on one question: do you do the work when a post is written or when the feed is opened?

## How it works

**Fan out on write** copies each new post's id into every follower's list. Reading is one lookup. **Fan out on read** stores the post once and gathers from everyone you follow when you open the feed. Meta described Multifeed, part of News Feed, in 2015 as working at read time: an aggregator asks leaf servers that index recent actions, then ranks what comes back.

The difficulty is uneven followings. Save this as `feed-cost.mjs`:

```js
// Writes into feeds and reads at open time, per day. Above `limit` followers, an account is read at open time.
export function cost(groups, { opens, follows }, limit) {
  let writes = 0;
  let bigFollowed = 0;
  for (const g of groups) {
    if (g.followers <= limit) writes += g.accounts * g.posts * g.followers;
    else {
      writes += g.accounts * g.posts; // stored once
      bigFollowed += g.followedByEachReader;
    }
  }
  const pulled = limit < Math.min(...groups.map((g) => g.followers));
  return { writes, reads: opens * (pulled ? follows : 1 + bigFollowed) };
}
```

Save this as `feed-cost-check.mjs`:

```js
import { cost } from './feed-cost.mjs';

// invented service: 10 million readers who each follow 180 ordinary accounts and 20 big ones
const groups = [
  { accounts: 10_000_000, followers: 180, posts: 1, followedByEachReader: 180 },
  { accounts: 100, followers: 2_000_000, posts: 50, followedByEachReader: 20 },
];
const day = { opens: 100_000_000, follows: 200 };
for (const [name, limit] of [['on write', Infinity], ['on read', 0], ['hybrid', 100_000]]) {
  const { writes, reads } = cost(groups, day, limit);
  console.log(name, 'writes', writes.toLocaleString('en-GB'), 'reads', reads.toLocaleString('en-GB'));
}
```

It prints:

```text
on write writes 11,800,000,000 reads 100,000,000
on read writes 10,005,000 reads 20,000,000,000
hybrid writes 1,800,005,000 reads 2,100,000,000
```

These are writes and lookups, counted crudely. The point is the shape: writing for everyone is dominated by a hundred accounts, reading for everyone multiplies every open by two hundred and the hybrid avoids both extremes.

Store ids in the feed, not copies of posts, so an edit or a deletion happens in one place. Page with a cursor, such as the last post shown, because new posts move page numbers.

## Where it breaks in production

### One post, millions of writes

A big account posts and the queue of feed updates backs up for everyone. Read those accounts at open time.

### Deleted or private posts still show

The feed holds an old id. Check visibility when the post is loaded, every time.

### Feeds for people who never return

Updating inactive accounts wastes work. Build their feed when they come back.

### A hot item

One post is read by everyone at once and one partition takes the load. Cache it and share concurrent reads. Discord describes merging requests for the same data that arrive together.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Fan out on write | Fast reads | Heavy writes, slow for big accounts |
| Fan out on read | Cheap writes, always current | Slow and costly reads |
| Hybrid | Bounds both | Two paths to build and merge |
| Rank at read time | Fresh and personal | Compute on every open |

## Interview questions

### Why not query all followed accounts on each open? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It works for small numbers. With many follows and many opens it repeats the same gathering constantly, so precompute a list of ids and accept that writes cost more.

**Follow-ups**

- What do you store in that list?

**Red flags**

- Copying whole posts into every feed.

</details>

### How do you paginate a feed that keeps changing? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** With a cursor that marks the last item seen, not an offset. With a stable sort order, nothing is then repeated or skipped, and new items appear above, offered as a button. With ranking, keep the ranked list for the session or remember what was shown.

**Follow-ups**

- What happens to the cursor if that post is deleted?

**Red flags**

- Page numbers.

</details>

### Choose the follower limit for the hybrid. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** From measurements: the write delay you can accept, the follower distribution, how often followers open the app and how much each extra read costs at open time. Make it a setting, move accounts across it safely and watch both sides.

**Follow-ups**

- What breaks while an account crosses the limit?

**Red flags**

- A number from another company's talk.

</details>

## Practise

**Exercise.** Add active and inactive readers to `cost`, and fan out on write only to active ones.

**Expected result.** With half the readers inactive, the ordinary accounts' writes in the hybrid row halve and the big accounts' stored posts do not change.
