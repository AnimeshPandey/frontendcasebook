// An exercise on the guide of the same name. tests/unit/exercises.mjs runs the solution and checks the page.

export default {
  "slug": "caching-and-stampedes",
  "fn": "serve",
  "write": {
    "starter": "function serve(requests, { ttl, loadTime }) {\n  return requests.map(() => 'load');\n}\n",
    "tests": [
      {
        "name": "a crowd shares one load",
        "call": "serve",
        "args": [
          [
            {
              "at": 0,
              "key": "a"
            },
            {
              "at": 1,
              "key": "a"
            },
            {
              "at": 2,
              "key": "a"
            }
          ],
          {
            "ttl": 10,
            "loadTime": 3
          }
        ],
        "expected": [
          "load",
          "join",
          "join"
        ]
      },
      {
        "name": "ready, so it is a hit",
        "call": "serve",
        "args": [
          [
            {
              "at": 0,
              "key": "a"
            },
            {
              "at": 3,
              "key": "a"
            },
            {
              "at": 12,
              "key": "a"
            }
          ],
          {
            "ttl": 10,
            "loadTime": 3
          }
        ],
        "expected": [
          "load",
          "hit",
          "hit"
        ]
      },
      {
        "name": "the value expires",
        "call": "serve",
        "args": [
          [
            {
              "at": 0,
              "key": "a"
            },
            {
              "at": 13,
              "key": "a"
            },
            {
              "at": 14,
              "key": "a"
            }
          ],
          {
            "ttl": 10,
            "loadTime": 3
          }
        ],
        "expected": [
          "load",
          "load",
          "join"
        ]
      },
      {
        "name": "keys do not share",
        "call": "serve",
        "args": [
          [
            {
              "at": 0,
              "key": "a"
            },
            {
              "at": 1,
              "key": "b"
            }
          ],
          {
            "ttl": 10,
            "loadTime": 3
          }
        ],
        "expected": [
          "load",
          "load"
        ]
      },
      {
        "name": "a load that started at time zero",
        "call": "serve",
        "args": [
          [
            {
              "at": 0,
              "key": "a"
            },
            {
              "at": 4,
              "key": "a"
            }
          ],
          {
            "ttl": 10,
            "loadTime": 0
          }
        ],
        "expected": [
          "load",
          "hit"
        ]
      },
      {
        "name": "no requests",
        "call": "serve",
        "args": [
          [],
          {
            "ttl": 10,
            "loadTime": 3
          }
        ],
        "expected": []
      },
      {
        "name": "a hit does not extend the life",
        "call": "serve",
        "args": [
          [
            {
              "at": 0,
              "key": "a"
            },
            {
              "at": 12,
              "key": "a"
            },
            {
              "at": 13,
              "key": "a"
            }
          ],
          {
            "ttl": 10,
            "loadTime": 3
          }
        ],
        "expected": [
          "load",
          "hit",
          "load"
        ]
      },
      {
        "name": "joining does not restart the load",
        "call": "serve",
        "args": [
          [
            {
              "at": 0,
              "key": "a"
            },
            {
              "at": 2,
              "key": "a"
            },
            {
              "at": 3,
              "key": "a"
            }
          ],
          {
            "ttl": 10,
            "loadTime": 3
          }
        ],
        "expected": [
          "load",
          "join",
          "hit"
        ]
      }
    ]
  }
};

export const solution = "function serve(requests, { ttl, loadTime }) {\n  const ready = new Map();\n  return requests.map(({ at, key }) => {\n    const when = ready.get(key);\n    // Waiting on the load already started is what stops the stampede.\n    if (when !== undefined && at < when) return 'join';\n    if (when !== undefined && at < when + ttl) return 'hit';\n    ready.set(key, at + loadTime);\n    return 'load';\n  });\n}";
