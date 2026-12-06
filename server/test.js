import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

process.env.DB_PATH = ':memory:';

const { createApp } = await import('./index.js');
const { clearAllData, clearAuthData } = await import('./db.js');
const { localIsoDate } = await import('./validation.js');

let server;
let baseUrl;

async function req(path, options = {}) {
  const { headers, ...rest } = options;
  const res = await fetch(`${baseUrl}${path}`, {
    ...rest,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-JSON response
  }
  return { status: res.status, headers: res.headers, json, text };
}

async function createAuthedUser(email = 'founder@growsphere.in', name = 'Aarav Shah', business = 'Shah Enterprises') {
  const res = await req('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      full_name: name,
      business_name: business,
      phone: '9876543210',
      city: 'Bengaluru',
      industry: 'Retail',
      gstin: '29ABCDE1234F1Z5',
      email,
      password: 'password123',
      role: 'Founder',
    }),
  });
  assert.equal(res.status, 201);
  return {
    token: res.json.token,
    user: res.json.user,
    headers: { Authorization: `Bearer ${res.json.token}` },
  };
}

describe('GrowSphere Multi-Tenant Backend API Suite', () => {
  before(async () => {
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  test('requires auth for workspace routes and keeps new account empty', async () => {
    clearAllData();
    clearAuthData();

    const health = await req('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(health.json, { ok: true, status: 'ready' });

    const unauthOv = await req('/api/overview');
    assert.equal(unauthOv.status, 401);

    const { headers } = await createAuthedUser();
    const ov = await req('/api/overview', { headers });
    assert.equal(ov.status, 200);
    assert.equal(ov.json.kpis.totalRevenue, 0);
    assert.equal(ov.json.setupProgress.hasDepartments, false);
  });

  test('isolates business records strictly per registered user', async () => {
    clearAllData();
    clearAuthData();

    const userA = await createAuthedUser('usera@company.in', 'User A', 'Alpha Traders');
    const userB = await createAuthedUser('userb@company.in', 'User B', 'Beta Retail');

    const deptA = await req('/api/departments', {
      method: 'POST',
      headers: userA.headers,
      body: JSON.stringify({ name: 'Sales', monthly_budget: 100000 }),
    });
    assert.equal(deptA.status, 201);

    // User B can create a department with the exact same name without 409 collision
    const deptB = await req('/api/departments', {
      method: 'POST',
      headers: userB.headers,
      body: JSON.stringify({ name: 'Sales', monthly_budget: 50000 }),
    });
    assert.equal(deptB.status, 201);

    // User B cannot modify or see User A's department
    const forbiddenUpdate = await req(`/api/departments/${deptA.json.id}`, {
      method: 'PATCH',
      headers: userB.headers,
      body: JSON.stringify({ name: 'Hijacked' }),
    });
    assert.equal(forbiddenUpdate.status, 404);

    const listB = await req('/api/departments', { headers: userB.headers });
    assert.equal(listB.json.departments.length, 1);
    assert.equal(listB.json.departments[0].monthly_budget, 50000);
  });

  test('departments CRUD, case-insensitive conflict, rename cascade, and delete cleanup', async () => {
    clearAllData();
    clearAuthData();
    const { headers } = await createAuthedUser();

    const d1 = await req('/api/departments', {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'Sales', head_name: 'Priya Nair', monthly_budget: 100000 }),
    });
    assert.equal(d1.status, 201);

    const dup = await req('/api/departments', {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'sales' }),
    });
    assert.equal(dup.status, 409);

    await req('/api/team', {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'Ananya Verma', role: 'Lead', department: 'Sales', monthly_salary: 40000 }),
    });

    const renamed = await req(`/api/departments/${d1.json.id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ name: 'Revenue Ops' }),
    });
    assert.equal(renamed.status, 200);

    const deptOverview = await req('/api/departments', { headers });
    assert.equal(deptOverview.json.departments[0].employees.length, 1);
    assert.equal(deptOverview.json.departments[0].employees[0].name, 'Ananya Verma');

    const teamList = await req('/api/team', { headers });
    assert.equal(teamList.json[0].department, 'Revenue Ops');

    const del = await req(`/api/departments/${d1.json.id}`, { method: 'DELETE', headers });
    assert.equal(del.status, 200);

    const deptAfterDel = await req('/api/departments', { headers });
    assert.equal(deptAfterDel.json.unassignedEmployees.length, 1);

    const teamAfter = await req('/api/team', { headers });
    assert.equal(teamAfter.json[0].department, 'General');
  });

  test('payroll run posts once per month and blocks duplicates', async () => {
    clearAllData();
    clearAuthData();
    const { headers } = await createAuthedUser();
    const today = localIsoDate();

    await req('/api/departments', {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'Operations', monthly_budget: 80000 }),
    });

    await req('/api/team', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: 'Vikram Rao',
        role: 'Ops Associate',
        department: 'Operations',
        monthly_salary: 35000,
      }),
    });

    const run1 = await req('/api/team/run-payroll', {
      method: 'POST',
      headers,
      body: JSON.stringify({ date: today }),
    });
    assert.equal(run1.status, 201);
    assert.equal(run1.json.totalPosted, 35000);

    const run2 = await req('/api/team/run-payroll', {
      method: 'POST',
      headers,
      body: JSON.stringify({ date: today }),
    });
    assert.equal(run2.status, 409);
  });

  test('transactions GST math, overdue payments mark-paid, owners auto-split, and goals CRUD', async () => {
    clearAllData();
    clearAuthData();
    const { headers } = await createAuthedUser();
    const today = localIsoDate();

    const badDate = await req('/api/transactions', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        date: '2026-02-30',
        type: 'revenue',
        category: 'Sales',
        description: 'Invalid date',
        amount: 1000,
      }),
    });
    assert.equal(badDate.status, 400);

    const tx = await req('/api/transactions', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        date: today,
        type: 'revenue',
        category: 'Product Sales',
        department: 'Sales',
        description: 'Wholesale order',
        amount: 118000,
        gst_rate: 18,
      }),
    });
    assert.equal(tx.status, 201);
    assert.equal(tx.json.gst_amount, 18000);

    const editedTx = await req(`/api/transactions/${tx.json.id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ amount: 56000, gst_rate: 12, payment_mode: 'UPI' }),
    });
    assert.equal(editedTx.status, 200);
    assert.equal(editedTx.json.gst_amount, 6000);
    assert.equal(editedTx.json.payment_mode, 'UPI');

    const insightsRes = await req('/api/insights', { headers });
    assert.equal(insightsRes.status, 200);
    assert.equal(insightsRes.json.paymentModeBreakdown[0].mode, 'UPI');

    const p = await req('/api/payments', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        direction: 'receive',
        party_name: 'Metro Mart',
        description: 'Invoice 42',
        amount: 25000,
        due_date: '2020-01-01',
      }),
    });
    assert.equal(p.status, 201);

    const payList = await req('/api/payments', { headers });
    assert.equal(payList.json.overdueCount, 1);
    assert.equal(payList.json.items[0].isOverdue, true);

    const paid = await req(`/api/payments/${p.json.id}/mark-paid`, { method: 'POST', headers });
    assert.equal(paid.status, 200);
    assert.equal(paid.json.transaction.amount, 25000);

    await req('/api/owners', {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'Asha Patel', capital_invested: 300000 }),
    });
    await req('/api/owners', {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'Vikram Sen', capital_invested: 100000 }),
    });
    const split = await req('/api/owners/auto-split', { method: 'POST', headers });
    assert.equal(split.status, 200);
    assert.equal(split.json.isBalanced, true);
    assert.equal(split.json.owners[0].equity_pct, 75);

    const equalSplit = await req('/api/owners/equal-split', { method: 'POST', headers });
    assert.equal(equalSplit.status, 200);
    assert.equal(equalSplit.json.isBalanced, true);
    assert.equal(equalSplit.json.owners[0].equity_pct, 50);

    const goal = await req('/api/goals', {
      method: 'POST',
      headers,
      body: JSON.stringify({ title: 'Monthly Revenue', metric_type: 'revenue', target_value: 200000 }),
    });
    assert.equal(goal.status, 201);
    const goalList = await req('/api/goals', { headers });
    assert.equal(goalList.json.length, 1);
    const goalDel = await req(`/api/goals/${goal.json.id}`, { method: 'DELETE', headers });
    assert.equal(goalDel.status, 200);
  });

  test('auth register extended details, login, profile update, and logout', async () => {
    clearAllData();
    clearAuthData();

    const anon = await req('/api/auth/me');
    assert.equal(anon.status, 200);
    assert.equal(anon.json.authenticated, false);

    const { token, user } = await createAuthedUser(
      'rohan@kulkarnifoods.in',
      'Rohan Kulkarni',
      'Kulkarni Foods Pvt Ltd'
    );
    assert.equal(user.phone, '9876543210');
    assert.equal(user.city, 'Bengaluru');
    assert.equal(user.gstin, '29ABCDE1234F1Z5');

    const dup = await req('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        full_name: 'Duplicate User',
        email: 'rohan@kulkarnifoods.in',
        password: 'password123',
      }),
    });
    assert.equal(dup.status, 409);

    const updated = await req('/api/auth/profile', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ business_name: 'Kulkarni Retail LLP', city: 'Pune' }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.user.business_name, 'Kulkarni Retail LLP');
    assert.equal(updated.json.user.city, 'Pune');

    const out = await req('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(out.status, 200);

    const afterOut = await req('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(afterOut.json.authenticated, false);
  });
});
