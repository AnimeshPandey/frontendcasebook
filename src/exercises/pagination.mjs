// An exercise on the guide of the same name. tests/unit/exercises.mjs runs the solution and checks the page.

export default {
  "slug": "pagination",
  "fn": "pageAfter",
  "write": {
    "starter": "function pageAfter(rows, cursor, size) {\n  return { ids: [], next: null };\n}\n",
    "tests": [
      {
        "name": "the first page",
        "call": "pageAfter",
        "args": [
          [
            {
              "id": 3,
              "created": 20
            },
            {
              "id": 1,
              "created": 10
            },
            {
              "id": 2,
              "created": 20
            },
            {
              "id": 4,
              "created": 30
            }
          ],
          null,
          2
        ],
        "expected": {
          "ids": [
            1,
            2
          ],
          "next": {
            "created": 20,
            "id": 2
          }
        }
      },
      {
        "name": "a shared time is not skipped",
        "call": "pageAfter",
        "args": [
          [
            {
              "id": 3,
              "created": 20
            },
            {
              "id": 1,
              "created": 10
            },
            {
              "id": 2,
              "created": 20
            },
            {
              "id": 4,
              "created": 30
            }
          ],
          {
            "created": 20,
            "id": 2
          },
          2
        ],
        "expected": {
          "ids": [
            3,
            4
          ],
          "next": null
        }
      },
      {
        "name": "a later row with a lower id",
        "call": "pageAfter",
        "args": [
          [
            {
              "id": 9,
              "created": 1
            },
            {
              "id": 1,
              "created": 2
            }
          ],
          {
            "created": 1,
            "id": 9
          },
          5
        ],
        "expected": {
          "ids": [
            1
          ],
          "next": null
        }
      },
      {
        "name": "a full last page has no next",
        "call": "pageAfter",
        "args": [
          [
            {
              "id": 3,
              "created": 20
            },
            {
              "id": 1,
              "created": 10
            },
            {
              "id": 2,
              "created": 20
            },
            {
              "id": 4,
              "created": 30
            }
          ],
          null,
          4
        ],
        "expected": {
          "ids": [
            1,
            2,
            3,
            4
          ],
          "next": null
        }
      },
      {
        "name": "the row at the cursor was deleted",
        "call": "pageAfter",
        "args": [
          [
            {
              "id": 1,
              "created": 10
            },
            {
              "id": 3,
              "created": 20
            }
          ],
          {
            "created": 20,
            "id": 2
          },
          5
        ],
        "expected": {
          "ids": [
            3
          ],
          "next": null
        }
      },
      {
        "name": "nothing there",
        "call": "pageAfter",
        "args": [
          [],
          null,
          3
        ],
        "expected": {
          "ids": [],
          "next": null
        }
      },
      {
        "name": "ids are numbers, not text",
        "call": "pageAfter",
        "args": [
          [
            {
              "id": 10,
              "created": 1
            },
            {
              "id": 9,
              "created": 1
            }
          ],
          null,
          5
        ],
        "expected": {
          "ids": [
            9,
            10
          ],
          "next": null
        }
      }
    ]
  }
};

export const solution = "function pageAfter(rows, cursor, size) {\n  // After the cursor means a later time, or the same time and a higher id.\n  const after = rows\n    .filter((row) => !cursor || row.created > cursor.created || (row.created === cursor.created && row.id > cursor.id))\n    .sort((a, b) => a.created - b.created || a.id - b.id);\n  const page = after.slice(0, size);\n  const last = page[page.length - 1];\n  return {\n    ids: page.map((row) => row.id),\n    next: after.length > size ? { created: last.created, id: last.id } : null,\n  };\n}";
