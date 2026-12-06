import { Router } from 'express';
import { db, withTransaction } from '../db.js';
import {
  EMPLOYEE_STATUS_MAP,
  EMPLOYMENT_TYPE_MAP,
  HttpError,
  localIsoDate,
  optionalString,
  parseId,
  parseIsoDate,
  parseOptionalNumber,
  requireNonEmptyString,
} from '../validation.js';

const router = Router();

router.get('/', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM team_members WHERE user_id = ? ORDER BY id ASC')
    .all(req.user.id);
  res.json(rows);
});

router.post('/', (req, res) => {
  const userId = req.user.id;
  const body = req.body || {};
  const name = requireNonEmptyString(body.name, 'name');
  const role = requireNonEmptyString(body.role, 'role');
  const department = optionalString(body.department, 'General');

  const rawEmpType = optionalString(body.employment_type, 'Full Time').toLowerCase();
  const employmentType = EMPLOYMENT_TYPE_MAP.get(rawEmpType);
  if (!employmentType) {
    throw new HttpError(400, "employment_type must be 'Full Time', 'Part Time', or 'Contract'");
  }

  const monthlySalary = parseOptionalNumber(body.monthly_salary, 'monthly_salary', 0, {
    min: 0,
    allowZero: true,
  });
  const joiningDate = parseIsoDate(body.joining_date, 'joining_date', { fallback: '' });

  const rawStatus = optionalString(body.status, 'Active').toLowerCase();
  const status = EMPLOYEE_STATUS_MAP.get(rawStatus);
  if (!status) {
    throw new HttpError(400, "status must be 'Active', 'On Leave', or 'Exited'");
  }

  const weeklyCapacity = parseOptionalNumber(
    body.weekly_capacity_hours,
    'weekly_capacity_hours',
    40,
    { min: 0, allowZero: false }
  );
  const hoursLogged = parseOptionalNumber(body.hours_logged, 'hours_logged', 0, {
    min: 0,
    allowZero: true,
  });
  const trainingHours = parseOptionalNumber(body.training_hours, 'training_hours', 0, {
    min: 0,
    allowZero: true,
  });

  try {
    const result = db
      .prepare(`
        INSERT INTO team_members (user_id, name, role, department, employment_type, monthly_salary, joining_date, status, weekly_capacity_hours, hours_logged, training_hours)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        userId,
        name,
        role,
        department,
        employmentType,
        monthlySalary,
        joiningDate,
        status,
        weeklyCapacity,
        hoursLogged,
        trainingHours
      );

    const created = db
      .prepare('SELECT * FROM team_members WHERE id = ? AND user_id = ?')
      .get(result.lastInsertRowid, userId);
    res.status(201).json(created);
  } catch (err) {
    if (String(err.message).includes('UNIQUE constraint failed')) {
      throw new HttpError(409, 'An employee with this name already exists');
    }
    throw err;
  }
});

router.patch('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const existing = db
    .prepare('SELECT * FROM team_members WHERE id = ? AND user_id = ?')
    .get(id, userId);
  if (!existing) {
    throw new HttpError(404, 'Employee not found');
  }

  const body = req.body || {};
  const name =
    body.name !== undefined ? requireNonEmptyString(body.name, 'name') : existing.name;
  const role =
    body.role !== undefined ? requireNonEmptyString(body.role, 'role') : existing.role;
  const department =
    body.department !== undefined
      ? optionalString(body.department, existing.department || 'General')
      : existing.department || 'General';

  let employmentType = existing.employment_type || 'Full Time';
  if (body.employment_type !== undefined) {
    const mapped = EMPLOYMENT_TYPE_MAP.get(
      requireNonEmptyString(body.employment_type, 'employment_type').toLowerCase()
    );
    if (!mapped) {
      throw new HttpError(400, "employment_type must be 'Full Time', 'Part Time', or 'Contract'");
    }
    employmentType = mapped;
  }

  const monthlySalary =
    body.monthly_salary !== undefined
      ? parseOptionalNumber(body.monthly_salary, 'monthly_salary', 0, {
          min: 0,
          allowZero: true,
        })
      : existing.monthly_salary || 0;
  const joiningDate =
    body.joining_date !== undefined
      ? parseIsoDate(body.joining_date, 'joining_date', { fallback: '' })
      : existing.joining_date || '';

  let status = existing.status || 'Active';
  if (body.status !== undefined) {
    const mapped = EMPLOYEE_STATUS_MAP.get(
      requireNonEmptyString(body.status, 'status').toLowerCase()
    );
    if (!mapped) {
      throw new HttpError(400, "status must be 'Active', 'On Leave', or 'Exited'");
    }
    status = mapped;
  }

  const weeklyCapacity =
    body.weekly_capacity_hours !== undefined
      ? parseOptionalNumber(body.weekly_capacity_hours, 'weekly_capacity_hours', 40, {
          min: 0,
          allowZero: false,
        })
      : existing.weekly_capacity_hours;
  const hoursLogged =
    body.hours_logged !== undefined
      ? parseOptionalNumber(body.hours_logged, 'hours_logged', 0, { min: 0, allowZero: true })
      : existing.hours_logged;
  const trainingHours =
    body.training_hours !== undefined
      ? parseOptionalNumber(body.training_hours, 'training_hours', 0, { min: 0, allowZero: true })
      : existing.training_hours;

  try {
    db.prepare(`
      UPDATE team_members
      SET name = ?, role = ?, department = ?, employment_type = ?, monthly_salary = ?, joining_date = ?, status = ?, weekly_capacity_hours = ?, hours_logged = ?, training_hours = ?
      WHERE id = ? AND user_id = ?
    `).run(
      name,
      role,
      department,
      employmentType,
      monthlySalary,
      joiningDate,
      status,
      weeklyCapacity,
      hoursLogged,
      trainingHours,
      id,
      userId
    );
  } catch (err) {
    if (String(err.message).includes('UNIQUE constraint failed')) {
      throw new HttpError(409, 'An employee with this name already exists');
    }
    throw err;
  }

  const updated = db
    .prepare('SELECT * FROM team_members WHERE id = ? AND user_id = ?')
    .get(id, userId);
  res.json(updated);
});

router.post('/run-payroll', (req, res) => {
  const userId = req.user.id;
  const date = parseIsoDate(req.body?.date, 'date', { fallback: localIsoDate() });
  const monthLabel = date.slice(0, 7);

  const alreadyPosted = db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM transactions WHERE user_id = ? AND category = 'Payroll' AND description LIKE ?"
    )
    .get(userId, `Monthly payroll (${monthLabel})%`);
  if ((alreadyPosted?.cnt || 0) > 0) {
    throw new HttpError(
      409,
      `Payroll for ${monthLabel} has already been posted. Remove existing payroll entries in Money to run again.`
    );
  }

  const rows = db
    .prepare(`
      SELECT
        COALESCE(NULLIF(TRIM(department), ''), 'General') AS department,
        COUNT(*) AS headcount,
        SUM(monthly_salary) AS totalSalary
      FROM team_members
      WHERE user_id = ? AND status = 'Active' AND monthly_salary > 0
      GROUP BY LOWER(COALESCE(NULLIF(TRIM(department), ''), 'General'))
    `)
    .all(userId);

  if (rows.length === 0) {
    throw new HttpError(400, 'No active employees with a monthly salary > ₹0 found');
  }

  const insertTx = db.prepare(`
    INSERT INTO transactions (user_id, date, type, category, description, amount, channel, department, payment_mode)
    VALUES (?, ?, 'expense', 'Payroll', ?, ?, 'Direct', ?, 'Bank Transfer')
  `);

  let totalPosted = 0;
  withTransaction(() => {
    for (const r of rows) {
      const amt = Math.round((Number(r.totalSalary) || 0) * 100) / 100;
      totalPosted += amt;
      insertTx.run(
        userId,
        date,
        `Monthly payroll (${monthLabel}) for ${r.headcount} employee(s)`,
        amt,
        r.department
      );
    }
  });

  res.status(201).json({
    postedEntries: rows.length,
    totalPosted: Math.round(totalPosted * 100) / 100,
    month: monthLabel,
  });
});

router.delete('/:id', (req, res) => {
  const userId = req.user.id;
  const id = parseId(req.params.id);
  const result = db
    .prepare('DELETE FROM team_members WHERE id = ? AND user_id = ?')
    .run(id, userId);
  if (result.changes === 0) {
    throw new HttpError(404, 'Employee not found');
  }
  res.json({ deleted: true, id });
});

export default router;
