// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const lines = (...all) => all.join('\n');
// Jobs of size 2 that each run for 50 and start one apart. Too long to write out.
const steady = (count) => Array.from({ length: count }, (_, i) => [i, i + 50, 2]);

export default {
  slug: 'sweep-line',
  fn: 'peakLoad',
  title: 'Sweep line: walk the changes in time order and keep a running total',
  summary: 'Turn each range into two changes, sort them, and add as you go. What happens at the same instant is the rule to get right.',

  workBug: {
    story: 'To size a database pool, a script read a week of jobs. For each moment a job started, it read every job again and added up the connections of those running then. A quiet week took a second. A busy one did not finish overnight.',
    code: lines(
      'function peakLoad(jobs) {',
      '  let peak = 0;',
      '  for (const [time] of jobs) {',
      '    let load = 0;',
      '    for (const [start, end, size] of jobs) if (start <= time && time < end) load += size;',
      '    peak = Math.max(peak, load);',
      '  }',
      '  return peak;',
      '}',
    ),
    why: 'Each start reads every job again, so ten times the jobs is about a hundred times the work.',
  },

  predict: {
    question: 'This version sorts the changes by time only. One job runs from 5 to 9 and another from 1 to 5, listed in that order, each of size 1. A job has let go at its end time. What does it return?',
    code: lines(
      'function peakLoad(jobs) {',
      '  const changes = [];',
      '  for (const [start, end, size] of jobs) changes.push([start, size], [end, -size]);',
      '  changes.sort((a, b) => a[0] - b[0]);',
      '  let load = 0;',
      '  let peak = 0;',
      '  for (const [, change] of changes) {',
      '    load += change;',
      '    peak = Math.max(peak, load);',
      '  }',
      '  return peak;',
      '}',
    ),
    args: [[[5, 9, 1], [1, 5, 1]]],
    options: ['0', '1', '2'],
    answer: '2',
    hint: 'Two changes happen at time 5. Which one was put in the list first, and does the sort move it?',
    because: 'At time 5 the first job starts and the second ends. The sort keeps equal times in the order they were added, so the start is counted before the end and the two seem to overlap. List the jobs the other way round and the same code says 1. Ties need their own rule.',
  },

  trace: {
    legend: 'Step {} on jobs 1 to 4 of size 2, 2 to 6 of size 3, and 4 to 7 of size 1',
    columns: ['Step', 'Time', 'Load after'],
    asks: ['Time of the change', 'Load after'],
    words: ['the time', 'the load'],
    done: 'The highest load was 5, from time 2. At time 4 the job that ends lets go before the next one takes its share.',
    rows: [['1', 1, 2], ['2', 2, 5], ['3', 4, 3], ['4', 4, 4], ['5', 6, 1], ['6', 7, 0]],
    run: () => {
      let load = 0;
      return [[1, 2], [2, 3], [4, -2], [4, 1], [6, -3], [7, -1]].map(([time, change], i) => {
        load += change;
        return [String(i + 1), time, load];
      });
    },
  },

  example: {
    steps: [
      {
        goal: 'Turn each job into two changes: its size on at the start, off at the end',
        code: 'function peakLoad(jobs) {\n  const changes = [];\n  for (const [start, end, size] of jobs) {\n    changes.push([start, size], [end, -size]);\n  }',
      },
      {
        goal: 'Sort by time, and at the same time let go before taking',
        code: '  changes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);',
      },
      {
        goal: 'Walk once, keeping the load and the highest it has been',
        code: '  let load = 0;\n  let peak = 0;\n  for (const [, change] of changes) {\n    load += change;\n    peak = Math.max(peak, load);\n  }\n  return peak;\n}',
      },
    ],
    cost: 'The sort takes most of the time: in proportion to the number of jobs times its logarithm. The walk reads each change once.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '  changes.sort((a, b) => a[0] - b[0]);', instead: '  changes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);' },
      { wrong: '    changes.push([start, size], [end, size]);', instead: '    changes.push([start, size], [end, -size]);' },
    ],
  },

  write: {
    starter: "function peakLoad(jobs) {\n  // Each job is [start, end, size], with end after start and size a whole number above 0.\n  // A job holds its size from start up to, but not at, end. Return the highest total held at once.\n  // A week can have 100,000 jobs.\n  return 0;\n}\n",
    tests: [
      { name: 'one job', call: 'peakLoad', args: [[[1, 5, 3]]], expected: 3 },
      { name: 'two that overlap', call: 'peakLoad', args: [[[1, 5, 2], [3, 8, 4]]], expected: 6 },
      { name: 'one ends as the next starts', call: 'peakLoad', args: [[[5, 9, 1], [1, 5, 1]]], expected: 1 },
      { name: 'no jobs', call: 'peakLoad', args: [[]], expected: 0 },
      { name: 'three around one moment', call: 'peakLoad', args: [[[1, 4, 2], [2, 6, 3], [4, 7, 1]]], expected: 5 },
      { name: '100,000 jobs, in time', call: 'peakLoad', args: [steady(100_000)], expected: 100 },
    ],
  },

  twist: {
    fn: 'timeOver',
    prompt: 'Write timeOver(jobs, limit): for how long in total is the load above limit? limit is 0 or more, and times and sizes are whole numbers.',
    starter: 'function timeOver(jobs, limit) {\n  // Between two changes the load does not move. How long was that stretch?\n  return 0;\n}\n',
    driver: '',
    solution: lines(
      'function timeOver(jobs, limit) {',
      '  const changes = [];',
      '  for (const [start, end, size] of jobs) changes.push([start, size], [end, -size]);',
      '  // Ties do not matter here: the stretch between two changes at one instant has no length.',
      '  changes.sort((a, b) => a[0] - b[0]);',
      '  let load = 0;',
      '  let over = 0;',
      '  let last = 0;',
      '  for (const [time, change] of changes) {',
      '    if (load > limit) over += time - last;',
      '    load += change;',
      '    last = time;',
      '  }',
      '  return over;',
      '}',
    ),
    tests: [
      { name: 'only the overlap is over', call: 'timeOver', args: [[[1, 5, 2], [3, 8, 4]], 5], expected: 2 },
      { name: 'at the limit is not over', call: 'timeOver', args: [[[1, 5, 1]], 1], expected: 0 },
      { name: 'over the whole job', call: 'timeOver', args: [[[0, 10, 3]], 2], expected: 10 },
      { name: 'back to back', call: 'timeOver', args: [[[5, 9, 1], [1, 5, 1]], 0], expected: 8 },
      { name: '100,000 jobs', call: 'timeOver', args: [steady(100_000), 99], expected: 99_951 },
    ],
  },

  uses: 'The same walk answers how many are online, when a team is double booked, what a pool or a quota must hold and where price rules overlap.',
};
