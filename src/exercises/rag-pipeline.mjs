// An exercise on the guide of the same name. tests/unit/exercises.mjs runs the solution and checks the page.

export default {
  "slug": "rag-pipeline",
  "fn": "retrievalScores",
  "write": {
    "starter": "function retrievalScores(queries, k) {\n  return { recall: 0, mrr: 0 };\n}\n",
    "tests": [
      {
        "name": "one found at the top",
        "call": "retrievalScores",
        "args": [
          [
            {
              "results": [
                "a",
                "b"
              ],
              "relevant": [
                "a"
              ]
            }
          ],
          2
        ],
        "expected": {
          "recall": 1,
          "mrr": 1
        }
      },
      {
        "name": "found second, one of two",
        "call": "retrievalScores",
        "args": [
          [
            {
              "results": [
                "x",
                "a",
                "y"
              ],
              "relevant": [
                "a",
                "b"
              ]
            }
          ],
          3
        ],
        "expected": {
          "recall": 0.5,
          "mrr": 0.5
        }
      },
      {
        "name": "below the cut does not count",
        "call": "retrievalScores",
        "args": [
          [
            {
              "results": [
                "x",
                "y",
                "a"
              ],
              "relevant": [
                "a"
              ]
            }
          ],
          2
        ],
        "expected": {
          "recall": 0,
          "mrr": 0
        }
      },
      {
        "name": "a repeated document counts once",
        "call": "retrievalScores",
        "args": [
          [
            {
              "results": [
                "a",
                "a"
              ],
              "relevant": [
                "a",
                "b"
              ]
            }
          ],
          2
        ],
        "expected": {
          "recall": 0.5,
          "mrr": 1
        }
      },
      {
        "name": "the average of two, and one left out",
        "call": "retrievalScores",
        "args": [
          [
            {
              "results": [
                "a"
              ],
              "relevant": [
                "a"
              ]
            },
            {
              "results": [
                "z"
              ],
              "relevant": [
                "b"
              ]
            },
            {
              "results": [
                "z"
              ],
              "relevant": []
            }
          ],
          1
        ],
        "expected": {
          "recall": 0.5,
          "mrr": 0.5
        }
      },
      {
        "name": "nothing to score",
        "call": "retrievalScores",
        "args": [
          [],
          3
        ],
        "expected": {
          "recall": 0,
          "mrr": 0
        }
      }
    ]
  }
};

export const solution = "function retrievalScores(queries, k) {\n  let recall = 0;\n  let mrr = 0;\n  let counted = 0;\n  for (const { results, relevant } of queries) {\n    const wanted = new Set(relevant);\n    if (!wanted.size) continue;\n    counted += 1;\n    const top = results.slice(0, k);\n    // Two chunks of one document must not count twice.\n    recall += new Set(top.filter((id) => wanted.has(id))).size / wanted.size;\n    const first = top.findIndex((id) => wanted.has(id));\n    if (first >= 0) mrr += 1 / (first + 1);\n  }\n  return counted ? { recall: recall / counted, mrr: mrr / counted } : { recall: 0, mrr: 0 };\n}";
