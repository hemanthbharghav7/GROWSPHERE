const API_BASE = '/api';
const TOKEN_KEY = 'gs_session_token';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function request(path, options = {}) {
  const { body, headers, ...rest } = options;
  const token = getAuthToken();

  const config = {
    credentials: 'same-origin',
    ...rest,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  };

  const response = await fetch(`${API_BASE}${path}`, config);

  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null);

  if (!response.ok) {
    const message =
      (data && typeof data === 'object' && (data.error || data.message)) ||
      (typeof data === 'string' && data.trim()) ||
      `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

export function getHealth() {
  return request('/health');
}

export function getOverview() {
  return request('/overview');
}

export function getInsights() {
  return request('/insights');
}

/* Departments */
export function getDepartments() {
  return request('/departments');
}

export function createDepartment(payload) {
  return request('/departments', { method: 'POST', body: payload });
}

export function updateDepartment(id, payload) {
  return request(`/departments/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload });
}

export function deleteDepartment(id) {
  return request(`/departments/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/* Money (Transactions) */
export function getTransactions({ type, q, department } = {}) {
  const params = new URLSearchParams();
  if (type && type !== 'all') params.set('type', type);
  if (department && department !== 'all') params.set('department', department);
  if (q && q.trim()) params.set('q', q.trim());
  const query = params.toString();
  return request(`/transactions${query ? `?${query}` : ''}`);
}

export function getTransactionsSummary() {
  return request('/transactions/summary');
}

export function createTransaction(payload) {
  return request('/transactions', { method: 'POST', body: payload });
}

export function importTransactions(rows) {
  return request('/transactions/import', { method: 'POST', body: { rows } });
}

export function updateTransaction(id, payload) {
  return request(`/transactions/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload });
}

export function deleteTransaction(id) {
  return request(`/transactions/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/* Pending Payments & Bills */
export function getPayments() {
  return request('/payments');
}

export function createPayment(payload) {
  return request('/payments', { method: 'POST', body: payload });
}

export function markPaymentPaid(id) {
  return request(`/payments/${encodeURIComponent(id)}/mark-paid`, { method: 'POST' });
}

export function deletePayment(id) {
  return request(`/payments/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/* Owners & Equity Split */
export function getOwners() {
  return request('/owners');
}

export function createOwner(payload) {
  return request('/owners', { method: 'POST', body: payload });
}

export function updateOwner(id, payload) {
  return request(`/owners/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload });
}

export function autoSplitOwners() {
  return request('/owners/auto-split', { method: 'POST' });
}

export function equalSplitOwners() {
  return request('/owners/equal-split', { method: 'POST' });
}

export function deleteOwner(id) {
  return request(`/owners/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/* Business Decisions */
export function getDecisions() {
  return request('/decisions');
}

export function createDecision(payload) {
  return request('/decisions', { method: 'POST', body: payload });
}

export function updateDecision(id, payload) {
  return request(`/decisions/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload });
}

export function deleteDecision(id) {
  return request(`/decisions/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/* Tasks */
export function getTasks() {
  return request('/tasks');
}

export function createTask(payload) {
  return request('/tasks', { method: 'POST', body: payload });
}

export function updateTask(id, payload) {
  return request(`/tasks/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload });
}

export function deleteTask(id) {
  return request(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/* Employees and Team */
export function createTeamMember(payload) {
  return request('/team', { method: 'POST', body: payload });
}

export function updateTeamMember(id, payload) {
  return request(`/team/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload });
}

export function runMonthlyPayroll(date) {
  return request('/team/run-payroll', { method: 'POST', body: { date } });
}

export function deleteTeamMember(id) {
  return request(`/team/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/* Goals */
export function createGoal(payload) {
  return request('/goals', { method: 'POST', body: payload });
}

export function updateGoal(id, payload) {
  return request(`/goals/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload });
}

export function deleteGoal(id) {
  return request(`/goals/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function clearAllData() {
  return request('/data/clear', { method: 'POST' });
}

/* Auth and SQLite User Storage */
export function getAuthMe() {
  return request('/auth/me');
}

export async function registerUser(payload) {
  const res = await request('/auth/register', { method: 'POST', body: payload });
  if (res?.token) setAuthToken(res.token);
  return res;
}

export async function loginUser(payload) {
  const res = await request('/auth/login', { method: 'POST', body: payload });
  if (res?.token) setAuthToken(res.token);
  return res;
}

export function updateUserProfile(payload) {
  return request('/auth/profile', { method: 'PATCH', body: payload });
}

export async function logoutUser() {
  try {
    await request('/auth/logout', { method: 'POST' });
  } finally {
    setAuthToken('');
  }
}
