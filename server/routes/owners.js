import { Router } from 'express';
import { getOwnersSummary } from '../analytics.js';
import { db, withTransaction } from '../db.js';
import {
  HttpError,
  VALID_OWNER_STATUSES,
  optionalString,
  parseId,
  parseOptionalNumber,
  requireNonEmptyString,
} from '../validation.js';

const router = Router();

router.get('/', (req, res) => {
  res.json(getOwnersSummary(req.user.id));
});

router.post('/', (req, res) => {
  const userId = req.user.id;
  const body = req.body || {};
  const name = requireNonEmptyString(body.name, 'name');
  const role = optionalString(body.role, 'Founder');
  const capitalInvested = parseOptionalNumber(body.capital_invested, 'capital_invested', 0, {
    min: 0,
    allowZero: true,
  });
  const equityPct = parseOptionalNumber(body.equity_pct, 'equity_pct', 0, {
    min: 0,
    max: 100,
    allowZero: true,
  });
  const monthlyDraw = parseOptionalNumber(body.monthly_draw, 'monthly_draw', 0, {
    min: 0,
    allowZero: true,
  });
  const status = optionalString(body.status, 'active').toLowerCase();
  if (!VALID_OWNER_STATUSES.has(status)) {
    throw new HttpError(400, "status must be 'active' or 'silent'");
  }

  try {
    const result = db
      .prepare(`
        INSERT INTO owners (user_id, name, role, capital_invested, equity_pct, monthly_draw, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(userId, name, role, capitalInvested, equityPct, monthlyDraw, status);

    const created = db
      .prepare('SELECT * FROM owners WHERE id = ? AND user_id = ?')
      .get(result.lastInsertRowid, userId);
    res.status(201).json(created);
  } catch (err) {
    if (String(err.message).includes('UNIQUE constraint failed')) {
      throw new HttpError(409, 'An owner with this name already exists');
    }
    throw err;
  }
});

router.patch('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const existing = db.prepare('SELECT * FROM owners WHERE id = ? AND user_id = ?').get(id, userId);
  if (!existing) {
    throw new HttpError(404, 'Owner not found');
  }

  const body = req.body || {};
  const name =
    body.name !== undefined ? requireNonEmptyString(body.name, 'name') : existing.name;
  const role =
    body.role !== undefined ? optionalString(body.role, 'Founder') : existing.role;
  const capitalInvested =
    body.capital_invested !== undefined
      ? parseOptionalNumber(body.capital_invested, 'capital_invested', 0, {
          min: 0,
          allowZero: true,
        })
      : existing.capital_invested;
  const equityPct =
    body.equity_pct !== undefined
      ? parseOptionalNumber(body.equity_pct, 'equity_pct', 0, {
          min: 0,
          max: 100,
          allowZero: true,
        })
      : existing.equity_pct;
  const monthlyDraw =
    body.monthly_draw !== undefined
      ? parseOptionalNumber(body.monthly_draw, 'monthly_draw', 0, { min: 0, allowZero: true })
      : existing.monthly_draw;

  let status = existing.status;
  if (body.status !== undefined) {
    status = requireNonEmptyString(body.status, 'status').toLowerCase();
    if (!VALID_OWNER_STATUSES.has(status)) {
      throw new HttpError(400, "status must be 'active' or 'silent'");
    }
  }

  try {
    db.prepare(`
      UPDATE owners
      SET name = ?, role = ?, capital_invested = ?, equity_pct = ?, monthly_draw = ?, status = ?
      WHERE id = ? AND user_id = ?
    `).run(name, role, capitalInvested, equityPct, monthlyDraw, status, id, userId);
  } catch (err) {
    if (String(err.message).includes('UNIQUE constraint failed')) {
      throw new HttpError(409, 'An owner with this name already exists');
    }
    throw err;
  }

  const updated = db.prepare('SELECT * FROM owners WHERE id = ? AND user_id = ?').get(id, userId);
  res.json(updated);
});

router.post('/auto-split', (req, res) => {
  const userId = req.user.id;
  const owners = db
    .prepare('SELECT * FROM owners WHERE user_id = ? ORDER BY id ASC')
    .all(userId);
  if (owners.length === 0) {
    throw new HttpError(400, 'Add at least one owner before splitting equity');
  }

  const totalCapital = owners.reduce((sum, o) => sum + (Number(o.capital_invested) || 0), 0);
  const updateStmt = db.prepare('UPDATE owners SET equity_pct = ? WHERE id = ? AND user_id = ?');

  const basisPoints = owners.map((o) => {
    if (totalCapital > 0) {
      return Math.floor(((Number(o.capital_invested) || 0) / totalCapital) * 10000);
    }
    return Math.floor(10000 / owners.length);
  });

  let remainder = 10000 - basisPoints.reduce((a, b) => a + b, 0);
  const sortedIdx = owners
    .map((o, idx) => ({ idx, cap: Number(o.capital_invested) || 0 }))
    .filter((item) => totalCapital === 0 || item.cap > 0)
    .sort((a, b) => b.cap - a.cap);

  let cursor = 0;
  while (remainder > 0 && sortedIdx.length > 0) {
    basisPoints[sortedIdx[cursor % sortedIdx.length].idx] += 1;
    remainder -= 1;
    cursor += 1;
  }

  withTransaction(() => {
    owners.forEach((owner, idx) => {
      updateStmt.run(basisPoints[idx] / 100, owner.id, userId);
    });
  });

  res.json(getOwnersSummary(userId));
});

router.post('/equal-split', (req, res) => {
  const userId = req.user.id;
  const owners = db
    .prepare('SELECT * FROM owners WHERE user_id = ? ORDER BY id ASC')
    .all(userId);
  if (owners.length === 0) {
    throw new HttpError(400, 'Add at least one owner before splitting equity');
  }

  const baseBp = Math.floor(10000 / owners.length);
  let remainder = 10000 - baseBp * owners.length;
  const updateStmt = db.prepare('UPDATE owners SET equity_pct = ? WHERE id = ? AND user_id = ?');

  withTransaction(() => {
    owners.forEach((owner) => {
      const bp = baseBp + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
      updateStmt.run(bp / 100, owner.id, userId);
    });
  });

  res.json(getOwnersSummary(userId));
});

router.delete('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const result = db.prepare('DELETE FROM owners WHERE id = ? AND user_id = ?').run(id, userId);
  if (result.changes === 0) {
    throw new HttpError(404, 'Owner not found');
  }
  res.json({ deleted: true, id });
});

export default router;
