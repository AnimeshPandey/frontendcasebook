// The index exercises on the guide of the same name. tests/unit/sql.mjs runs every statement here.
// `need` must appear in a step of the plan, and `statement` in what the reader writes.

export default {
  "slug": "indexes-and-query-plans",
  "schema": "CREATE TABLE account (id integer PRIMARY KEY, email text NOT NULL, name text);\nCREATE TABLE ticket (id integer PRIMARY KEY, account_id int NOT NULL, status text NOT NULL, opened_on text NOT NULL, title text NOT NULL);",
  "exercises": [
    {
      "id": "lowered-email",
      "title": "a function around the column",
      "starter": "-- Create one index here, then run to see the plan.\n",
      "solution": "CREATE INDEX account_by_lowered_email ON account (lower(email));",
      "plan": "SELECT id FROM account WHERE lower(email) = 'asha@example.com'",
      "wrong": [
        "CREATE INDEX i ON account (email);",
        "CREATE INDEX i ON account (email COLLATE NOCASE);"
      ]
    },
    {
      "id": "from-the-index",
      "title": "answering from the index alone",
      "starter": "-- Create one index here, then run to see the plan.\n",
      "solution": "CREATE INDEX ticket_for_list ON ticket (account_id, opened_on, title);",
      "plan": "SELECT opened_on, title FROM ticket WHERE account_id = 7 ORDER BY opened_on",
      "need": "USING COVERING INDEX",
      "hint": "An index is used, but the table is still read for each row. Can the index hold everything the query returns?",
      "wrong": [
        "CREATE INDEX i ON ticket (account_id, opened_on);",
        "CREATE INDEX i ON ticket (account_id);",
        "CREATE INDEX i ON ticket (title, account_id, opened_on);"
      ]
    },
    {
      "id": "only-open",
      "title": "indexing only the rare rows",
      "starter": "-- Create one index here, then run to see the plan.\n",
      "solution": "CREATE INDEX open_tickets ON ticket (opened_on) WHERE status = 'open';",
      "plan": "SELECT id FROM ticket WHERE status = 'open' AND opened_on < '2026-03-01'",
      "statement": "\\)\\s*where\\b",
      "hint": "The query searches, but this index holds every ticket. Keep only the rows the query can want.",
      "wrong": [
        "CREATE INDEX i ON ticket (status, opened_on);",
        "CREATE INDEX i ON ticket (opened_on) WHERE status = 'closed';",
        "CREATE INDEX i ON ticket (account_id) WHERE status = 'open';"
      ]
    },
    {
      "id": "column-order",
      "title": "the order of the columns",
      "starter": "-- Create one index here, then run to see the plan.\n",
      "solution": "CREATE INDEX ticket_by_account_status_date ON ticket (account_id, status, opened_on);",
      "plan": "SELECT title FROM ticket WHERE status = 'open' AND account_id = 7 AND opened_on >= '2026-01-01'",
      "need": "(account_id=\\? AND status=\\?|status=\\? AND account_id=\\?) AND opened_on>\\?",
      "hint": "The index is used, but not for all three conditions. Look at which ones the plan lists.",
      "wrong": [
        "CREATE INDEX i ON ticket (account_id, opened_on, status);",
        "CREATE INDEX i ON ticket (opened_on, account_id, status);",
        "CREATE INDEX i ON ticket (account_id, status);"
      ]
    }
  ]
};
