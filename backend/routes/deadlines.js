const express = require('express');
const db = require('../db');
const router = express.Router();

// GET all deadlines for a student
router.get('/:studentId', (req, res) => {
  try {
    const deadlines = db.prepare(
      'SELECT * FROM deadlines WHERE student_id = ? ORDER BY date ASC'
    ).all(req.params.studentId);
    res.json(deadlines);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST add a new deadline
router.post('/', (req, res) => {
  try {
    const { studentId, title, course, date, priority, type } = req.body;

    if (!studentId || !title || !date) {
      return res.status(400).json({ error: 'studentId, title and date are required.' });
    }

    const result = db.prepare(`
      INSERT INTO deadlines (student_id, title, course, date, priority, type)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(studentId, title, course || '', date, priority || 'Medium', type || 'Assignment');

    res.status(201).json({
      id: result.lastInsertRowid,
      studentId,
      title,
      course,
      date,
      priority,
      type
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update an existing deadline
router.put('/:id', (req, res) => {
  try {
    const { title, course, date, priority, type } = req.body;

    const existing = db.prepare('SELECT * FROM deadlines WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Deadline not found.' });
    }

    db.prepare(`
      UPDATE deadlines
      SET title = ?, course = ?, date = ?, priority = ?, type = ?
      WHERE id = ?
    `).run(
      title    || existing.title,
      course   || existing.course,
      date     || existing.date,
      priority || existing.priority,
      type     || existing.type,
      req.params.id
    );

    res.json({ success: true, id: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE a deadline by ID
router.delete('/:id', (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM deadlines WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Deadline not found.' });
    }

    db.prepare('DELETE FROM deadlines WHERE id = ?').run(req.params.id);
    res.json({ success: true, id: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET deadlines due within next N days
router.get('/:studentId/upcoming/:days', (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const future = new Date();
    future.setDate(future.getDate() + parseInt(req.params.days));
    const futureDate = future.toISOString().split('T')[0];

    const deadlines = db.prepare(`
      SELECT * FROM deadlines
      WHERE student_id = ?
        AND date >= ?
        AND date <= ?
      ORDER BY date ASC
    `).all(req.params.studentId, today, futureDate);

    res.json(deadlines);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;