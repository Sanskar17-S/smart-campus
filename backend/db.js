const Database = require('better-sqlite3');
const db = new Database('campus.db');

// Create tables if they don't exist
db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT    NOT NULL,
    name       TEXT    NOT NULL,
    cat        TEXT,
    date       TEXT,
    club       TEXT,
    notes      TEXT
  );

  CREATE TABLE IF NOT EXISTS deadlines (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT NOT NULL,
    title      TEXT NOT NULL,
    course     TEXT,
    date       TEXT,
    priority   TEXT,
    type       TEXT
  );
`);

module.exports = db;