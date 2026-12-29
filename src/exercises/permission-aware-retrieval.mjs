// An exercise on the guide of the same name. tests/unit/exercises.mjs runs the solution and checks the page.

export default {
  "slug": "permission-aware-retrieval",
  "fn": "searchAllowed",
  "write": {
    "starter": "function searchAllowed(chunks, user, k) {\n  return chunks.slice(0, k).map((chunk) => chunk.id);\n}\n",
    "tests": [
      {
        "name": "best first",
        "call": "searchAllowed",
        "args": [
          [
            {
              "id": "a",
              "score": 0.2,
              "tenant": "acme",
              "allow": [
                "staff"
              ],
              "deny": []
            },
            {
              "id": "b",
              "score": 0.9,
              "tenant": "acme",
              "allow": [
                "staff"
              ],
              "deny": []
            }
          ],
          {
            "tenant": "acme",
            "groups": [
              "staff",
              "intern"
            ]
          },
          2
        ],
        "expected": [
          "b",
          "a"
        ]
      },
      {
        "name": "the other tenant is invisible",
        "call": "searchAllowed",
        "args": [
          [
            {
              "id": "x",
              "score": 0.99,
              "tenant": "other",
              "allow": [
                "staff"
              ],
              "deny": []
            },
            {
              "id": "a",
              "score": 0.1,
              "tenant": "acme",
              "allow": [
                "staff"
              ],
              "deny": []
            }
          ],
          {
            "tenant": "acme",
            "groups": [
              "staff",
              "intern"
            ]
          },
          2
        ],
        "expected": [
          "a"
        ]
      },
      {
        "name": "a deny beats an allow",
        "call": "searchAllowed",
        "args": [
          [
            {
              "id": "pay",
              "score": 0.9,
              "tenant": "acme",
              "allow": [
                "staff"
              ],
              "deny": [
                "intern"
              ]
            },
            {
              "id": "a",
              "score": 0.1,
              "tenant": "acme",
              "allow": [
                "staff"
              ],
              "deny": []
            }
          ],
          {
            "tenant": "acme",
            "groups": [
              "staff",
              "intern"
            ]
          },
          2
        ],
        "expected": [
          "a"
        ]
      },
      {
        "name": "readable results further down are found",
        "call": "searchAllowed",
        "args": [
          [
            {
              "id": "s1",
              "score": 0.9,
              "tenant": "acme",
              "allow": [
                "board"
              ],
              "deny": []
            },
            {
              "id": "s2",
              "score": 0.8,
              "tenant": "acme",
              "allow": [
                "board"
              ],
              "deny": []
            },
            {
              "id": "a",
              "score": 0.3,
              "tenant": "acme",
              "allow": [
                "staff"
              ],
              "deny": []
            }
          ],
          {
            "tenant": "acme",
            "groups": [
              "staff",
              "intern"
            ]
          },
          2
        ],
        "expected": [
          "a"
        ]
      },
      {
        "name": "no allowed group means nobody",
        "call": "searchAllowed",
        "args": [
          [
            {
              "id": "a",
              "score": 0.5,
              "tenant": "acme",
              "allow": [],
              "deny": []
            }
          ],
          {
            "tenant": "acme",
            "groups": [
              "staff",
              "intern"
            ]
          },
          2
        ],
        "expected": []
      },
      {
        "name": "a user in no group",
        "call": "searchAllowed",
        "args": [
          [
            {
              "id": "a",
              "score": 0.5,
              "tenant": "acme",
              "allow": [
                "staff"
              ],
              "deny": []
            }
          ],
          {
            "tenant": "acme",
            "groups": []
          },
          2
        ],
        "expected": []
      },
      {
        "name": "only the k best",
        "call": "searchAllowed",
        "args": [
          [
            {
              "id": "c",
              "score": 0.3,
              "tenant": "acme",
              "allow": [
                "staff"
              ],
              "deny": []
            },
            {
              "id": "a",
              "score": 0.9,
              "tenant": "acme",
              "allow": [
                "staff"
              ],
              "deny": []
            },
            {
              "id": "b",
              "score": 0.6,
              "tenant": "acme",
              "allow": [
                "staff"
              ],
              "deny": []
            }
          ],
          {
            "tenant": "acme",
            "groups": [
              "staff",
              "intern"
            ]
          },
          2
        ],
        "expected": [
          "a",
          "b"
        ]
      },
      {
        "name": "one allowed group is enough",
        "call": "searchAllowed",
        "args": [
          [
            {
              "id": "a",
              "score": 0.5,
              "tenant": "acme",
              "allow": [
                "board",
                "staff"
              ],
              "deny": []
            }
          ],
          {
            "tenant": "acme",
            "groups": [
              "staff",
              "intern"
            ]
          },
          2
        ],
        "expected": [
          "a"
        ]
      }
    ]
  }
};

export const solution = "function searchAllowed(chunks, user, k) {\n  const mine = new Set(user.groups);\n  const held = (groups) => groups.some((group) => mine.has(group));\n  return chunks\n    // Permissions first. Cutting to k first can leave nothing.\n    .filter((c) => c.tenant === user.tenant && held(c.allow) && !held(c.deny))\n    .sort((a, b) => b.score - a.score)\n    .slice(0, k)\n    .map((c) => c.id);\n}";
