import sqlite3 from 'sqlite3';
import path from 'path';

const dbPath = './bwest.db';
const db = new sqlite3.Database(dbPath);

db.all("SELECT id, name, email, username, role, status FROM users", [], (err, rows) => {
  if (err) {
    console.error(err);
  } else {
    console.log(JSON.stringify(rows, null, 2));
  }
  db.close();
});
