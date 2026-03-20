const express = require('express');
const db = require('../db');
const router = express.Router();

// Get all events for a student
router.get('/:studentId', (req, res) => {
  const events = db.prepare(
    'SELECT * FROM events WHERE student_id = ? ORDER BY date DESC'
  ).all(req.params.studentId);
  res.json(events);
});

// Add a new event
router.post('/', (req, res) => {
  const { studentId, name, cat, date, club, notes } = req.body;
  const result = db.prepare(
    'INSERT INTO events (student_id, name, cat, date, club, notes) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(studentId, name, cat, date, club, notes);
  res.json({ id: result.lastInsertRowid, ...req.body });
});

// Delete an event
router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM events WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;