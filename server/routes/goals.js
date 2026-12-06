import { Router } from 'express';
import { db } from '../db.js';
import {
  HttpError,
  optionalString,
  parseId,
  parseIsoDate,
  parseNumber,
  parseOptionalNumber,
  requireNonEmptyString,
} from '../validation.js';

const router = Router();

router.get('/', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM goals WHERE user_id = ? ORDER BY id ASC')
    .all(req.user.id);
  res.json(rows);
});

router.post('/', (req, res) => {
  const userId = req.user.id;
  const body = req.body || {};
  const title = requireNonEmptyString(body.title, 'title');
  const metricType = requireNonEmptyString(body.metric_type, 'metric_type');
  const targetValue = parseNumber(body.target_value, 'target_value', {
    min: 0,
    allowZero: false,
  });
  const currentValue = parseOptionalNumber(body.current_value, 'current_value', 0, {
    min: 0,
    allowZero: true,
  });
  const unit = optionalString(body.unit, '₹');
  const deadline = parseIsoDate(body.deadline, 'deadline', { fallback: null });

  const result = db
    .prepare(`
      INSERT INTO goals (user_id, title, metric_type, target_value, current_value, unit, deadline)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(userId, title, metricType, targetValue, currentValue, unit, deadline);

  const created = db
    .prepare('SELECT * FROM goals WHERE id = ? AND user_id = ?')
    .get(result.lastInsertRowid, userId);
  res.status(201).json(created);
});

router.patch('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const existing = db.prepare('SELECT * FROM goals WHERE id = ? AND user_id = ?').get(id, userId);
  if (!existing) {
    throw new HttpError(404, 'Goal not found');
  }

  const body = req.body || {};
  const title =
    body.title !== undefined ? requireNonEmptyString(body.title, 'title') : existing.title;
  const metricType =
    body.metric_type !== undefined
      ? requireNonEmptyString(body.metric_type, 'metric_type')
      : existing.metric_type;
  const targetValue =
    body.target_value !== undefined
      ? parseNumber(body.target_value, 'target_value', { min: 0, allowZero: false })
      : existing.target_value;
  const currentValue =
    body.current_value !== undefined
      ? parseOptionalNumber(body.current_value, 'current_value', 0, { min: 0, allowZero: true })
      : existing.current_value;
  const unit =
    body.unit !== undefined ? optionalString(body.unit, '₹') : existing.unit;
  const deadline =
    body.deadline !== undefined
      ? parseIsoDate(body.deadline, 'deadline', { fallback: null })
      : existing.deadline;

  db.prepare(`
    UPDATE goals
    SET title = ?, metric_type = ?, target_value = ?, current_value = ?, unit = ?, deadline = ?
    WHERE id = ? AND user_id = ?
  `).run(title, metricType, targetValue, currentValue, unit, deadline, id, userId);

  const updated = db.prepare('SELECT * FROM goals WHERE id = ? AND user_id = ?').get(id, userId);
  res.json(updated);
});

router.delete('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const result = db.prepare('DELETE FROM goals WHERE id = ? AND user_id = ?').run(id, userId);
  if (result.changes === 0) {
    throw new HttpError(404, 'Goal not found');
  }
  res.json({ deleted: true, id });
});

export default router;
