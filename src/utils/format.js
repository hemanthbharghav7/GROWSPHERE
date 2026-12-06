const currencyFormatterInt = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const currencyFormatterDec = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrency(value) {
  const num = Number(value) || 0;
  return Number.isInteger(num)
    ? currencyFormatterInt.format(num)
    : currencyFormatterDec.format(num);
}

export function formatCompactRupee(value) {
  const num = Number(value) || 0;
  if (num === 0) return '₹0';
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(1)}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(abs % 1000 === 0 ? 0 : 1)}k`;
  return `${sign}₹${Math.round(abs)}`;
}

export function formatGoalValue(value, unit = '₹') {
  const num = Number(value) || 0;
  if (unit === '₹' || unit === '$') return formatCurrency(num);
  if (unit === '%') return `${num}%`;
  return `${num} ${unit}`;
}

export function formatMonthLabel(yyyyMm) {
  if (!yyyyMm || typeof yyyyMm !== 'string') return '';
  const [year, month] = yyyyMm.split('-');
  const idx = Number(month) - 1;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!Number.isInteger(idx) || idx < 0 || idx > 11) return yyyyMm;
  return `${names[idx]} '${String(year).slice(-2)}`;
}

export function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function splitCsvLine(line) {
  const cells = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Parses CSV text supporting both minimal and full exported columns:
 * date,type,category,description,amount[,department,channel,payment_mode,reference_no,gst_rate,gst_amount]
 */
export function parseCsvTransactions(csvText) {
  const cleaned = String(csvText || '').replace(/^\uFEFF/, '');
  const lines = cleaned
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { rows: [], errors: ['CSV file is empty.'] };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const requiredHeaders = ['date', 'type', 'category', 'description', 'amount'];
  const missing = requiredHeaders.filter((h) => !headers.includes(h));
  if (missing.length > 0) {
    return {
      rows: [],
      errors: [`Missing required header column(s): ${missing.join(', ')}`],
    };
  }

  if (lines.length < 2) {
    return { rows: [], errors: ['CSV file contains only headers and 0 data rows.'] };
  }

  const idxOf = (col) => headers.indexOf(col);
  const cellVal = (cells, col, fallback = '') => {
    const idx = idxOf(col);
    return idx >= 0 && cells[idx] !== undefined && cells[idx] !== '' ? cells[idx] : fallback;
  };

  const rows = [];
  const errors = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i]);
    const date = cellVal(cells, 'date');
    const type = cellVal(cells, 'type').toLowerCase();
    const category = cellVal(cells, 'category');
    const description = cellVal(cells, 'description');
    const rawAmount = cellVal(cells, 'amount').replace(/[₹$,\s]/g, '');
    const amount = Number(rawAmount);
    const channel = cellVal(cells, 'channel', 'Direct');
    const department = cellVal(cells, 'department', 'Company Wide');
    const payment_mode = cellVal(cells, 'payment_mode', 'Bank Transfer');
    const reference_no = cellVal(cells, 'reference_no', '');
    const rawGstRate = cellVal(cells, 'gst_rate', '0').replace(/[%\s]/g, '');
    const gst_rate = Number(rawGstRate);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      errors.push(`Line ${i + 1}: invalid date "${date}" (expected YYYY-MM-DD).`);
      continue;
    }
    if (type !== 'revenue' && type !== 'expense') {
      errors.push(`Line ${i + 1}: type must be "revenue" or "expense".`);
      continue;
    }
    if (!category || !description) {
      errors.push(`Line ${i + 1}: category and description are required.`);
      continue;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      errors.push(`Line ${i + 1}: amount must be greater than 0.`);
      continue;
    }
    if (!Number.isFinite(gst_rate) || gst_rate < 0 || gst_rate > 28) {
      errors.push(`Line ${i + 1}: gst_rate must be between 0 and 28.`);
      continue;
    }

    rows.push({
      date,
      type,
      category,
      description,
      amount,
      channel,
      department,
      payment_mode,
      reference_no,
      gst_rate,
    });
  }

  return { rows, errors };
}

export const SAMPLE_CSV_CONTENT = [
  'date,type,department,category,description,channel,payment_mode,reference_no,gst_rate,amount',
  '2026-12-01,revenue,Sales,Product Sales,Wholesale retail order #204,Direct,UPI,INV-204,18,59000',
  '2026-12-02,revenue,Sales,Subscriptions,Monthly B2B retainer plans,Online Store,Bank Transfer,INV-205,18,35400',
  '2026-12-03,expense,Operations,Rent & Utilities,Warehouse rent & utilities,Direct,Bank Transfer,RENT-12,0,18500',
  '2026-12-04,expense,Operations,Logistics,Regional courier & freight,Partner,UPI,LOG-88,5,6400',
].join('\n');
