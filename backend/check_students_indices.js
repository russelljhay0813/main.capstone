
import sqlite3 from 'sqlite3';
const db = new sqlite3.Database('bwest.db');

db.all("SELECT name, sql FROM sqlite_master WHERE type='index' AND tbl_name='students';", [], (err, rows) => {
  if (err) {
    console.error(err);
  } else {
    console.log(JSON.stringify(rows, null, 2));
  }
  db.close();
});
