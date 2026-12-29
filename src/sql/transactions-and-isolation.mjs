// The write exercises on the guide of the same name. tests/unit/sql.mjs runs every statement here.
// Each case runs `before` (what another request committed first), then the reader's statement
// `times` times, and compares `check` with what the solution leaves.

export default {
  "slug": "transactions-and-isolation",
  "schema": "CREATE TABLE event (id integer PRIMARY KEY, seats int NOT NULL);\nCREATE TABLE doc (id integer PRIMARY KEY, title text NOT NULL, version int NOT NULL);\nCREATE TABLE handle (name text PRIMARY KEY, user_id int NOT NULL);\nCREATE TABLE job (id integer PRIMARY KEY, state text NOT NULL);\nINSERT INTO event VALUES (7, 5), (8, 40);\nINSERT INTO doc VALUES (1, 'Draft', 3), (2, 'Budget', 3);\nINSERT INTO handle VALUES ('ria', 4);\nINSERT INTO job VALUES (1, 'done'), (2, 'queued'), (3, 'queued'), (4, 'queued');",
  "exercises": [
    {
      "id": "last-seat",
      "title": "selling the last seat once",
      "starter": "-- Take one seat from event 7, if one is left.\n",
      "solution": "UPDATE event SET seats = seats - 1 WHERE id = 7 AND seats > 0;",
      "check": "SELECT id, seats FROM event ORDER BY id",
      "hint": "Let the statement read the count and test it itself.",
      "cases": [
        { "when": "one person buys" },
        { "when": "two people buy", "times": 2 },
        { "when": "two people buy the last seat", "before": "UPDATE event SET seats = 1 WHERE id = 7;", "times": 2 }
      ],
      "statement": "^(?![\\s\\S]*\\bselect\\b)[\\s\\S]*\\bwhere\\b(?:(?!\\breturning\\b)[\\s\\S])*\\bseats\\b",
      "statementHint": "Not yet. That works when requests take turns and fails when they overlap. Test seats in the WHERE of the UPDATE itself, with no subquery.",
      "wrong": [
        "UPDATE event SET seats = 4 WHERE id = 7;",
        "UPDATE event SET seats = seats - 1 WHERE id = 7;",
        "UPDATE event SET seats = seats - 1 WHERE id = 7 AND seats >= 0;",
        "UPDATE event SET seats = seats - 1 WHERE seats > 0;",
        "UPDATE event SET seats = max(seats - 1, 0) WHERE id = 7;",
        "UPDATE event SET seats = seats - 1 WHERE id = 7 AND (SELECT seats FROM event WHERE id = 7) > 0;"
      ]
    },
    {
      "id": "stale-save",
      "title": "not overwriting a newer save",
      "starter": "-- You loaded document 1 at version 3. Save the title 'Launch plan'.\n",
      "solution": "UPDATE doc SET title = 'Launch plan', version = version + 1 WHERE id = 1 AND version = 3;",
      "check": "SELECT id, title, version FROM doc ORDER BY id",
      "hint": "Save only over the version you read, and move the version on.",
      "cases": [
        { "when": "nobody else has saved" },
        { "when": "someone else saved first", "before": "UPDATE doc SET title = 'Roadmap', version = 4 WHERE id = 1;" },
        { "when": "the request is sent twice", "times": 2 }
      ],
      "statement": "^(?![\\s\\S]*\\bselect\\b)[\\s\\S]*\\bwhere\\b(?:(?!\\breturning\\b)[\\s\\S])*\\bversion\\b",
      "statementHint": "Not yet. That works when requests take turns and fails when they overlap. Test version in the WHERE of the UPDATE itself, with no subquery.",
      "wrong": [
        "UPDATE doc SET title = 'Launch plan' WHERE id = 1;",
        "UPDATE doc SET title = 'Launch plan', version = 4 WHERE id = 1;",
        "UPDATE doc SET title = 'Launch plan' WHERE id = 1 AND version = 3;",
        "UPDATE doc SET title = 'Launch plan', version = version + 1 WHERE version = 3;",
        "UPDATE doc SET title = 'Launch plan', version = version + 1 WHERE id = 1 AND (SELECT version FROM doc WHERE id = 1) = 3;"
      ]
    },
    {
      "id": "claim-a-name",
      "title": "claiming a name once",
      "starter": "-- Give the handle 'sam' to user 9, if nobody has it.\n",
      "solution": "INSERT INTO handle (name, user_id) VALUES ('sam', 9) ON CONFLICT (name) DO NOTHING;",
      "check": "SELECT name, user_id FROM handle ORDER BY name",
      "hint": "Insert, and say what to do when the name is already there.",
      "cases": [
        { "when": "the name is free" },
        { "when": "someone else took it first", "before": "INSERT INTO handle VALUES ('sam', 2);" },
        { "when": "the request is sent twice", "times": 2 }
      ],
      "statement": "\\bon\\s+conflict\\b[\\s\\S]*\\bdo\\s+nothing\\b|^insert\\s+or\\s+ignore\\b",
      "statementHint": "Not yet. Let the key decide, and do nothing on a clash, with ON CONFLICT DO NOTHING. A separate check can pass for two requests at once.",
      "wrong": [
        "INSERT OR REPLACE INTO handle (name, user_id) VALUES ('sam', 9);",
        "INSERT INTO handle (name, user_id) VALUES ('sam', 9) ON CONFLICT (name) DO UPDATE SET user_id = excluded.user_id;",
        "UPDATE handle SET user_id = 9 WHERE name = 'sam';",
        "INSERT INTO handle (name, user_id) SELECT 'sam', 9 WHERE NOT EXISTS (SELECT 1 FROM handle WHERE name = 'sam');"
      ]
    },
    {
      "id": "next-job",
      "title": "handing each worker its own job",
      "starter": "-- Mark the oldest queued job as running.\n",
      "solution": "UPDATE job SET state = 'running'\nWHERE id = (SELECT id FROM job WHERE state = 'queued' ORDER BY id LIMIT 1);",
      "check": "SELECT id, state FROM job ORDER BY id",
      "hint": "Choose the job inside the statement that takes it.",
      "cases": [
        { "when": "one worker asks" },
        { "when": "two workers ask", "times": 2 },
        { "when": "another worker already has job 2", "before": "UPDATE job SET state = 'running' WHERE id = 2;" }
      ],
      "statement": "\\border\\s+by\\b|\\bmin\\s*\\(",
      "statementHint": "Not yet. It passes on these rows, but nothing says which job comes first. Ask for the order.",
      "wrong": [
        "UPDATE job SET state = 'running' WHERE id = 2;",
        "UPDATE job SET state = 'running' WHERE state = 'queued';",
        "UPDATE job SET state = 'running' WHERE id = (SELECT min(id) FROM job);",
        "UPDATE job SET state = 'running' WHERE id = (SELECT max(id) FROM job WHERE state = 'queued');",
        "UPDATE job SET state = 'running' WHERE id = (SELECT id FROM job WHERE state = 'queued' LIMIT 1);"
      ]
    }
  ]
}
