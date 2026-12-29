// An exercise on the guide of the same name. tests/unit/exercises.mjs runs the solution and checks the page.

export default {
  "slug": "trimming-conversation-history",
  "fn": "trimToBudget",
  "write": {
    "starter": "function trimToBudget(messages, budget) {\n  // Return the ids of the messages to send.\n  return messages.map((message) => message.id);\n}\n",
    "tests": [
      {
        "name": "everything fits",
        "call": "trimToBudget",
        "args": [
          [
            {
              "id": "s",
              "role": "system",
              "tokens": 10
            },
            {
              "id": "u1",
              "role": "user",
              "tokens": 20
            },
            {
              "id": "a1",
              "role": "assistant",
              "tokens": 30
            },
            {
              "id": "u2",
              "role": "user",
              "tokens": 10
            },
            {
              "id": "a2",
              "role": "assistant",
              "tokens": 10
            },
            {
              "id": "t2",
              "role": "tool",
              "tokens": 40
            },
            {
              "id": "b2",
              "role": "assistant",
              "tokens": 10
            },
            {
              "id": "u3",
              "role": "user",
              "tokens": 10
            }
          ],
          200
        ],
        "expected": [
          "s",
          "u1",
          "a1",
          "u2",
          "a2",
          "t2",
          "b2",
          "u3"
        ]
      },
      {
        "name": "the oldest turn goes",
        "call": "trimToBudget",
        "args": [
          [
            {
              "id": "s",
              "role": "system",
              "tokens": 10
            },
            {
              "id": "u1",
              "role": "user",
              "tokens": 20
            },
            {
              "id": "a1",
              "role": "assistant",
              "tokens": 30
            },
            {
              "id": "u2",
              "role": "user",
              "tokens": 10
            },
            {
              "id": "a2",
              "role": "assistant",
              "tokens": 10
            },
            {
              "id": "t2",
              "role": "tool",
              "tokens": 40
            },
            {
              "id": "b2",
              "role": "assistant",
              "tokens": 10
            },
            {
              "id": "u3",
              "role": "user",
              "tokens": 10
            }
          ],
          100
        ],
        "expected": [
          "s",
          "u2",
          "a2",
          "t2",
          "b2",
          "u3"
        ]
      },
      {
        "name": "a call and its result go together",
        "call": "trimToBudget",
        "args": [
          [
            {
              "id": "s",
              "role": "system",
              "tokens": 10
            },
            {
              "id": "u1",
              "role": "user",
              "tokens": 20
            },
            {
              "id": "a1",
              "role": "assistant",
              "tokens": 30
            },
            {
              "id": "u2",
              "role": "user",
              "tokens": 10
            },
            {
              "id": "a2",
              "role": "assistant",
              "tokens": 10
            },
            {
              "id": "t2",
              "role": "tool",
              "tokens": 40
            },
            {
              "id": "b2",
              "role": "assistant",
              "tokens": 10
            },
            {
              "id": "u3",
              "role": "user",
              "tokens": 10
            }
          ],
          80
        ],
        "expected": [
          "s",
          "u3"
        ]
      },
      {
        "name": "the newest turn stays even over budget",
        "call": "trimToBudget",
        "args": [
          [
            {
              "id": "s",
              "role": "system",
              "tokens": 10
            },
            {
              "id": "u1",
              "role": "user",
              "tokens": 20
            },
            {
              "id": "a1",
              "role": "assistant",
              "tokens": 30
            },
            {
              "id": "u2",
              "role": "user",
              "tokens": 10
            },
            {
              "id": "a2",
              "role": "assistant",
              "tokens": 10
            },
            {
              "id": "t2",
              "role": "tool",
              "tokens": 40
            },
            {
              "id": "b2",
              "role": "assistant",
              "tokens": 10
            },
            {
              "id": "u3",
              "role": "user",
              "tokens": 10
            }
          ],
          5
        ],
        "expected": [
          "s",
          "u3"
        ]
      },
      {
        "name": "an older small turn is not jumped to",
        "call": "trimToBudget",
        "args": [
          [
            {
              "id": "u1",
              "role": "user",
              "tokens": 1
            },
            {
              "id": "u2",
              "role": "user",
              "tokens": 50
            },
            {
              "id": "u3",
              "role": "user",
              "tokens": 5
            }
          ],
          20
        ],
        "expected": [
          "u3"
        ]
      },
      {
        "name": "only the instructions",
        "call": "trimToBudget",
        "args": [
          [
            {
              "id": "s",
              "role": "system",
              "tokens": 10
            }
          ],
          100
        ],
        "expected": [
          "s"
        ]
      },
      {
        "name": "an exact fit is kept",
        "call": "trimToBudget",
        "args": [
          [
            {
              "id": "s",
              "role": "system",
              "tokens": 10
            },
            {
              "id": "u1",
              "role": "user",
              "tokens": 20
            },
            {
              "id": "a1",
              "role": "assistant",
              "tokens": 30
            },
            {
              "id": "u2",
              "role": "user",
              "tokens": 10
            },
            {
              "id": "a2",
              "role": "assistant",
              "tokens": 10
            },
            {
              "id": "t2",
              "role": "tool",
              "tokens": 40
            },
            {
              "id": "b2",
              "role": "assistant",
              "tokens": 10
            },
            {
              "id": "u3",
              "role": "user",
              "tokens": 10
            }
          ],
          90
        ],
        "expected": [
          "s",
          "u2",
          "a2",
          "t2",
          "b2",
          "u3"
        ]
      },
      {
        "name": "a later system message stays in place",
        "call": "trimToBudget",
        "args": [
          [
            {
              "id": "u1",
              "role": "user",
              "tokens": 5
            },
            {
              "id": "s2",
              "role": "system",
              "tokens": 1
            },
            {
              "id": "u2",
              "role": "user",
              "tokens": 5
            }
          ],
          100
        ],
        "expected": [
          "u1",
          "s2",
          "u2"
        ]
      }
    ]
  }
};

export const solution = "function trimToBudget(messages, budget) {\n  const system = messages.filter((m) => m.role === 'system');\n  const turns = [];\n  for (const m of messages) {\n    if (m.role === 'system') continue;\n    if (m.role === 'user' || !turns.length) turns.push([]);\n    turns[turns.length - 1].push(m);\n  }\n  const size = (list) => list.reduce((sum, m) => sum + m.tokens, 0);\n  let used = size(system);\n  let from = turns.length;\n  // Whole turns only, so a tool call is never parted from its result.\n  while (from > 0 && (from === turns.length || used + size(turns[from - 1]) <= budget)) {\n    from -= 1;\n    used += size(turns[from]);\n  }\n  const keep = new Set([...system, ...turns.slice(from).flat()]);\n  // Filtering the original keeps the order, even for a system message sent later.\n  return messages.filter((m) => keep.has(m)).map((m) => m.id);\n}";
