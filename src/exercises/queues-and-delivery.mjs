// An exercise on the guide of the same name. tests/unit/exercises.mjs runs the solution and checks the page.

export default {
  "slug": "queues-and-delivery",
  "fn": "consume",
  "write": {
    "starter": "function consume(deliveries, maxReceives) {\n  return { handled: deliveries.filter((d) => d.ok).map((d) => d.id), dead: [] };\n}\n",
    "tests": [
      {
        "name": "delivered twice, handled once",
        "call": "consume",
        "args": [
          [
            {
              "id": "a",
              "ok": true
            },
            {
              "id": "a",
              "ok": true
            }
          ],
          3
        ],
        "expected": {
          "handled": [
            "a"
          ],
          "dead": []
        }
      },
      {
        "name": "fails, then works",
        "call": "consume",
        "args": [
          [
            {
              "id": "a",
              "ok": false
            },
            {
              "id": "a",
              "ok": false
            },
            {
              "id": "a",
              "ok": true
            }
          ],
          3
        ],
        "expected": {
          "handled": [
            "a"
          ],
          "dead": []
        }
      },
      {
        "name": "the third failure ends it",
        "call": "consume",
        "args": [
          [
            {
              "id": "a",
              "ok": false
            },
            {
              "id": "a",
              "ok": false
            },
            {
              "id": "a",
              "ok": false
            },
            {
              "id": "a",
              "ok": true
            }
          ],
          3
        ],
        "expected": {
          "handled": [],
          "dead": [
            "a"
          ]
        }
      },
      {
        "name": "failures are counted per message",
        "call": "consume",
        "args": [
          [
            {
              "id": "a",
              "ok": false
            },
            {
              "id": "b",
              "ok": false
            },
            {
              "id": "a",
              "ok": true
            },
            {
              "id": "b",
              "ok": true
            }
          ],
          2
        ],
        "expected": {
          "handled": [
            "a",
            "b"
          ],
          "dead": []
        }
      },
      {
        "name": "the order things happened",
        "call": "consume",
        "args": [
          [
            {
              "id": "b",
              "ok": true
            },
            {
              "id": "c",
              "ok": false
            },
            {
              "id": "a",
              "ok": true
            }
          ],
          1
        ],
        "expected": {
          "handled": [
            "b",
            "a"
          ],
          "dead": [
            "c"
          ]
        }
      },
      {
        "name": "nothing arrived",
        "call": "consume",
        "args": [
          [],
          3
        ],
        "expected": {
          "handled": [],
          "dead": []
        }
      },
      {
        "name": "a late failure changes nothing",
        "call": "consume",
        "args": [
          [
            {
              "id": "a",
              "ok": true
            },
            {
              "id": "a",
              "ok": false
            }
          ],
          1
        ],
        "expected": {
          "handled": [
            "a"
          ],
          "dead": []
        }
      },
      {
        "name": "order of success, not of arrival",
        "call": "consume",
        "args": [
          [
            {
              "id": "a",
              "ok": false
            },
            {
              "id": "b",
              "ok": true
            },
            {
              "id": "a",
              "ok": true
            }
          ],
          3
        ],
        "expected": {
          "handled": [
            "b",
            "a"
          ],
          "dead": []
        }
      }
    ]
  }
};

export const solution = "function consume(deliveries, maxReceives) {\n  const handled = new Set();\n  const dead = new Set();\n  const failures = new Map();\n  for (const { id, ok } of deliveries) {\n    // Queues can deliver a message again after it was dealt with.\n    if (handled.has(id) || dead.has(id)) continue;\n    if (ok) {\n      handled.add(id);\n      continue;\n    }\n    failures.set(id, (failures.get(id) ?? 0) + 1);\n    if (failures.get(id) === maxReceives) dead.add(id);\n  }\n  return { handled: [...handled], dead: [...dead] };\n}";
