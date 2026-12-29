// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const chain = (count) => Array.from({ length: count }, (_, i) => ({ id: i + 1, needs: i ? [i] : [] }));
const one = (count) => Array.from({ length: count }, (_, i) => [i + 1]);
// Listed last task first, so that going through the list again and again finds one task each time.
const backwards = (count) => chain(count).reverse();
const task = (id, ...needs) => ({ id, needs });

export default {
  slug: 'dependency-order',
  fn: 'stages',
  title: 'Dependency order: what can run now',
  summary: 'Order tasks that wait for one another, run the free ones together and notice a loop.',

  workBug: {
    story: 'A build tool runs tasks that wait for one another. Before each round it looked through every task for those whose needs were all done. A project of a few dozen tasks built at once. A large workspace spent longer choosing tasks than running some of them.',
    code: [
      'function stages(tasks) {',
      '  const done = [];',
      '  const out = [];',
      '  while (done.length < tasks.length) {',
      '    const ready = tasks',
      '      .filter((task) => !done.includes(task.id) && task.needs.every((need) => done.includes(need)))',
      '      .map((task) => task.id);',
      '    if (!ready.length) return null;',
      '    out.push(ready);',
      '    done.push(...ready);',
      '  }',
      '  return out;',
      '}',
    ].join('\n'),
    why: 'Every round looks at every task again, and searches the list of finished ones for each of them.',
  },

  predict: {
    question: 'This version adds a newly freed task to the list it is walking. Task 2 needs 1 and task 3 needs 2. What does it return?',
    code: [
      'function stages(tasks) {',
      '  const waiting = new Map(tasks.map((task) => [task.id, task.needs.length]));',
      '  const ready = tasks.filter((task) => !task.needs.length).map((task) => task.id);',
      '  const first = [];',
      '  for (const id of ready) {',
      '    first.push(id);',
      '    for (const task of tasks.filter((t) => t.needs.includes(id))) {',
      '      waiting.set(task.id, waiting.get(task.id) - 1);',
      '      if (waiting.get(task.id) === 0) ready.push(task.id);',
      '    }',
      '  }',
      '  return [first];',
      '}',
    ].join('\n'),
    args: [[task(1), task(2, 1), task(3, 2)]],
    options: ['[[1],[2],[3]]', '[[1,2,3]]', '[[1]]'],
    answer: '[[1,2,3]]',
    hint: 'Does a for of loop see items added to the array while it runs?',
    because: 'The loop visits items added as it goes, so all three land in one stage. The order is valid for running them one at a time, and wrong for running a stage together. Keep the next stage in its own list.',
  },

  // Each row: the task finished, how many it frees, and how many are then ready and not done.
  trace: {
    legend: 'Finish task {}. Tasks 1 and 2 need nothing, 3 needs 1 and 2, 4 needs 3, and 5 needs 1.',
    columns: ['Task finished', 'Tasks it frees', 'Ready and not finished'],
    asks: ['Tasks this one frees', 'Tasks ready and not finished afterwards'],
    words: ['the number freed', 'the number ready'],
    done: 'That is the whole trace. Each task was looked at once, when its last need was finished.',
    rows: [[1, 1, 2], [2, 1, 2], [5, 0, 1], [3, 1, 1], [4, 0, 0]],
    run: () => {
      const needs = new Map([[1, []], [2, []], [3, [1, 2]], [4, [3]], [5, [1]]]);
      const waiting = new Map([...needs].map(([id, list]) => [id, list.length]));
      const ready = [1, 2];
      const rows = [];
      while (ready.length) {
        const id = ready.shift();
        let freed = 0;
        for (const [other, list] of needs) {
          if (!list.includes(id)) continue;
          waiting.set(other, waiting.get(other) - 1);
          if (waiting.get(other) === 0) { ready.push(other); freed += 1; }
        }
        rows.push([id, freed, ready.length]);
      }
      return rows;
    },
  },

  example: {
    steps: [
      { goal: 'Count what each task waits for, and note what it unlocks', code: 'function stages(tasks) {\n  const waiting = new Map(tasks.map((task) => [task.id, task.needs.length]));\n  const unlocks = new Map(tasks.map((task) => [task.id, []]));\n  for (const task of tasks) for (const need of task.needs) unlocks.get(need).push(task.id);' },
      { goal: 'Start with the tasks that need nothing', code: '  const stage = new Map();\n  let ready = tasks.filter((task) => !task.needs.length).map((task) => task.id);' },
      { goal: 'Finish a stage, and collect what it frees for the next one', code: '  for (let round = 0; ready.length; round += 1) {\n    const next = [];\n    for (const id of ready) {\n      stage.set(id, round);\n      for (const other of unlocks.get(id)) {\n        waiting.set(other, waiting.get(other) - 1);\n        if (waiting.get(other) === 0) next.push(other);\n      }\n    }\n    ready = next;\n  }' },
      { goal: 'Anything never reached is in a loop. Otherwise list each stage in the order given', code: '  if (stage.size < tasks.length) return null;\n  const out = [];\n  for (const task of tasks) (out[stage.get(task.id)] ??= []).push(task.id);\n  return out;\n}' },
    ],
    cost: 'Each task and each need is handled once.',
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: '        if (waiting.get(other) === 1) next.push(other);', instead: '        if (waiting.get(other) === 0) next.push(other);' },
      { wrong: '  if (stage.size === 0) return null;', instead: '  if (stage.size < tasks.length) return null;' },
    ],
  },

  write: {
    starter: 'function stages(tasks) {\n  // Each task is { id, needs: [ids] }. Return a list of stages: the ids that can run together,\n  // each stage in the order the tasks are listed. Return null if the needs go round in a loop.\n  // A chain can be 50,000 long, so use a loop and not recursion.\n  return [];\n}\n',
    tests: [
      { name: 'two can run together', call: 'stages', args: [[task(1), task(2), task(3, 1, 2), task(4, 3), task(5, 1)]], expected: [[1, 2], [3, 5], [4]] },
      { name: 'a chain', call: 'stages', args: [[task(1), task(2, 1), task(3, 2)]], expected: [[1], [2], [3]] },
      { name: 'a loop after a free task', call: 'stages', args: [[task(1), task(2, 1, 3), task(3, 2)]], expected: null },
      { name: 'listed before what it needs', call: 'stages', args: [[task(1, 3), task(2, 3), task(3)]], expected: [[3], [1, 2]] },
      { name: 'no tasks', call: 'stages', args: [[]], expected: [] },
      { name: 'a chain of 50,000 tasks, in time', call: 'stages', args: [backwards(50_000)], expected: one(50_000) },
    ],
  },

  twist: {
    fn: 'affected',
    prompt: 'Write affected(tasks, changed): the ids of the tasks that must run again when one task changes. They are those that need it, directly or through others, in the order listed, without the changed one. A chain can be 50,000 long, so use a loop and not recursion.',
    starter: 'function affected(tasks, changed) {\n  return [];\n}\n',
    driver: '',
    solution: [
      'function affected(tasks, changed) {',
      '  const unlocks = new Map(tasks.map((task) => [task.id, []]));',
      '  for (const task of tasks) for (const need of task.needs) unlocks.get(need).push(task.id);',
      '  const found = new Set();',
      '  const stack = [changed];',
      '  while (stack.length) {',
      '    for (const other of unlocks.get(stack.pop()) ?? []) {',
      '      if (found.has(other)) continue;',
      '      found.add(other);',
      '      stack.push(other);',
      '    }',
      '  }',
      '  return tasks.filter((task) => found.has(task.id)).map((task) => task.id);',
      '}',
    ].join('\n'),
    tests: [
      { name: 'direct and indirect', call: 'affected', args: [[task(1), task(2, 1), task(3, 2), task(4)], 1], expected: [2, 3] },
      { name: 'reached twice, listed once', call: 'affected', args: [[task(1), task(2, 1), task(3, 1), task(4, 2, 3)], 1], expected: [2, 3, 4] },
      { name: 'nothing needs it', call: 'affected', args: [[task(1), task(2, 1)], 2], expected: [] },
      { name: 'a chain of 50,000 tasks, in time', call: 'affected', args: [backwards(50_000), 1], expected: Array.from({ length: 49_999 }, (_, i) => 50_000 - i) },
    ],
  },

  // A second job for the same pattern, met without rereading the lesson.
  again: {
    fn: 'finishTime',
    prompt: 'Each task has an id, takes (its minutes) and needs (the ids it waits for, all of them in the list). Any number of tasks can run at once, and a task starts the moment everything it needs is done. Return the minutes until all are done, or null if they can never all be done. One chain can be 50,000 tasks long.',
    starter: 'function finishTime(tasks) {\n  \n}\n',
    solution: [
      'function finishTime(tasks) {',
      '  const waiting = new Map(tasks.map((t) => [t.id, t.needs.length])); // id -> needs not yet done',
      '  const after = new Map(tasks.map((t) => [t.id, []])); // id -> the tasks that need it',
      '  const takes = new Map(tasks.map((t) => [t.id, t.takes]));',
      '  const start = new Map();',
      '  for (const task of tasks) for (const need of task.needs) after.get(need).push(task.id);',
      '  const ready = tasks.filter((t) => t.needs.length === 0).map((t) => t.id);',
      '  let done = 0;',
      '  let last = 0;',
      '  while (ready.length) {',
      '    const id = ready.pop();',
      '    const end = (start.get(id) ?? 0) + takes.get(id);',
      '    done += 1;',
      '    last = Math.max(last, end);',
      '    for (const next of after.get(id)) {',
      '      start.set(next, Math.max(start.get(next) ?? 0, end));',
      '      waiting.set(next, waiting.get(next) - 1);',
      '      if (waiting.get(next) === 0) ready.push(next);',
      '    }',
      '  }',
      '  return done === tasks.length ? last : null;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'no tasks', call: 'finishTime', args: [[]], expected: 0 },
      { name: 'two at once', call: 'finishTime', args: [[{ id: 'a', takes: 5, needs: [] }, { id: 'b', takes: 9, needs: [] }]], expected: 9 },
      { name: 'one after the other', call: 'finishTime', args: [[{ id: 'a', takes: 5, needs: [] }, { id: 'b', takes: 3, needs: ['a'] }]], expected: 8 },
      { name: 'the slower branch counts', call: 'finishTime', args: [[{ id: 'a', takes: 2, needs: [] }, { id: 'b', takes: 5, needs: ['a'] }, { id: 'c', takes: 1, needs: ['a'] }, { id: 'd', takes: 4, needs: ['b', 'c'] }]], expected: 11 },
      { name: 'listed before what it needs', call: 'finishTime', args: [[{ id: 'b', takes: 1, needs: ['a'] }, { id: 'a', takes: 2, needs: [] }]], expected: 3 },
      { name: 'a loop', call: 'finishTime', args: [[{ id: 'a', takes: 1, needs: ['b'] }, { id: 'b', takes: 1, needs: ['a'] }]], expected: null },
      { name: 'a chain of 50,000, in time', call: 'finishTime', args: [Array.from({ length: 50_000 }, (_, i) => ({ id: 49_999 - i, takes: 2, needs: i === 49_999 ? [] : [49_998 - i] }))], expected: 100_000 },
    ],
  },

  uses: 'The same walk orders build steps, recalculates spreadsheet cells and runs database migrations.',
};
