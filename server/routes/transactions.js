import { Router } from 'express';
import { getDepartmentsSummary, getFinancialSummary } from '../analytics.js';
import { db, withTransaction } from '../db.js';
import {
  HttpError,
  VALID_TX_TYPES,
  parseId,
  validateTransaction,
} from '../validation.js';

const router = Router();

router.get('/', (req, res) => {
  const userId = req.user.id;
  const { type, q, department } = req.query;
  const conditions = ['user_id = ?'];
  const params = [userId];

  if (typeof type === 'string' && type.trim() !== '') {
    const normalizedType = type.trim().toLowerCase();
    if (!VALID_TX_TYPES.has(normalizedType)) {
      throw new HttpError(400, "type filter must be 'revenue' or 'expense'");
    }
    conditions.push('type = ?');
    params.push(normalizedType);
  }

  if (typeof department === 'string' && department.trim() !== '' && department !== 'all') {
    conditions.push('LOWER(TRIM(department)) = LOWER(?)');
    params.push(department.trim());
  }

  if (typeof q === 'string' && q.trim() !== '') {
    const pattern = `%${q.trim()}%`;
    conditions.push(
      '(category LIKE ? OR description LIKE ? OR channel LIKE ? OR department LIKE ? OR reference_no LIKE ?)'
    );
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const rows = db
    .prepare(`SELECT * FROM transactions ${whereClause} ORDER BY date DESC, id DESC`)
    .all(...params);

  res.json(rows);
});

router.get('/summary', (req, res) => {
  const userId = req.user.id;
  const financials = getFinancialSummary(userId);
  const deptData = getDepartmentsSummary(userId);
  res.json({
    financials,
    departmentBreakdown: deptData.financialBreakdown,
  });
});

router.post('/', (req, res) => {
  const userId = req.user.id;
  const tx = validateTransaction(req.body);
  const result = db
    .prepare(`
      INSERT INTO transactions (user_id, date, type, category, description, amount, channel, department, payment_mode, reference_no, gst_rate, gst_amount)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      userId,
      tx.date,
      tx.type,
      tx.category,
      tx.description,
      tx.amount,
      tx.channel,
      tx.department,
      tx.payment_mode,
      tx.reference_no,
      tx.gst_rate,
      tx.gst_amount
    );

  const created = db
    .prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?')
    .get(result.lastInsertRowid, userId);
  res.status(201).json(created);
});

router.post('/import', (req, res) => {
  const userId = req.user.id;
  const rows = req.body?.rows;
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpError(400, 'rows must be a non-empty array');
  }

  const validated = rows.map((row, idx) => {
    try {
      return validateTransaction(row);
    } catch (err) {
      throw new HttpError(400, `Row ${idx + 1}: ${err.message}`);
    }
  });

  const insertStmt = db.prepare(`
    INSERT INTO transactions (user_id, date, type, category, description, amount, channel, department, payment_mode, reference_no, gst_rate, gst_amount)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  withTransaction(() => {
    for (const tx of validated) {
      insertStmt.run(
        userId,
        tx.date,
        tx.type,
        tx.category,
        tx.description,
        tx.amount,
        tx.channel,
        tx.department,
        tx.payment_mode,
        tx.reference_no,
        tx.gst_rate,
        tx.gst_amount
      );
    }
  });

  res.status(201).json({ inserted: validated.length });
});

router.patch('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const existing = db
    .prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?')
    .get(id, userId);
  if (!existing) {
    throw new HttpError(404, 'Transaction not found');
  }

  const merged = {
    ...existing,
    ...(req.body || {}),
  };
  // Recalculate GST automatically if gst_amount was not explicitly overridden in the patch
  if (req.body?.gst_amount === undefined) {
    delete merged.gst_amount;
  }
  const tx = validateTransaction(merged);

  db.prepare(`
    UPDATE transactions
    SET date = ?, type = ?, category = ?, description = ?, amount = ?, channel = ?, department = ?, payment_mode = ?, reference_no = ?, gst_rate = ?, gst_amount = ?
    WHERE id = ? AND user_id = ?
  `).run(
    tx.date,
    tx.type,
    tx.category,
    tx.description,
    tx.amount,
    tx.channel,
    tx.department,
    tx.payment_mode,
    tx.reference_no,
    tx.gst_rate,
    tx.gst_amount,
    id,
    userId
  );

  const updated = db
    .prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?')
    .get(id, userId);
  res.json(updated);
});

router.delete('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const result = db.prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?').run(id, userId);
  if (result.changes === 0) {
    throw new HttpError(404, 'Transaction not found');
  }
  res.json({ deleted: true, id });
});

export default router;
