import crypto from 'node:crypto';
import express from 'express';
import { db, withTransaction } from '../db.js';
import { HttpError, optionalString, requireNonEmptyString } from '../validation.js';

const router = express.Router();

const SESSION_DAYS = 30;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(raw) {
  const email = requireNonEmptyString(raw, 'Email').toLowerCase();
  if (!EMAIL_RE.test(email)) {
    throw new HttpError(400, 'Please enter a valid email address.');
  }
  return email;
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password, salt, expectedHash) {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    full_name: row.full_name,
    business_name: row.business_name || '',
    phone: row.phone || '',
    industry: row.industry || '',
    city: row.city || '',
    gstin: row.gstin || '',
    email: row.email,
    role: row.role || 'Founder',
    created_at: row.created_at,
  };
}

export function extractToken(req) {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }

  const cookieHeader = req.headers.cookie || '';
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key === 'gs_session' && val) {
      return decodeURIComponent(val);
    }
  }
  return null;
}

function isHttpsRequest(req) {
  return Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https');
}

function setSessionCookie(req, res, token) {
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  const securePart = isHttpsRequest(req) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `gs_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${securePart}`
  );
}

function clearSessionCookie(req, res) {
  const securePart = isHttpsRequest(req) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `gs_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${securePart}`
  );
}

function createSessionForUser(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date().toISOString());
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    expiresAt
  );
  return { token, expiresAt };
}

export function resolveActiveSession(req) {
  const token = extractToken(req);
  if (!token) return null;

  const row = db
    .prepare(
      `SELECT s.token, s.expires_at,
              u.id, u.full_name, u.business_name, u.phone, u.industry, u.city, u.gstin, u.email, u.role, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }

  return { token, user: sanitizeUser(row) };
}

export function requireAuth(req, _res, next) {
  const active = resolveActiveSession(req);
  if (!active) {
    throw new HttpError(401, 'Please sign in to access your workspace.');
  }
  req.user = active.user;
  req.sessionToken = active.token;
  next();
}

router.post('/register', (req, res) => {
  const fullName = requireNonEmptyString(req.body?.full_name, 'Full name');
  const businessName = optionalString(req.body?.business_name, '');
  const phone = optionalString(req.body?.phone, '');
  const industry = optionalString(req.body?.industry, '');
  const city = optionalString(req.body?.city, '');
  const gstin = optionalString(req.body?.gstin, '').toUpperCase();
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const role = optionalString(req.body?.role, 'Founder') || 'Founder';

  if (password.length < 6) {
    throw new HttpError(400, 'Password must be at least 6 characters long.');
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    throw new HttpError(409, 'An account with this email already exists.');
  }

  const { salt, hash } = hashPassword(password);

  const result = withTransaction(() => {
    const inserted = db
      .prepare(
        `INSERT INTO users (full_name, business_name, phone, industry, city, gstin, email, password_salt, password_hash, role)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(fullName, businessName, phone, industry, city, gstin, email, salt, hash, role);

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(inserted.lastInsertRowid);
    const session = createSessionForUser(userRow.id);
    return { user: sanitizeUser(userRow), token: session.token };
  });

  setSessionCookie(req, res, result.token);
  res.status(201).json(result);
});

router.post('/login', (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password) {
    throw new HttpError(400, 'Password is required.');
  }

  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!userRow || !verifyPassword(password, userRow.password_salt, userRow.password_hash)) {
    throw new HttpError(401, 'Invalid email or password.');
  }

  const session = createSessionForUser(userRow.id);
  setSessionCookie(req, res, session.token);
  res.json({ user: sanitizeUser(userRow), token: session.token });
});

router.get('/me', (req, res) => {
  const active = resolveActiveSession(req);
  if (!active) {
    return res.json({ authenticated: false, user: null });
  }
  return res.json({ authenticated: true, user: active.user });
});

router.patch('/profile', requireAuth, (req, res) => {
  const fullName =
    req.body?.full_name !== undefined
      ? requireNonEmptyString(req.body.full_name, 'Full name')
      : req.user.full_name;
  const businessName =
    req.body?.business_name !== undefined
      ? optionalString(req.body.business_name, '')
      : req.user.business_name;
  const phone =
    req.body?.phone !== undefined ? optionalString(req.body.phone, '') : req.user.phone;
  const industry =
    req.body?.industry !== undefined
      ? optionalString(req.body.industry, '')
      : req.user.industry;
  const city =
    req.body?.city !== undefined ? optionalString(req.body.city, '') : req.user.city;
  const gstin =
    req.body?.gstin !== undefined
      ? optionalString(req.body.gstin, '').toUpperCase()
      : req.user.gstin;
  const role =
    req.body?.role !== undefined
      ? optionalString(req.body.role, 'Founder') || 'Founder'
      : req.user.role;

  db.prepare(
    `UPDATE users
     SET full_name = ?, business_name = ?, phone = ?, industry = ?, city = ?, gstin = ?, role = ?
     WHERE id = ?`
  ).run(fullName, businessName, phone, industry, city, gstin, role, req.user.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: sanitizeUser(updated) });
});

router.post('/logout', (req, res) => {
  const token = extractToken(req);
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

export default router;
