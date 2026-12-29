// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

// Request times that arrive low, high, low, high. The k-th slowest so far has a closed form.
const zigzag = (count) => Array.from({ length: count }, (_, i) => (i % 2 ? 1_000_000 + i : i));
const zigzagKth = (count, k) => Array.from({ length: count }, (_, i) => {
  const seen = i + 1;
  const high = Math.floor(seen / 2);
  if (seen < k) return null;
  return high >= k ? 1_000_000 + 2 * (high - k) + 1 : 2 * (Math.ceil(seen / 2) - (k - high));
});

export default {
  slug: 'heaps',
  fn: 'kthSlowest',
  title: 'Heaps: keep the largest few',
  summary: 'Follow the k largest values of a stream without sorting it again each time.',

  workBug: {
    story: 'A live dashboard marks a request as slow when it is at or above the tenth slowest seen so far. Each time a request arrived, it added the time to a list and sorted the whole list. After a busy hour the tab could not keep up with the stream.',
    code: [
      'function kthSlowest(times, k) {',
      '  const all = [];',
      '  return times.map((time) => {',
      '    all.push(time);',
      '    all.sort((a, b) => b - a);',
      '    return all.length < k ? null : all[k - 1];',
      '  });',
      '}',
    ].join('\n'),
    why: 'Every arrival sorts everything seen so far, and the list only grows.',
  },

  predict: {
    question: 'This version keeps only k times and reads the first of them as the smallest. With the times 1, 2, 5, 3 and k of 2, what does it return?',
    code: [
      'function kthSlowest(times, k) {',
      '  const top = [];',
      '  return times.map((time) => {',
      '    if (top.length < k) top.push(time);',
      '    else if (time > top[0]) top[0] = time;',
      '    return top.length < k ? null : top[0];',
      '  });',
      '}',
    ].join('\n'),
    args: [[1, 2, 5, 3], 2],
    options: ['[null,1,2,3]', '[null,1,5,5]', '[null,1,2,5]'],
    answer: '[null,1,5,5]',
    hint: 'After 5 replaces 1, which of the two kept times is the smaller?',
    because: 'The 5 is written where the smallest was, so the first place no longer holds the smallest. The 3 is then turned away. After a replacement the smallest must be brought back to the front, which is what a heap does cheaply.',
  },

  // Each row: the time that arrived, then how many are kept and the smallest of them.
  trace: {
    legend: 'The next time is {} and k is 3',
    columns: ['Next time', 'Times kept', 'Smallest kept'],
    asks: ['Times kept', 'Smallest kept'],
    words: ['the number kept', 'the smallest kept'],
    done: 'That is the whole trace. The three slowest are 40, 70 and 90, and the smallest of them is the third slowest.',
    rows: [[40, 1, 40], [10, 2, 10], [70, 3, 10], [30, 3, 30], [90, 3, 40], [20, 3, 40]],
    run: () => {
      const kept = [];
      return [40, 10, 70, 30, 90, 20].map((time) => {
        kept.push(time);
        kept.sort((a, b) => a - b);
        if (kept.length > 3) kept.shift();
        return [time, kept.length, kept[0]];
      });
    },
  },

  example: {
    steps: [
      { goal: 'A heap in an array: the children of place i are at 2i+1 and 2i+2', code: 'function kthSlowest(times, k) {\n  const heap = [];\n  const swap = (a, b) => ([heap[a], heap[b]] = [heap[b], heap[a]]);' },
      { goal: 'A new value rises while it is smaller than its parent', code: '  const rise = (at) => {\n    while (at > 0 && heap[at] < heap[(at - 1) >> 1]) {\n      swap(at, (at - 1) >> 1);\n      at = (at - 1) >> 1;\n    }\n  };' },
      { goal: 'A value at the top sinks below any smaller child', code: '  const sink = (at) => {\n    let least = at;\n    for (const child of [2 * at + 1, 2 * at + 2]) if (heap[child] < heap[least]) least = child;\n    if (least === at) return;\n    swap(at, least);\n    sink(least);\n  };' },
      { goal: 'Keep k values: fill first, then let only a larger one replace the top', code: '  return times.map((time) => {\n    if (heap.length < k) rise(heap.push(time) - 1);\n    else if (time > heap[0]) {\n      heap[0] = time;\n      sink(0);\n    }\n    return heap.length < k ? null : heap[0];\n  });\n}' },
    ],
    cost: 'Each arrival moves at most one path of the heap, about log k steps, and the memory is k values.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '    while (at > 0 && heap[at] > heap[(at - 1) >> 1]) {', instead: '    while (at > 0 && heap[at] < heap[(at - 1) >> 1]) {' },
      { wrong: '    else if (time < heap[0]) {', instead: '    else if (time > heap[0]) {' },
    ],
  },

  write: {
    starter: 'function kthSlowest(times, k) {\n  // For each time, return the k-th slowest seen so far, or null while there are fewer than k.\n  return [];\n}\n',
    tests: [
      { name: 'the second slowest', call: 'kthSlowest', args: [[1, 2, 5, 3], 2], expected: [null, 1, 2, 3] },
      { name: 'the slowest so far', call: 'kthSlowest', args: [[4, 2, 9, 1], 1], expected: [4, 4, 9, 9] },
      { name: 'equal times count one each', call: 'kthSlowest', args: [[5, 5, 5], 2], expected: [null, 5, 5] },
      { name: 'times in no order', call: 'kthSlowest', args: [[40, 10, 70, 30, 90, 20], 3], expected: [null, null, 10, 30, 40, 40] },
      { name: 'fewer times than k', call: 'kthSlowest', args: [[7], 3], expected: [null] },
      { name: 'a new smallest climbs to the top', call: 'kthSlowest', args: [[5, 6, 7, 1], 4], expected: [null, null, null, 1] },
      { name: '200,000 times and k of 50,000, in time', call: 'kthSlowest', args: [zigzag(200_000), 50_000], expected: zigzagKth(200_000, 50_000) },
    ],
  },

  twist: {
    fn: 'firstJobs',
    prompt: 'Write firstJobs(queues). Each queue is a list of job start times already in order. Return all the start times in one list, in order.',
    starter: 'function firstJobs(queues) {\n  return [];\n}\n',
    driver: '',
    solution: [
      'function firstJobs(queues) {',
      '  let lists = queues.filter((q) => q.length);',
      '  while (lists.length > 1) {',
      '    const next = [];',
      '    for (let i = 0; i < lists.length; i += 2) {',
      '      const a = lists[i];',
      '      const b = lists[i + 1] ?? [];',
      '      const out = [];',
      '      let x = 0;',
      '      let y = 0;',
      '      while (x < a.length || y < b.length) out.push(y >= b.length || a[x] <= b[y] ? a[x++] : b[y++]);',
      '      next.push(out);',
      '    }',
      '    lists = next;',
      '  }',
      '  return lists[0] ?? [];',
      '}',
    ].join('\n'),
    tests: [
      { name: 'three queues', call: 'firstJobs', args: [[[1, 4], [2, 3], [0, 9]]], expected: [0, 1, 2, 3, 4, 9] },
      { name: 'empty queues', call: 'firstJobs', args: [[[], [2], []]], expected: [2] },
      { name: 'no queues', call: 'firstJobs', args: [[]], expected: [] },
      { name: '10,000 queues of 20, in time', call: 'firstJobs', args: [Array.from({ length: 10_000 }, (_, q) => Array.from({ length: 20 }, (_, i) => i * 10_000 + q))], expected: Array.from({ length: 200_000 }, (_, i) => i) },
    ],
  },

  // A second job for the same pattern, met without rereading the lesson.
  again: {
    fn: 'assign',
    prompt: 'There are count servers, numbered from 0, all free at time 0. Each job is [arrives, takes], and jobs are listed in the order they arrive. A job goes to the server with the earliest free time, the lowest number on a tie, and starts once it has arrived and that server is free. Return the server number for each job. There can be 200,000 jobs and 100,000 servers.',
    starter: 'function assign(count, jobs) {\n  \n}\n',
    solution: [
      'function assign(count, jobs) {',
      '  // A binary heap of [free time, server], the smallest first. In number order it is already a heap.',
      '  const heap = Array.from({ length: count }, (_, i) => [0, i]);',
      '  const before = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);',
      '  const sink = () => {',
      '    let i = 0;',
      '    for (;;) {',
      '      let least = i;',
      '      for (const child of [2 * i + 1, 2 * i + 2]) {',
      '        if (child < heap.length && before(heap[child], heap[least])) least = child;',
      '      }',
      '      if (least === i) return;',
      '      [heap[i], heap[least]] = [heap[least], heap[i]];',
      '      i = least;',
      '    }',
      '  };',
      '  return jobs.map(([arrives, takes]) => {',
      '    const [free, server] = heap[0];',
      '    heap[0] = [Math.max(free, arrives) + takes, server];',
      '    sink();',
      '    return server;',
      '  });',
      '}',
    ].join('\n'),
    tests: [
      { name: 'no jobs', call: 'assign', args: [1, []], expected: [] },
      { name: 'one server takes them all', call: 'assign', args: [1, [[0, 5], [1, 5]]], expected: [0, 0] },
      { name: 'the one free sooner', call: 'assign', args: [2, [[0, 10], [1, 2], [4, 1]]], expected: [0, 1, 1] },
      { name: 'ties go to the lowest number', call: 'assign', args: [3, [[0, 4], [0, 4], [0, 4], [0, 4]]], expected: [0, 1, 2, 0] },
      { name: 'the earliest free time wins', call: 'assign', args: [2, [[0, 1], [0, 3], [10, 1]]], expected: [0, 1, 0] },
      { name: '200,000 jobs, in time', call: 'assign', args: [100_000, Array.from({ length: 200_000 }, (_, i) => [i, 1_000_000])], expected: Array.from({ length: 200_000 }, (_, i) => i % 100_000) },
    ],
  },

  uses: 'The same heap picks the next timer to run, merges sorted logs and finds the closest matches in a search.',
};
