import { Router } from 'express';
import { db, withTransaction } from '../db.js';
import {
  HttpError,
  VALID_PAYMENT_DIRS,
  localIsoDate,
  optionalString,
  parseId,
  parseIsoDate,
  parseNumber,
  requireNonEmptyString,
} from '../validation.js';

const router = Router();

router.get('/', (req, res) => {
  const userId = req.user.id;
  const today = localIsoDate();
  const rows = db
    .prepare(
      "SELECT * FROM pending_payments WHERE user_id = ? ORDER BY CASE status WHEN 'pending' THEN 1 ELSE 2 END, due_date ASC, id DESC"
    )
    .all(userId);

  let toReceiveTotal = 0;
  let toPayTotal = 0;
  let pendingCount = 0;
  let overdueCount = 0;

  const items = rows.map((item) => {
    const isOverdue =
      item.status === 'pending' && Boolean(item.due_date) && item.due_date < today;
    if (item.status === 'pending') {
      pendingCount += 1;
      if (isOverdue) overdueCount += 1;
      if (item.direction === 'receive') toReceiveTotal += Number(item.amount) || 0;
      else toPayTotal += Number(item.amount) || 0;
    }
    return { ...item, isOverdue };
  });

  res.json({
    items,
    toReceiveTotal: Math.round(toReceiveTotal * 100) / 100,
    toPayTotal: Math.round(toPayTotal * 100) / 100,
    pendingCount,
    overdueCount,
  });
});

router.post('/', (req, res) => {
  const userId = req.user.id;
  const body = req.body || {};
  const direction = requireNonEmptyString(body.direction, 'direction').toLowerCase();
  if (!VALID_PAYMENT_DIRS.has(direction)) {
    throw new HttpError(400, "direction must be 'receive' or 'pay'");
  }
  const partyName = requireNonEmptyString(body.party_name, 'party_name');
  const category = optionalString(
    body.category,
    direction === 'receive' ? 'Product Sales' : 'Operations'
  );
  const department = optionalString(body.department, 'Company Wide');
  const description = requireNonEmptyString(body.description, 'description');
  const amount = parseNumber(body.amount, 'amount', { min: 0, allowZero: false });
  const dueDate = parseIsoDate(body.due_date, 'due_date', { fallback: null });

  const result = db
    .prepare(`
      INSERT INTO pending_payments (user_id, direction, party_name, category, department, description, amount, due_date, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `)
    .run(userId, direction, partyName, category, department, description, amount, dueDate);

  const created = db
    .prepare('SELECT * FROM pending_payments WHERE id = ? AND user_id = ?')
    .get(result.lastInsertRowid, userId);
  res.status(201).json(created);
});

router.post('/:id/mark-paid', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const existing = db
    .prepare('SELECT * FROM pending_payments WHERE id = ? AND user_id = ?')
    .get(id, userId);
  if (!existing) {
    throw new HttpError(404, 'Payment record not found');
  }
  if (existing.status === 'paid') {
    return res.json({ alreadyPaid: true, payment: existing });
  }

  const today = localIsoDate();
  const txType = existing.direction === 'receive' ? 'revenue' : 'expense';
  const note = `${existing.party_name}: ${existing.description}`;
  const department = existing.department || 'Company Wide';

  const createdTx = withTransaction(() => {
    db.prepare("UPDATE pending_payments SET status = 'paid' WHERE id = ? AND user_id = ?").run(
      id,
      userId
    );
    const txRes = db
      .prepare(`
        INSERT INTO transactions (user_id, date, type, category, description, amount, channel, department, payment_mode)
        VALUES (?, ?, ?, ?, ?, ?, 'Direct', ?, 'Bank Transfer')
      `)
      .run(userId, today, txType, existing.category, note, existing.amount, department);
    return db
      .prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?')
      .get(txRes.lastInsertRowid, userId);
  });

  const updated = db
    .prepare('SELECT * FROM pending_payments WHERE id = ? AND user_id = ?')
    .get(id, userId);
  return res.json({ payment: updated, transaction: createdTx });
});

router.delete('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const result = db
    .prepare('DELETE FROM pending_payments WHERE id = ? AND user_id = ?')
    .run(id, userId);
  if (result.changes === 0) {
    throw new HttpError(404, 'Payment record not found');
  }
  res.json({ deleted: true, id });
});

export default router;
