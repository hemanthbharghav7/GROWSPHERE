import { Router } from 'express';
import { getDepartmentsSummary } from '../analytics.js';
import { db, withTransaction } from '../db.js';
import {
  HttpError,
  optionalString,
  parseId,
  parseOptionalNumber,
  requireNonEmptyString,
} from '../validation.js';

const router = Router();

router.get('/', (req, res) => {
  res.json(getDepartmentsSummary(req.user.id));
});

router.post('/', (req, res) => {
  const userId = req.user.id;
  const body = req.body || {};
  const name = requireNonEmptyString(body.name, 'name');
  const headName = optionalString(body.head_name, '');
  const monthlyBudget = parseOptionalNumber(body.monthly_budget, 'monthly_budget', 0, {
    min: 0,
    allowZero: true,
  });
  const description = optionalString(body.description, '');

  const dup = db
    .prepare('SELECT id FROM departments WHERE user_id = ? AND LOWER(TRIM(name)) = LOWER(?)')
    .get(userId, name);
  if (dup) {
    throw new HttpError(409, 'A department with this name already exists');
  }

  const result = db
    .prepare(`
      INSERT INTO departments (user_id, name, head_name, monthly_budget, description)
      VALUES (?, ?, ?, ?, ?)
    `)
    .run(userId, name, headName, monthlyBudget, description);

  const created = db
    .prepare('SELECT * FROM departments WHERE id = ? AND user_id = ?')
    .get(result.lastInsertRowid, userId);
  res.status(201).json(created);
});

router.patch('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const existing = db
    .prepare('SELECT * FROM departments WHERE id = ? AND user_id = ?')
    .get(id, userId);
  if (!existing) {
    throw new HttpError(404, 'Department not found');
  }

  const body = req.body || {};
  const name =
    body.name !== undefined ? requireNonEmptyString(body.name, 'name') : existing.name;
  const headName =
    body.head_name !== undefined
      ? optionalString(body.head_name, '')
      : existing.head_name;
  const monthlyBudget =
    body.monthly_budget !== undefined
      ? parseOptionalNumber(body.monthly_budget, 'monthly_budget', 0, {
          min: 0,
          allowZero: true,
        })
      : existing.monthly_budget;
  const description =
    body.description !== undefined
      ? optionalString(body.description, '')
      : existing.description;

  const dup = db
    .prepare(
      'SELECT id FROM departments WHERE user_id = ? AND LOWER(TRIM(name)) = LOWER(?) AND id != ?'
    )
    .get(userId, name, id);
  if (dup) {
    throw new HttpError(409, 'A department with this name already exists');
  }

  withTransaction(() => {
    db.prepare(`
      UPDATE departments
      SET name = ?, head_name = ?, monthly_budget = ?, description = ?
      WHERE id = ? AND user_id = ?
    `).run(name, headName, monthlyBudget, description, id, userId);

    if (name !== existing.name) {
      db.prepare(
        'UPDATE team_members SET department = ? WHERE user_id = ? AND LOWER(TRIM(department)) = LOWER(?)'
      ).run(name, userId, existing.name);
      db.prepare(
        'UPDATE tasks SET department = ? WHERE user_id = ? AND LOWER(TRIM(department)) = LOWER(?)'
      ).run(name, userId, existing.name);
      db.prepare(
        'UPDATE transactions SET department = ? WHERE user_id = ? AND LOWER(TRIM(department)) = LOWER(?)'
      ).run(name, userId, existing.name);
      db.prepare(
        'UPDATE pending_payments SET department = ? WHERE user_id = ? AND LOWER(TRIM(department)) = LOWER(?)'
      ).run(name, userId, existing.name);
    }
  });

  const updated = db
    .prepare('SELECT * FROM departments WHERE id = ? AND user_id = ?')
    .get(id, userId);
  res.json(updated);
});

router.delete('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const existing = db
    .prepare('SELECT * FROM departments WHERE id = ? AND user_id = ?')
    .get(id, userId);
  if (!existing) {
    throw new HttpError(404, 'Department not found');
  }

  withTransaction(() => {
    db.prepare(
      "UPDATE team_members SET department = 'General' WHERE user_id = ? AND LOWER(TRIM(department)) = LOWER(?)"
    ).run(userId, existing.name);
    db.prepare(
      "UPDATE tasks SET department = 'General' WHERE user_id = ? AND LOWER(TRIM(department)) = LOWER(?)"
    ).run(userId, existing.name);
    db.prepare(
      "UPDATE transactions SET department = 'Company Wide' WHERE user_id = ? AND LOWER(TRIM(department)) = LOWER(?)"
    ).run(userId, existing.name);
    db.prepare(
      "UPDATE pending_payments SET department = 'Company Wide' WHERE user_id = ? AND LOWER(TRIM(department)) = LOWER(?)"
    ).run(userId, existing.name);
    db.prepare('DELETE FROM departments WHERE id = ? AND user_id = ?').run(id, userId);
  });

  res.json({ deleted: true, id });
});

export default router;
