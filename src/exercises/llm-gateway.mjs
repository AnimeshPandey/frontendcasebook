// An exercise on the guide of the same name. tests/unit/exercises.mjs runs the solution and checks the page.

export default {
  "slug": "llm-gateway",
  "fn": "admit",
  "write": {
    "starter": "function admit(requests, { capacity, perSecond }) {\n  return requests.map(() => true);\n}\n",
    "tests": [
      {
        "name": "a burst, then refused",
        "call": "admit",
        "args": [
          [
            {
              "at": 0,
              "tenant": "a",
              "cost": 6
            },
            {
              "at": 0,
              "tenant": "a",
              "cost": 6
            }
          ],
          {
            "capacity": 10,
            "perSecond": 1
          }
        ],
        "expected": [
          true,
          false
        ]
      },
      {
        "name": "time refills it",
        "call": "admit",
        "args": [
          [
            {
              "at": 0,
              "tenant": "a",
              "cost": 10
            },
            {
              "at": 4,
              "tenant": "a",
              "cost": 4
            },
            {
              "at": 4,
              "tenant": "a",
              "cost": 1
            }
          ],
          {
            "capacity": 10,
            "perSecond": 1
          }
        ],
        "expected": [
          true,
          true,
          false
        ]
      },
      {
        "name": "never more than the top",
        "call": "admit",
        "args": [
          [
            {
              "at": 0,
              "tenant": "a",
              "cost": 1
            },
            {
              "at": 1000,
              "tenant": "a",
              "cost": 11
            }
          ],
          {
            "capacity": 10,
            "perSecond": 1
          }
        ],
        "expected": [
          true,
          false
        ]
      },
      {
        "name": "tenants are separate",
        "call": "admit",
        "args": [
          [
            {
              "at": 0,
              "tenant": "a",
              "cost": 10
            },
            {
              "at": 0,
              "tenant": "b",
              "cost": 10
            }
          ],
          {
            "capacity": 10,
            "perSecond": 1
          }
        ],
        "expected": [
          true,
          true
        ]
      },
      {
        "name": "a refusal costs nothing",
        "call": "admit",
        "args": [
          [
            {
              "at": 0,
              "tenant": "a",
              "cost": 8
            },
            {
              "at": 0,
              "tenant": "a",
              "cost": 5
            },
            {
              "at": 0,
              "tenant": "a",
              "cost": 2
            }
          ],
          {
            "capacity": 10,
            "perSecond": 1
          }
        ],
        "expected": [
          true,
          false,
          true
        ]
      },
      {
        "name": "refills at the given rate",
        "call": "admit",
        "args": [
          [
            {
              "at": 0,
              "tenant": "a",
              "cost": 10
            },
            {
              "at": 2,
              "tenant": "a",
              "cost": 5
            },
            {
              "at": 3,
              "tenant": "a",
              "cost": 6
            },
            {
              "at": 3,
              "tenant": "a",
              "cost": 1
            }
          ],
          {
            "capacity": 10,
            "perSecond": 2
          }
        ],
        "expected": [
          true,
          false,
          true,
          false
        ]
      }
    ]
  }
};

export const solution = "function admit(requests, { capacity, perSecond }) {\n  const buckets = new Map();\n  return requests.map(({ at, tenant, cost }) => {\n    const bucket = buckets.get(tenant) ?? { level: capacity, at };\n    // Refill for the time that has passed, up to the top.\n    const level = Math.min(capacity, bucket.level + (at - bucket.at) * perSecond);\n    const ok = cost <= level;\n    buckets.set(tenant, { level: ok ? level - cost : level, at });\n    return ok;\n  });\n}";
