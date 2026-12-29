// An exercise on the guide of the same name. tests/unit/exercises.mjs runs the solution and checks the page.

export default {
  "slug": "idempotency-keys",
  "fn": "answers",
  "write": {
    "starter": "function answers(events) {\n  return events.filter((event) => event.type === 'start').map(() => 'run');\n}\n",
    "tests": [
      {
        "name": "running, then finished",
        "call": "answers",
        "args": [
          [
            {
              "type": "start",
              "user": "u",
              "key": "k",
              "body": "x"
            },
            {
              "type": "start",
              "user": "u",
              "key": "k",
              "body": "x"
            },
            {
              "type": "finish",
              "user": "u",
              "key": "k",
              "response": "paid"
            },
            {
              "type": "start",
              "user": "u",
              "key": "k",
              "body": "x"
            }
          ]
        ],
        "expected": [
          "run",
          409,
          "paid"
        ]
      },
      {
        "name": "the same key, a different body",
        "call": "answers",
        "args": [
          [
            {
              "type": "start",
              "user": "u",
              "key": "k",
              "body": "x"
            },
            {
              "type": "start",
              "user": "u",
              "key": "k",
              "body": "y"
            },
            {
              "type": "finish",
              "user": "u",
              "key": "k",
              "response": "paid"
            },
            {
              "type": "start",
              "user": "u",
              "key": "k",
              "body": "y"
            }
          ]
        ],
        "expected": [
          "run",
          422,
          422
        ]
      },
      {
        "name": "another user has their own keys",
        "call": "answers",
        "args": [
          [
            {
              "type": "start",
              "user": "u",
              "key": "k",
              "body": "x"
            },
            {
              "type": "start",
              "user": "v",
              "key": "k",
              "body": "x"
            }
          ]
        ],
        "expected": [
          "run",
          "run"
        ]
      },
      {
        "name": "two pairs that join to the same text",
        "call": "answers",
        "args": [
          [
            {
              "type": "start",
              "user": "a",
              "key": "bc",
              "body": "x"
            },
            {
              "type": "start",
              "user": "ab",
              "key": "c",
              "body": "x"
            }
          ]
        ],
        "expected": [
          "run",
          "run"
        ]
      },
      {
        "name": "an empty response is still a response",
        "call": "answers",
        "args": [
          [
            {
              "type": "start",
              "user": "u",
              "key": "k",
              "body": "x"
            },
            {
              "type": "finish",
              "user": "u",
              "key": "k",
              "response": ""
            },
            {
              "type": "start",
              "user": "u",
              "key": "k",
              "body": "x"
            }
          ]
        ],
        "expected": [
          "run",
          ""
        ]
      },
      {
        "name": "nothing arrived",
        "call": "answers",
        "args": [
          []
        ],
        "expected": []
      },
      {
        "name": "a separator inside a name",
        "call": "answers",
        "args": [
          [
            {
              "type": "start",
              "user": "a:b",
              "key": "c",
              "body": "x"
            },
            {
              "type": "start",
              "user": "a",
              "key": "b:c",
              "body": "x"
            }
          ]
        ],
        "expected": [
          "run",
          "run"
        ]
      },
      {
        "name": "a response stays with its user",
        "call": "answers",
        "args": [
          [
            {
              "type": "start",
              "user": "u",
              "key": "k",
              "body": "x"
            },
            {
              "type": "start",
              "user": "v",
              "key": "k",
              "body": "x"
            },
            {
              "type": "finish",
              "user": "u",
              "key": "k",
              "response": "paid"
            },
            {
              "type": "start",
              "user": "v",
              "key": "k",
              "body": "x"
            }
          ]
        ],
        "expected": [
          "run",
          "run",
          409
        ]
      }
    ]
  }
};

export const solution = "function answers(events) {\n  const records = new Map();\n  const out = [];\n  for (const { type, user, key, body, response } of events) {\n    // Joining the two as plain text would let one user's key collide with another's.\n    const id = JSON.stringify([user, key]);\n    const record = records.get(id);\n    if (type === 'finish') {\n      record.response = response;\n    } else if (!record) {\n      records.set(id, { body });\n      out.push('run');\n    } else if (record.body !== body) {\n      out.push(422);\n    } else {\n      out.push(record.response ?? 409);\n    }\n  }\n  return out;\n}";
