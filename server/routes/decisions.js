import { Router } from 'express';
import { getDecisionsSummary } from '../analytics.js';
import { db } from '../db.js';
import {
  HttpError,
  VALID_DECISION_STATUSES,
  localIsoDate,
  optionalString,
  parseId,
  parseIsoDate,
  requireNonEmptyString,
} from '../validation.js';

const router = Router();

router.get('/', (req, res) => {
  res.json(getDecisionsSummary(req.user.id));
});

router.post('/', (req, res) => {
  const userId = req.user.id;
  const body = req.body || {};
  const title = requireNonEmptyString(body.title, 'title');
  const category = optionalString(body.category, 'Operations');
  const proposedBy = requireNonEmptyString(body.proposed_by, 'proposed_by');
  const expectedImpact = optionalString(body.expected_impact, '');
  const status = optionalString(body.status, 'pending').toLowerCase();
  if (!VALID_DECISION_STATUSES.has(status)) {
    throw new HttpError(400, "status must be 'pending', 'approved', or 'done'");
  }
  const decisionDate = parseIsoDate(body.decision_date, 'decision_date', {
    fallback: localIsoDate(),
  });

  const result = db
    .prepare(`
      INSERT INTO decisions (user_id, title, category, proposed_by, expected_impact, status, decision_date)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(userId, title, category, proposedBy, expectedImpact, status, decisionDate);

  const created = db
    .prepare('SELECT * FROM decisions WHERE id = ? AND user_id = ?')
    .get(result.lastInsertRowid, userId);
  res.status(201).json(created);
});

router.patch('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const existing = db
    .prepare('SELECT * FROM decisions WHERE id = ? AND user_id = ?')
    .get(id, userId);
  if (!existing) {
    throw new HttpError(404, 'Decision not found');
  }

  const body = req.body || {};
  const title =
    body.title !== undefined ? requireNonEmptyString(body.title, 'title') : existing.title;
  const category =
    body.category !== undefined
      ? optionalString(body.category, existing.category)
      : existing.category;
  const proposedBy =
    body.proposed_by !== undefined
      ? requireNonEmptyString(body.proposed_by, 'proposed_by')
      : existing.proposed_by;
  const expectedImpact =
    body.expected_impact !== undefined
      ? optionalString(body.expected_impact, '')
      : existing.expected_impact;
  const decisionDate =
    body.decision_date !== undefined
      ? parseIsoDate(body.decision_date, 'decision_date', { fallback: existing.decision_date })
      : existing.decision_date;

  let status = existing.status;
  if (body.status !== undefined) {
    status = requireNonEmptyString(body.status, 'status').toLowerCase();
    if (!VALID_DECISION_STATUSES.has(status)) {
      throw new HttpError(400, "status must be 'pending', 'approved', or 'done'");
    }
  }

  db.prepare(`
    UPDATE decisions
    SET title = ?, category = ?, proposed_by = ?, expected_impact = ?, status = ?, decision_date = ?
    WHERE id = ? AND user_id = ?
  `).run(title, category, proposedBy, expectedImpact, status, decisionDate, id, userId);

  const updated = db
    .prepare('SELECT * FROM decisions WHERE id = ? AND user_id = ?')
    .get(id, userId);
  res.json(updated);
});

router.delete('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const result = db.prepare('DELETE FROM decisions WHERE id = ? AND user_id = ?').run(id, userId);
  if (result.changes === 0) {
    throw new HttpError(404, 'Decision not found');
  }
  res.json({ deleted: true, id });
});

export default router;
