// Runs one graded query in databases that exist only for that run. SQL here cannot reach the
// page or the network. The page ends this worker after one query, or sooner when it runs too long.
import sqlite3InitModule from '../vendor/sqlite/index.mjs';
import { judge } from './grade.mjs';

const ROWS = 200;
const ready = sqlite3InitModule();

const opener = (sqlite3) => () => {
  const db = new sqlite3.oo1.DB(':memory:');
  return {
    exec: (sql) => { if (sql.replace(/--.*$|\/\*[\s\S]*?\*\//gm, ' ').trim()) db.exec(sql); },
    query: (sql) => {
      const columns = [];
      const rows = [];
      db.exec({ sql, rowMode: 'array', columnNames: columns, callback: (row) => (rows.push([...row]), rows.length < ROWS) });
      return { columns, rows };
    },
    close: () => db.close(),
  };
};

ready.then(() => postMessage({ ready: true }), (error) => postMessage({ failed: String(error?.message ?? error) }));

onmessage = async ({ data: { exercise, schema, code } }) => {
  try {
    const sqlite3 = await ready;
    postMessage({ result: judge(exercise, schema, code, opener(sqlite3)) });
  } catch (error) {
    postMessage({ error: String(error?.message ?? error) });
  }
};
