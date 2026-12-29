// Problems that do not name their pattern. Each borrows the tests of the lesson that teaches it,
// so tests/unit/dsa-lessons.mjs already proves that a working answer exists and is fast enough.
import pairs from './two-pointers.mjs';
import bursts from './sliding-window.mjs';
import names from './maps-and-sets.mjs';
import brackets from './stacks.mjs';
import meetings from './merge-intervals.mjs';
import waits from './monotonic-stack.mjs';
import slowest from './heaps.mjs';
import rows from './binary-search.mjs';
import sums from './prefix-sums.mjs';
import groups from './union-find.mjs';
import stages from './dependency-order.mjs';
import floors from './grid-search.mjs';

const ask = (lesson, pattern, params, prompt) => ({
  id: lesson.slug,
  of: lesson.slug,
  pattern,
  fn: lesson.fn,
  prompt,
  starter: `function ${lesson.fn}(${params}) {\n  \n}\n`,
  tests: lesson.write.tests,
});

// The second problem a lesson keeps for review day.
const askAgain = (lesson, pattern) => ({ id: `${lesson.slug}-2`, of: lesson.slug, pattern, fn: lesson.again.fn, prompt: lesson.again.prompt, starter: lesson.again.starter, tests: lesson.again.tests });

// The order mixes the patterns, so the number of a problem says nothing about it.
export default {
  slug: 'interview',
  title: 'Interview practice',
  interview: [
    ask(brackets, 'A stack', 'text', 'text holds brackets ( ) [ ] { } among other characters. Return the position of the first closing bracket that does not match the last open one. If every closing bracket matches but some are never closed, return the position of the earliest of those. If all is well, return -1. Brackets can be 100,000 deep.'),
    ask(slowest, 'A heap of the k largest', 'times, k', 'Response times arrive one at a time. After each one, return the k-th largest time seen so far, counting equal times separately, or null while fewer than k have arrived. There can be 200,000 times, with k as large as 50,000.'),
    ask(meetings, 'Sort by start, then merge intervals', 'meetings', 'Each meeting is [start, end]. Return the times when someone is busy, as [start, end] pairs in rising order, none of them overlapping or touching. There can be 100,000 meetings.'),
    ask(pairs, 'Two pointers from both ends', 'amounts, target', 'amounts is a list of payments in rising order. Return the places of two different payments that add up to target, as [i, j] with i < j, or null if no two do. If several pairs fit, return the one that starts earliest. There can be 200,000 payments.'),
    ask(groups, 'Union find', 'count, links', 'Items are numbered 0 to count - 1 and start in groups of their own. Each link [a, b] joins the group of a and the group of b. Return the number of groups there are after each link. There can be 100,000 items, all joined in one long chain.'),
    ask(names, 'Index with a map first', 'orders, customers', 'For each order, return the name of its customer, in the order of the orders, or null when no customer has that id. An order holds customerId and a customer holds id and name. Ids match only when both the type and the value are equal. There can be 100,000 orders and as many customers.'),
    ask(floors, 'Breadth first search on a grid', 'grid', 'grid is a list of strings in which . is open floor and # is a wall. Moving up, down, left or right, return the fewest steps from the top left square to the bottom right one, or -1 if there is no way. The floor can be 40 by 40.'),
    ask(sums, 'Running totals', 'counts, ranges', 'counts holds one number for each day. Each range is [first, last], positions in counts counted from 0, with both ends included. Return the sum for each range. There can be 200,000 days and as many ranges.'),
    ask(waits, 'A monotonic stack', 'times', 'For each response time, return how many places further on the first strictly larger one is, or 0 if there is none. There can be 200,000 times.'),
    ask(rows, 'Binary search', 'tops, positions', 'A long list has rows of different heights. tops[i] is the pixel where row i starts, rising from 0. For each scroll position, return the index of the row it falls in. The first pixel of a row belongs to it, and a position past the last top is in the last row. There can be 200,000 rows and as many positions.'),
    ask(stages, 'Topological order, in stages', 'tasks', 'Each task has an id and needs, the ids it waits for. Return the stages: lists of task ids that can run once the earlier stages are done, each in the order the tasks are listed. Return null if the tasks can never all be done. One chain can be 50,000 tasks long.'),
    ask(bursts, 'A sliding window', 'times, span', 'times are the seconds at which errors happened, in rising order. Return the largest number of errors in any stretch of span seconds. Two errors exactly span seconds apart are not in the same stretch. There can be 200,000 errors.'),
    askAgain(rows, 'Binary search on the answer'),
    askAgain(pairs, 'Two pointers from both ends'),
    askAgain(floors, 'A search over a grid'),
    askAgain(slowest, 'A heap of what is free next'),
    askAgain(bursts, 'A sliding window'),
    askAgain(sums, 'Running totals in two directions'),
    askAgain(names, 'Remember what you saw in a map'),
    askAgain(stages, 'Topological order, keeping the longest path'),
    askAgain(brackets, 'A stack'),
    askAgain(groups, 'Union find'),
    askAgain(waits, 'A monotonic stack'),
    askAgain(meetings, 'Sort by start, then walk the gaps'),
  ],
};
