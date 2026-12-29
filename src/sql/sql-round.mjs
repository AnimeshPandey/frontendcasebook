// The SQL exercises on the guide of the same name. tests/unit/sql.mjs runs every query here.
// `extra` adds rows for a second check, and each query in `wrong` has to be rejected.

export default {
  "slug": "sql-round",
  "schema": "CREATE TABLE customer (id int PRIMARY KEY, name text NOT NULL, referred_by int);\nCREATE TABLE purchase (id int PRIMARY KEY, customer_id int NOT NULL REFERENCES customer, cents int NOT NULL, bought_on date NOT NULL);\nINSERT INTO customer VALUES (1, 'Asha', NULL), (2, 'Bo', 1), (3, 'Chen', 1), (4, 'Dee', NULL);\nINSERT INTO purchase VALUES\n  (10, 1, 500, '2026-03-01'), (11, 1, 700, '2026-03-05'),\n  (12, 2, 900, '2026-03-02'), (13, 2, 900, '2026-03-05'), (14, 2, 100, '2026-03-05'),\n  (15, 3, 300, '2026-03-01');",
  "exercises": [
    {
      "id": "second-purchase",
      "title": "the second purchase",
      "starter": "-- Write one query, then run it.\nSELECT name FROM customer;\n",
      "solution": "SELECT name, cents FROM (\n  SELECT c.name, p.cents,\n    row_number() OVER (PARTITION BY c.id ORDER BY p.bought_on, p.id) AS n\n  FROM customer c JOIN purchase p ON p.customer_id = c.id\n) AS numbered\nWHERE n = 2\nORDER BY name;",
      "extra": "INSERT INTO customer VALUES (5, 'Abe', NULL);\nINSERT INTO purchase VALUES (16, 3, 50, '2026-03-09'), (17, 4, 10, '2026-03-02'), (18, 4, 20, '2026-03-01'),\n  (19, 3, 80, '2026-03-09'), (9, 4, 30, '2026-03-02'), (20, 5, 60, '2026-03-03'), (21, 5, 70, '2026-03-04');",
      "wrong": [
        "SELECT name, cents FROM (SELECT c.name, p.cents, row_number() OVER (PARTITION BY c.id ORDER BY p.id) AS n FROM customer c JOIN purchase p ON p.customer_id = c.id) AS t WHERE n = 2 ORDER BY name;",
        "SELECT 'Asha', 700 UNION ALL SELECT 'Bo', 900;",
        "SELECT name, cents FROM (SELECT c.name, p.cents, row_number() OVER (PARTITION BY c.id ORDER BY p.bought_on, p.cents DESC) AS n FROM customer c JOIN purchase p ON p.customer_id = c.id) AS t WHERE n = 2 ORDER BY name;",
        "SELECT name, cents FROM (SELECT c.name, p.cents, row_number() OVER (PARTITION BY c.id ORDER BY p.bought_on, p.id) AS n FROM customer c JOIN purchase p ON p.customer_id = c.id) AS t WHERE n = 2;"
      ]
    },
    {
      "id": "referrals",
      "title": "money brought in by referrals",
      "starter": "-- Write one query, then run it.\nSELECT name FROM customer;\n",
      "solution": "SELECT r.name, coalesce(sum(p.cents), 0) AS brought_in\nFROM customer r\nJOIN customer c ON c.referred_by = r.id\nLEFT JOIN purchase p ON p.customer_id = c.id\nGROUP BY r.id, r.name\nORDER BY r.name, brought_in;",
      "extra": "INSERT INTO customer VALUES (5, 'Eli', 3), (6, 'Asha', NULL), (7, 'Fay', 6), (8, 'Abe', NULL), (9, 'Gus', 8);\nINSERT INTO purchase VALUES (16, 7, 40, '2026-03-06'), (17, 9, 25, '2026-03-06');",
      "wrong": [
        "SELECT r.name, sum(p.cents) FROM customer r JOIN customer c ON c.referred_by = r.id JOIN purchase p ON p.customer_id = c.id GROUP BY r.id, r.name ORDER BY r.name, 2;",
        "SELECT r.name, sum(p.cents) FROM customer r JOIN customer c ON c.referred_by = r.id LEFT JOIN purchase p ON p.customer_id = c.id GROUP BY r.id, r.name ORDER BY r.name, 2;",
        "SELECT r.name, coalesce(sum(p.cents), 0) AS t FROM customer r JOIN customer c ON c.referred_by = r.id LEFT JOIN purchase p ON p.customer_id = c.id GROUP BY r.name ORDER BY r.name, t;",
        "SELECT r.name, coalesce(sum(p.cents), 0) AS t FROM customer r JOIN customer c ON c.referred_by = r.id LEFT JOIN purchase p ON p.customer_id = c.id GROUP BY r.id, r.name;"
      ]
    },
    {
      "id": "above-usual",
      "title": "purchases above the usual",
      "starter": "-- Write one query, then run it.\nSELECT name FROM customer;\n",
      "solution": "SELECT id, name, cents FROM (\n  SELECT p.id, c.name, p.cents,\n    avg(p.cents) OVER (PARTITION BY p.customer_id) AS usual\n  FROM purchase p JOIN customer c ON c.id = p.customer_id\n) AS compared\nWHERE cents > usual\nORDER BY id;",
      "extra": "INSERT INTO purchase VALUES (16, 3, 100, '2026-03-06'), (17, 3, 110, '2026-03-07'), (18, 3, 200, '2026-03-07'),\n  (19, 3, 100, '2026-03-07'), (20, 3, 170, '2026-03-07'), (9, 1, 2000, '2026-03-20');",
      "wrong": [
        "SELECT p.id, c.name, p.cents FROM purchase p JOIN customer c ON c.id = p.customer_id WHERE p.cents > (SELECT avg(cents) FROM purchase) ORDER BY p.id;",
        "SELECT p.id, c.name, p.cents FROM purchase p JOIN customer c ON c.id = p.customer_id WHERE p.cents > (SELECT min(cents) FROM purchase q WHERE q.customer_id = p.customer_id) ORDER BY p.id;",
        "SELECT p.id, c.name, p.cents FROM purchase p JOIN customer c ON c.id = p.customer_id WHERE p.cents > (SELECT (min(cents) + max(cents)) / 2.0 FROM purchase q WHERE q.customer_id = p.customer_id) ORDER BY p.id;",
        "SELECT p.id, c.name, p.cents FROM purchase p JOIN customer c ON c.id = p.customer_id WHERE p.cents > (SELECT avg(DISTINCT cents) FROM purchase q WHERE q.customer_id = p.customer_id) ORDER BY p.id;",
        "SELECT p.id, c.name, p.cents FROM purchase p JOIN customer c ON c.id = p.customer_id WHERE p.cents > (SELECT avg(cents) FROM purchase q WHERE q.customer_id = p.customer_id);"
      ]
    },
    {
      "id": "top-of-the-day",
      "title": "the top spender of each day",
      "starter": "-- Write one query, then run it.\nSELECT name FROM customer;\n",
      "solution": "SELECT bought_on, name, total FROM (\n  SELECT p.bought_on, c.name, sum(p.cents) AS total,\n    rank() OVER (PARTITION BY p.bought_on ORDER BY sum(p.cents) DESC) AS place\n  FROM purchase p JOIN customer c ON c.id = p.customer_id\n  GROUP BY p.bought_on, c.id, c.name\n) AS ranked\nWHERE place = 1\nORDER BY bought_on, name;",
      "extra": "INSERT INTO purchase VALUES (16, 3, 900, '2026-03-02');\nINSERT INTO purchase VALUES (17, 4, 600, '2026-03-10'), (18, 4, 600, '2026-03-10'), (19, 1, 700, '2026-03-10');",
      "wrong": [
        "SELECT bought_on, name, total FROM (SELECT p.bought_on, c.name, sum(p.cents) AS total, row_number() OVER (PARTITION BY p.bought_on ORDER BY sum(p.cents) DESC) AS place FROM purchase p JOIN customer c ON c.id = p.customer_id GROUP BY p.bought_on, c.id, c.name) AS t WHERE place = 1 ORDER BY bought_on, name;",
        "SELECT bought_on, name, cents FROM (SELECT p.bought_on, c.name, p.cents, rank() OVER (PARTITION BY p.bought_on ORDER BY p.cents DESC) AS place FROM purchase p JOIN customer c ON c.id = p.customer_id) AS t WHERE place = 1 ORDER BY bought_on, name;",
        "SELECT bought_on, name, total FROM (SELECT p.bought_on, c.name, sum(DISTINCT p.cents) AS total, rank() OVER (PARTITION BY p.bought_on ORDER BY sum(DISTINCT p.cents) DESC) AS place FROM purchase p JOIN customer c ON c.id = p.customer_id GROUP BY p.bought_on, c.id, c.name) AS t WHERE place = 1 ORDER BY bought_on, name;"
      ]
    },
    {
      "id": "taken-twice",
      "title": "payments taken twice",
      "starter": "-- Write one query, then run it.\nSELECT name FROM customer;\n",
      "solution": "SELECT c.name, p.cents, count(*) AS times, min(p.id) AS first_id\nFROM purchase p JOIN customer c ON c.id = p.customer_id\nGROUP BY c.id, c.name, p.cents\nHAVING count(*) > 1\nORDER BY c.name, p.cents;",
      "extra": "INSERT INTO customer VALUES (5, 'Asha', NULL), (6, 'Abe', NULL);\nINSERT INTO purchase VALUES (16, 1, 500, '2026-03-20'), (17, 1, 500, '2026-03-21'), (9, 2, 900, '2026-03-20'),\n  (18, 5, 700, '2026-03-22'), (19, 5, 700, '2026-03-23'), (20, 6, 80, '2026-03-22'), (21, 6, 80, '2026-03-23');",
      "wrong": [
        "SELECT c.name, a.cents, 2, a.id FROM purchase a JOIN purchase b ON a.customer_id = b.customer_id AND a.cents = b.cents AND a.id < b.id JOIN customer c ON c.id = a.customer_id ORDER BY c.name, a.cents;",
        "SELECT c.name, p.cents, count(*), min(p.id) FROM purchase p JOIN customer c ON c.id = p.customer_id GROUP BY c.name, p.cents HAVING count(*) > 1 ORDER BY c.name, p.cents;",
        "SELECT c.name, p.cents, count(*), p.id FROM purchase p JOIN customer c ON c.id = p.customer_id GROUP BY c.id, c.name, p.cents HAVING count(*) > 1 ORDER BY c.name, p.cents;",
        "SELECT c.name, p.cents, count(*), min(p.id) FROM purchase p JOIN customer c ON c.id = p.customer_id GROUP BY c.id, c.name, p.cents HAVING count(*) > 1;"
      ]
    },
    {
      "id": "one-index",
      "title": "one index for a slow query",
      "starter": "-- Create one index here, then run to see the plan.\n",
      "solution": "CREATE INDEX purchase_by_customer ON purchase (customer_id, bought_on);",
      "plan": "SELECT id, cents FROM purchase WHERE customer_id = 2 ORDER BY bought_on",
      "wrong": [
        "CREATE INDEX i ON purchase (customer_id);",
        "CREATE INDEX i ON purchase (bought_on, customer_id);",
        "CREATE INDEX i ON purchase (bought_on);",
        "CREATE INDEX a ON purchase (customer_id); CREATE INDEX b ON purchase (customer_id, bought_on);",
        "DROP TABLE purchase; CREATE TABLE purchase (id int, customer_id int, cents int, bought_on date, PRIMARY KEY (customer_id, bought_on, id)) WITHOUT ROWID;"
      ]
    }
  ]
};
