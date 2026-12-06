export const VALID_TX_TYPES = new Set(['revenue', 'expense']);
export const VALID_PAYMENT_DIRS = new Set(['receive', 'pay']);
export const VALID_PRIORITIES = new Set(['low', 'medium', 'high']);
export const VALID_TASK_STATUSES = new Set(['todo', 'in_progress', 'done']);
export const VALID_OWNER_STATUSES = new Set(['active', 'silent']);
export const VALID_DECISION_STATUSES = new Set(['pending', 'approved', 'done']);

export const EMPLOYMENT_TYPE_MAP = new Map([
  ['full time', 'Full Time'],
  ['full-time', 'Full Time'],
  ['part time', 'Part Time'],
  ['part-time', 'Part Time'],
  ['contract', 'Contract'],
]);

export const EMPLOYEE_STATUS_MAP = new Map([
  ['active', 'Active'],
  ['on leave', 'On Leave'],
  ['exited', 'Exited'],
]);

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function localIsoDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseId(raw) {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw new HttpError(400, 'Invalid numeric ID');
  }
  return num;
}

export function requireNonEmptyString(value, field) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(400, `${field} is required and must be a non-empty string`);
  }
  return value.trim();
}

export function optionalString(value, fallback = null) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }
  if (typeof value !== 'string') {
    throw new HttpError(400, 'Expected a string value');
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

export function parseIsoDate(value, field, { required = false, fallback = null } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) {
      throw new HttpError(400, `${field} is required in YYYY-MM-DD format`);
    }
    return fallback;
  }
  if (typeof value !== 'string') {
    throw new HttpError(400, `${field} must be a date string in YYYY-MM-DD format`);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    if (required) throw new HttpError(400, `${field} is required in YYYY-MM-DD format`);
    return fallback;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    throw new HttpError(400, `${field} must be in YYYY-MM-DD format`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() + 1 !== month ||
    dt.getUTCDate() !== day
  ) {
    throw new HttpError(400, `${field} is not a valid calendar date`);
  }
  return trimmed;
}

export function parseNumber(value, field, { min = 0, max = Infinity, allowZero = true } = {}) {
  if (value === undefined || value === null || value === '' || typeof value === 'boolean') {
    throw new HttpError(400, `${field} must be a valid number`);
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new HttpError(400, `${field} must be a finite number`);
  }
  if (allowZero ? num < min : num <= min) {
    const comparator = allowZero ? `>= ${min}` : `> ${min}`;
    throw new HttpError(400, `${field} must be ${comparator}`);
  }
  if (num > max) {
    throw new HttpError(400, `${field} must be <= ${max}`);
  }
  return num;
}

export function parseOptionalNumber(value, field, defaultValue, opts = {}) {
  if (value === undefined || value === null || value === '') {
    return defaultValue;
  }
  return parseNumber(value, field, opts);
}

export function validateTransaction(input) {
  if (!input || typeof input !== 'object') {
    throw new HttpError(400, 'Transaction payload must be an object');
  }
  const date = parseIsoDate(input.date, 'date', { required: true });
  const type = typeof input.type === 'string' ? input.type.trim().toLowerCase() : '';
  if (!VALID_TX_TYPES.has(type)) {
    throw new HttpError(400, "type must be 'revenue' or 'expense'");
  }
  const category = requireNonEmptyString(input.category, 'category');
  const description = requireNonEmptyString(input.description, 'description');
  const amount = parseNumber(input.amount, 'amount', { min: 0, allowZero: false });
  const channel = optionalString(input.channel, 'Direct');
  const department = optionalString(input.department, 'Company Wide');
  const paymentMode = optionalString(input.payment_mode, 'Bank Transfer');
  const referenceNo = optionalString(input.reference_no, '');
  const gstRate = parseOptionalNumber(input.gst_rate, 'gst_rate', 0, {
    min: 0,
    max: 28,
    allowZero: true,
  });
  const gstAmount =
    input.gst_amount !== undefined && input.gst_amount !== null && input.gst_amount !== ''
      ? parseNumber(input.gst_amount, 'gst_amount', { min: 0, max: amount, allowZero: true })
      : Math.round(((amount * gstRate) / (100 + gstRate)) * 100) / 100;

  return {
    date,
    type,
    category,
    description,
    amount,
    channel,
    department,
    payment_mode: paymentMode,
    reference_no: referenceNo,
    gst_rate: gstRate,
    gst_amount: gstAmount,
  };
}
