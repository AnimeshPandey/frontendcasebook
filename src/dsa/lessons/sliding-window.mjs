// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const second = (n) => n * 1;
const steady = (count) => Array.from({ length: count }, (_, i) => second(i));

export default {
  slug: 'sliding-window',
  fn: 'busiest',
  title: 'Sliding window: the busiest stretch',
  summary: 'Find the most errors in any stretch of time without recounting each stretch from the start.',

  workBug: {
    story: 'An error dashboard has a card: the most errors in any 60 seconds today. It was quick in review with 40 errors. On the day a service failed it received 200,000, and the tab froze.',
    code: [
      'function busiest(times, span) {',
      '  const counts = times.map((start) => times.filter((t) => t >= start && t - start < span).length);',
      '  return Math.max(0, ...counts);',
      '}',
    ].join('\n'),
    why: 'Each error starts a window, and every window reads the whole list again. Twice the errors is four times the work.',
  },

  predict: {
    question: 'This version keeps two indexes. Errors arrive at seconds 0, 5, 10 and 15, and the span is 10. What does it return?',
    code: [
      'function busiest(times, span) {',
      '  let left = 0;',
      '  let best = 0;',
      '  for (let right = 0; right < times.length; right += 1) {',
      '    while (times[right] - times[left] > span) left += 1;',
      '    best = Math.max(best, right - left + 1);',
      '  }',
      '  return best;',
      '}',
    ].join('\n'),
    args: [[0, 5, 10, 15], 10],
    options: ['2', '3', '4'],
    answer: '3',
    hint: 'Follow the loop with the errors at 0, 5 and 10, then check again.',
    because: 'With > the window keeps an error that is exactly 10 seconds old, so 0, 5 and 10 are counted together. A span of 10 seconds should hold two of them. The test must be >=.',
  },

  // Each row: what arrives, then the two values the reader works out.
  trace: {
    legend: 'New error at second {}',
    columns: ['New error at', 'Left index', 'In the window'],
    asks: ['Left index', 'Errors in the window'],
    words: ['the left index', 'the number in the window'],
    done: 'That is the whole trace. The best window held 4 errors.',
    rows: [[1, 0, 1], [2, 0, 2], [3, 0, 3], [8, 3, 1], [9, 3, 2], [10, 3, 3], [11, 3, 4]],
    run: () => {
      const times = [1, 2, 3, 8, 9, 10, 11];
      let left = 0;
      return times.map((time, right) => {
        while (times[right] - times[left] >= 5) left += 1;
        return [time, left, right - left + 1];
      });
    },
  },

  example: {
    steps: [
      { goal: 'Remember where the window starts and the best size so far', code: 'function busiest(times, span) {\n  let left = 0;\n  let best = 0;' },
      { goal: 'Take in one more error on the right', code: '  for (let right = 0; right < times.length; right += 1) {' },
      { goal: 'Drop errors from the left until the window fits the span again', code: '    while (times[right] - times[left] >= span) left += 1;' },
      { goal: 'The window is valid here, so measure it', code: '    best = Math.max(best, right - left + 1);\n  }' },
      { goal: 'Answer', code: '  return best;\n}' },
    ],
    cost: 'Each index only moves forward, so the two of them take at most twice the number of errors in steps.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '    while (times[right] - times[left] > span) left += 1;', instead: '    while (times[right] - times[left] >= span) left += 1;' },
      { wrong: '    best = Math.max(best, right - left);', instead: '    best = Math.max(best, right - left + 1);' },
    ],
  },

  write: {
    starter: 'function busiest(times, span) {\n  // times are seconds in rising order. Return the most that fall inside any stretch shorter than span.\n  return 0;\n}\n',
    tests: [
      { name: 'no errors', call: 'busiest', args: [[], 60], expected: 0 },
      { name: 'one error', call: 'busiest', args: [[5], 60], expected: 1 },
      { name: 'exactly one span apart', call: 'busiest', args: [[0, 5, 10, 15], 10], expected: 2 },
      { name: 'a burst in the middle', call: 'busiest', args: [[1, 2, 3, 8, 9, 10, 11], 5], expected: 4 },
      { name: 'the same second twice', call: 'busiest', args: [[3, 3, 3], 1], expected: 3 },
      { name: '200,000 errors, in time', call: 'busiest', args: [steady(200_000), 100_000], expected: 100_000 },
    ],
  },

  twist: {
    fn: 'createCounter',
    prompt: 'The errors now arrive one at a time, for days. Write createCounter(span). It returns a function that takes the time of a new error and returns how many are in the last span seconds. It must not keep errors it no longer needs.',
    starter: 'function createCounter(span) {\n  return (time) => 0;\n}\n',
    driver: 'const replay = (times, span) => { const add = createCounter(span); return times.map((t) => add(t)); };\n',
    solution: [
      'function createCounter(span) {',
      '  const kept = [];',
      '  let first = 0;',
      '  return (time) => {',
      '    kept.push(time);',
      '    while (time - kept[first] >= span) first += 1;',
      '    // Cut the dropped part off now and then, so memory follows the window and not the history.',
      '    if (first > 1000 && first * 2 > kept.length) {',
      '      kept.splice(0, first);',
      '      first = 0;',
      '    }',
      '    return kept.length - first;',
      '  };',
      '}',
    ].join('\n'),
    tests: [
      { name: 'a burst, then quiet', call: 'replay', args: [[1, 2, 3, 30, 31], 10], expected: [1, 2, 3, 1, 2] },
      { name: 'the edge of the span', call: 'replay', args: [[0, 10, 19, 20], 10], expected: [1, 1, 2, 2] },
      { name: 'many errors', call: 'replay', args: [steady(5000), 2], expected: steady(5000).map((i) => Math.min(i + 1, 2)) },
    ],
  },

  uses: 'The same two indexes limit requests per minute, shrink a long series for a chart and find the longest run of healthy checks.',
};
