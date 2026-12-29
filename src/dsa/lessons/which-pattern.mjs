// A mixed drill as data. tests/unit/dsa-lessons.mjs checks it and that the page lists the same items.

export default {
  slug: 'which-pattern',
  title: 'Which pattern?',
  choices: ['Sliding window', 'Two pointers', 'Prefix sums', 'Something else'],
  items: [
    {
      text: 'A list of prices in rising order. Find two products that together cost exactly the value of a gift card.',
      answer: 'Two pointers',
      why: 'The list is sorted and you need a pair. A sum that is too small lets you drop the cheaper item, and one that is too large the dearer.',
    },
    {
      text: 'A chart where the reader picks two days and sees the signups between them. Past days never change, and the picking never stops.',
      answer: 'Prefix sums',
      why: 'Many ranges over fixed data. Add up once, then each range is one subtraction.',
    },
    {
      text: 'The longest stretch of a user session with at most two errors in it.',
      answer: 'Sliding window',
      why: 'A stretch in a row, and a rule that only gets harder to keep as the stretch grows. Shrink from the left until it holds again.',
    },
    {
      text: 'A log of request ids in no order. Has any id been used twice?',
      answer: 'Something else',
      why: 'Nothing here is a stretch or a range, and the list is not sorted. Keep a set of the ids seen.',
    },
    {
      text: 'Warehouse stock, in whole units, moves up and down each day. How many stretches of days changed it by exactly zero?',
      answer: 'Prefix sums',
      why: 'The values can be negative, so a window has no direction to move. A stretch adds to zero when the running total is the same at both ends, so count the totals seen in a map.',
    },
    {
      text: 'Two lists of user ids, both sorted: members yesterday and members today. Who left?',
      answer: 'Two pointers',
      why: 'One index in each sorted list. An id that is smaller in yesterday’s list has gone, and so has anything left there after today’s list ends.',
    },
    {
      text: 'A heat map. As the mouse drags out a rectangle, show the total of the cells inside, on every movement. The cells do not change while you drag.',
      answer: 'Prefix sums',
      why: 'The same idea in two directions: keep the total of each rectangle from the corner, and one answer takes four of them.',
    },
    {
      text: 'Video arrives in pieces, each with a duration. Find the fewest pieces in a row that hold at least ten seconds.',
      answer: 'Sliding window',
      why: 'Durations are never negative, so adding a piece never lowers the total. Grow until there is enough, then shrink while there still is.',
    },
    {
      text: 'A million log lines. Show the ten slowest endpoints.',
      answer: 'Something else',
      why: 'You want the largest few, not a stretch or a pair. Group the lines by endpoint in a map, pick a measure such as the 95th percentile, then keep a heap of ten.',
    },
    {
      text: 'A sorted array of timestamps with repeats. Remove the repeats without a second array.',
      answer: 'Two pointers',
      why: 'A slow index marks where to write and a fast one reads ahead. Sorted order puts repeats side by side.',
    },
  ],
};
