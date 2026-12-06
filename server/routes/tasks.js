import { Router } from 'express';
import { db } from '../db.js';
import {
  HttpError,
  VALID_PRIORITIES,
  VALID_TASK_STATUSES,
  optionalString,
  parseId,
  parseIsoDate,
  parseOptionalNumber,
  requireNonEmptyString,
} from '../validation.js';

const router = Router();

router.get('/', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM tasks WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);
  res.json(rows);
});

router.post('/', (req, res) => {
  const userId = req.user.id;
  const body = req.body || {};
  const title = requireNonEmptyString(body.title, 'title');
  const assignee = requireNonEmptyString(body.assignee, 'assignee');
  const department = optionalString(body.department, 'General');
  const priority = optionalString(body.priority, 'medium').toLowerCase();
  if (!VALID_PRIORITIES.has(priority)) {
    throw new HttpError(400, "priority must be 'low', 'medium', or 'high'");
  }
  const status = optionalString(body.status, 'todo').toLowerCase();
  if (!VALID_TASK_STATUSES.has(status)) {
    throw new HttpError(400, "status must be 'todo', 'in_progress', or 'done'");
  }
  const dueDate = parseIsoDate(body.due_date, 'due_date', { fallback: null });
  const estimatedHours = parseOptionalNumber(body.estimated_hours, 'estimated_hours', 2, {
    min: 0,
    allowZero: true,
  });

  const result = db
    .prepare(`
      INSERT INTO tasks (user_id, title, assignee, department, priority, status, due_date, estimated_hours)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(userId, title, assignee, department, priority, status, dueDate, estimatedHours);

  const created = db
    .prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?')
    .get(result.lastInsertRowid, userId);
  res.status(201).json(created);
});

router.patch('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(id, userId);
  if (!existing) {
    throw new HttpError(404, 'Task not found');
  }

  const body = req.body || {};
  const title =
    body.title !== undefined ? requireNonEmptyString(body.title, 'title') : existing.title;
  const assignee =
    body.assignee !== undefined
      ? requireNonEmptyString(body.assignee, 'assignee')
      : existing.assignee;
  const department =
    body.department !== undefined
      ? optionalString(body.department, existing.department)
      : existing.department;

  let priority = existing.priority;
  if (body.priority !== undefined) {
    priority = requireNonEmptyString(body.priority, 'priority').toLowerCase();
    if (!VALID_PRIORITIES.has(priority)) {
      throw new HttpError(400, "priority must be 'low', 'medium', or 'high'");
    }
  }

  let status = existing.status;
  if (body.status !== undefined) {
    status = requireNonEmptyString(body.status, 'status').toLowerCase();
    if (!VALID_TASK_STATUSES.has(status)) {
      throw new HttpError(400, "status must be 'todo', 'in_progress', or 'done'");
    }
  }

  const dueDate =
    body.due_date !== undefined
      ? parseIsoDate(body.due_date, 'due_date', { fallback: null })
      : existing.due_date;
  const estimatedHours =
    body.estimated_hours !== undefined
      ? parseOptionalNumber(body.estimated_hours, 'estimated_hours', 2, {
          min: 0,
          allowZero: true,
        })
      : existing.estimated_hours;

  db.prepare(`
    UPDATE tasks
    SET title = ?, assignee = ?, department = ?, priority = ?, status = ?, due_date = ?, estimated_hours = ?
    WHERE id = ? AND user_id = ?
  `).run(title, assignee, department, priority, status, dueDate, estimatedHours, id, userId);

  const updated = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(id, userId);
  res.json(updated);
});

router.delete('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const result = db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(id, userId);
  if (result.changes === 0) {
    throw new HttpError(404, 'Task not found');
  }
  res.json({ deleted: true, id });
});

export default router;
