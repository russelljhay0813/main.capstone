
import sqlite3 from 'sqlite3';
const db = new sqlite3.Database('bwest.db');

db.get("SELECT sql FROM sqlite_master WHERE type='table' AND name='students';", [], (err, row) => {
  if (err) {
    console.error(err);
  } else {
    console.log(row.sql);
  }
  db.close();
});
