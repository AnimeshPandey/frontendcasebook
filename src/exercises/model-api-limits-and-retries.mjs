// An exercise on the guide of the same name. tests/unit/exercises.mjs runs the solution and checks the page.

export default {
  "slug": "model-api-limits-and-retries",
  "fn": "retryWaits",
  "write": {
    "starter": "function retryWaits(responses, { base, cap, attempts }) {\n  // One wait for each retry you would make.\n  return [];\n}\n",
    "tests": [
      {
        "name": "backs off until it works",
        "call": "retryWaits",
        "args": [
          [
            {
              "status": 500
            },
            {
              "status": 529
            },
            {
              "status": 200
            }
          ],
          {
            "base": 1,
            "cap": 30,
            "attempts": 5
          }
        ],
        "expected": [
          1,
          2
        ]
      },
      {
        "name": "the server says how long",
        "call": "retryWaits",
        "args": [
          [
            {
              "status": 429,
              "retryAfter": 20
            },
            {
              "status": 200
            }
          ],
          {
            "base": 1,
            "cap": 8,
            "attempts": 5
          }
        ],
        "expected": [
          20
        ]
      },
      {
        "name": "a bad request is not repeated",
        "call": "retryWaits",
        "args": [
          [
            {
              "status": 400
            },
            {
              "status": 200
            }
          ],
          {
            "base": 1,
            "cap": 8,
            "attempts": 5
          }
        ],
        "expected": []
      },
      {
        "name": "the cap holds",
        "call": "retryWaits",
        "args": [
          [
            {
              "status": 503
            },
            {
              "status": 503
            },
            {
              "status": 503
            },
            {
              "status": 503
            },
            {
              "status": 503
            }
          ],
          {
            "base": 2,
            "cap": 5,
            "attempts": 5
          }
        ],
        "expected": [
          2,
          4,
          5,
          5
        ]
      },
      {
        "name": "a wait of zero is obeyed",
        "call": "retryWaits",
        "args": [
          [
            {
              "status": 429,
              "retryAfter": 0
            },
            {
              "status": 200
            }
          ],
          {
            "base": 4,
            "cap": 8,
            "attempts": 3
          }
        ],
        "expected": [
          0
        ]
      },
      {
        "name": "one attempt means no retry",
        "call": "retryWaits",
        "args": [
          [
            {
              "status": 500
            }
          ],
          {
            "base": 1,
            "cap": 8,
            "attempts": 1
          }
        ],
        "expected": []
      },
      {
        "name": "which statuses are worth another try",
        "call": "retryWaits",
        "args": [
          [
            {
              "status": 408
            },
            {
              "status": 409
            },
            {
              "status": 502
            },
            {
              "status": 401
            }
          ],
          {
            "base": 1,
            "cap": 30,
            "attempts": 10
          }
        ],
        "expected": [
          1,
          2,
          4
        ]
      },
      {
        "name": "backoff counts the earlier retries",
        "call": "retryWaits",
        "args": [
          [
            {
              "status": 429,
              "retryAfter": 7
            },
            {
              "status": 500
            },
            {
              "status": 200
            }
          ],
          {
            "base": 1,
            "cap": 30,
            "attempts": 10
          }
        ],
        "expected": [
          7,
          2
        ]
      }
    ]
  }
};

export const solution = "function retryWaits(responses, { base, cap, attempts }) {\n  const waits = [];\n  for (let i = 0; i < responses.length && i < attempts - 1; i += 1) {\n    const { status, retryAfter } = responses[i];\n    const again = status === 408 || status === 409 || status === 429 || status >= 500;\n    if (!again) break;\n    // ?? keeps a retryAfter of 0, where || would throw it away.\n    waits.push(retryAfter ?? Math.min(cap, base * 2 ** i));\n  }\n  return waits;\n}";
