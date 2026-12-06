import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle,
  CurrencyInr,
  DownloadSimple,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Printer,
  Receipt,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react';
import {
  createPayment,
  createTransaction,
  deletePayment,
  deleteTransaction,
  importTransactions,
  markPaymentPaid,
  updateTransaction,
} from '../api';
import {
  formatCurrency,
  parseCsvTransactions,
  SAMPLE_CSV_CONTENT,
  todayIsoDate,
} from '../utils/format';
import { Card, ErrorBanner, LoadingState, Modal } from './UiPrimitives';

const makeInitialTxForm = (dept = 'Company Wide') => ({
  type: 'revenue',
  date: todayIsoDate(),
  category: 'Product Sales',
  department: dept,
  channel: 'Direct',
  payment_mode: 'UPI',
  reference_no: '',
  gst_rate: '0',
  amount: '',
  description: '',
});

const makeInitialPaymentForm = (dept = 'Company Wide') => ({
  direction: 'receive',
  party_name: '',
  category: 'Product Sales',
  department: dept,
  description: '',
  amount: '',
  due_date: todayIsoDate(),
});

const CATEGORY_SUGGESTIONS = {
  revenue: ['Product Sales', 'Services', 'Subscriptions', 'Wholesale'],
  expense: ['Payroll', 'Rent and Utilities', 'Marketing', 'Logistics', 'Operations', 'Software'],
};

export default function MoneyView({
  transactions,
  paymentsData,
  insights,
  currentUser,
  departmentNames = [],
  loading,
  error,
  filterType,
  deptFilter,
  searchQuery,
  navIntent,
  onConsumeIntent,
  onFilterChange,
  onDeptFilterChange,
  onSearchChange,
  onRefresh,
  onNotify,
}) {
  const [subTab, setSubTab] = useState('cashbook');
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);

  const [form, setForm] = useState(() => makeInitialTxForm());
  const [payForm, setPayForm] = useState(() => makeInitialPaymentForm());
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState('');
  const [modalError, setModalError] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [confirmTxId, setConfirmTxId] = useState(null);
  const [busyPaymentId, setBusyPaymentId] = useState(null);
  const [confirmPaymentId, setConfirmPaymentId] = useState(null);
  const [invoiceTx, setInvoiceTx] = useState(null);
  const [editingTx, setEditingTx] = useState(null);

  const fileInputRef = useRef(null);
  const [csvFileName, setCsvFileName] = useState('');
  const [parsedRows, setParsedRows] = useState([]);
  const [csvErrors, setCsvErrors] = useState([]);
  const [importing, setImporting] = useState(false);

  const [localSearch, setLocalSearch] = useState(searchQuery || '');

  useEffect(() => {
    if (!navIntent) return;
    if (navIntent.subTab) setSubTab(navIntent.subTab);
    if (navIntent.openModal === 'entry') {
      setModalError('');
      setForm(makeInitialTxForm(departmentNames[0] || 'Company Wide'));
      setEntryModalOpen(true);
    }
    onConsumeIntent?.();
  }, [navIntent, departmentNames, onConsumeIntent]);

  useEffect(() => {
    setLocalSearch(searchQuery || '');
  }, [searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== searchQuery) {
        onSearchChange(localSearch);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [localSearch, searchQuery, onSearchChange]);

  const totals = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    let gstIn = 0;
    let gstOut = 0;
    for (const tx of transactions || []) {
      const amt = Number(tx.amount) || 0;
      const gst = Number(tx.gst_amount) || 0;
      if (tx.type === 'revenue') {
        inflow += amt;
        gstIn += gst;
      } else {
        outflow += amt;
        gstOut += gst;
      }
    }
    return {
      inflow,
      outflow,
      net: inflow - outflow,
      netGst: Math.round((gstIn - gstOut) * 100) / 100,
    };
  }, [transactions]);

  const availableDepartments = useMemo(() => {
    const seen = new Set(['company wide', 'company-wide']);
    const list = ['Company Wide'];
    for (const d of departmentNames) {
      const key = d.trim().toLowerCase();
      if (d.trim() && !seen.has(key)) {
        seen.add(key);
        list.push(d.trim());
      }
    }
    return list;
  }, [departmentNames]);

  const pendingItems = paymentsData?.items || [];
  const pendingCount = paymentsData?.pendingCount || 0;
  const toReceiveTotal = paymentsData?.toReceiveTotal || 0;
  const toPayTotal = paymentsData?.toPayTotal || 0;

  const financials = insights?.financials || {};
  const departmentFinancials = insights?.departmentFinancials || [];
  const paymentModeBreakdown = insights?.paymentModeBreakdown || [];

  const defaultDept =
    deptFilter !== 'all' ? deptFilter : departmentNames[0] || 'Company Wide';

  const openEntryModal = () => {
    setEditingTx(null);
    setModalError('');
    setForm(makeInitialTxForm(defaultDept));
    setEntryModalOpen(true);
  };

  const openEditEntryModal = (tx) => {
    setEditingTx(tx);
    setModalError('');
    setForm({
      type: tx.type || 'revenue',
      date: tx.date || todayIsoDate(),
      category: tx.category || 'Product Sales',
      department: tx.department || 'Company Wide',
      channel: tx.channel || 'Direct',
      payment_mode: tx.payment_mode || 'UPI',
      reference_no: tx.reference_no || '',
      gst_rate: String(tx.gst_rate ?? 0),
      amount: String(tx.amount ?? ''),
      description: tx.description || '',
    });
    setEntryModalOpen(true);
  };

  const closeEntryModal = () => {
    setEntryModalOpen(false);
    setEditingTx(null);
    setModalError('');
    setForm(makeInitialTxForm(defaultDept));
  };

  const openPaymentModal = () => {
    setModalError('');
    setPayForm(makeInitialPaymentForm(defaultDept));
    setPaymentModalOpen(true);
  };

  const closePaymentModal = () => {
    setPaymentModalOpen(false);
    setModalError('');
    setPayForm(makeInitialPaymentForm(defaultDept));
  };

  const openCsvModal = () => {
    setModalError('');
    setCsvFileName('');
    setParsedRows([]);
    setCsvErrors([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setCsvModalOpen(true);
  };

  const closeCsvModal = () => {
    setCsvModalOpen(false);
    setModalError('');
    setCsvFileName('');
    setParsedRows([]);
    setCsvErrors([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCreateTransaction = async (e) => {
    e.preventDefault();
    setModalError('');
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setModalError('Amount must be greater than ₹0.');
      return;
    }
    if (!form.category.trim() || !form.description.trim()) {
      setModalError('Category and description are required.');
      return;
    }

    const payload = {
      type: form.type,
      date: form.date,
      category: form.category.trim(),
      department: form.department.trim() || 'Company Wide',
      channel: form.channel.trim() || 'Direct',
      payment_mode: form.payment_mode,
      reference_no: form.reference_no.trim(),
      gst_rate: Number(form.gst_rate) || 0,
      amount,
      description: form.description.trim(),
    };

    try {
      setSaving(true);
      if (editingTx) {
        await updateTransaction(editingTx.id, payload);
        onNotify?.('Financial entry updated');
      } else {
        await createTransaction(payload);
        onNotify?.('Financial entry saved');
      }
      closeEntryModal();
      await onRefresh();
    } catch (err) {
      setModalError(err.message || 'Failed to save entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreatePayment = async (e) => {
    e.preventDefault();
    setModalError('');
    const amount = Number(payForm.amount);
    if (!payForm.party_name.trim() || !payForm.description.trim()) {
      setModalError('Customer or vendor name and note are required.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setModalError('Amount must be greater than ₹0.');
      return;
    }

    try {
      setSaving(true);
      await createPayment({
        direction: payForm.direction,
        party_name: payForm.party_name.trim(),
        category: payForm.category.trim() || 'Operations',
        department: payForm.department.trim() || 'Company Wide',
        description: payForm.description.trim(),
        amount,
        due_date: payForm.due_date || null,
      });
      closePaymentModal();
      await onRefresh();
      onNotify?.('Pending bill or due added');
    } catch (err) {
      setModalError(err.message || 'Failed to add pending due.');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPaid = async (item) => {
    setPageError('');
    try {
      setBusyPaymentId(item.id);
      await markPaymentPaid(item.id);
      await onRefresh();
      onNotify?.('Marked paid and recorded in cashbook');
    } catch (err) {
      setPageError(err.message || 'Unable to mark as paid.');
    } finally {
      setBusyPaymentId(null);
    }
  };

  const confirmDeletePayment = async (item) => {
    setPageError('');
    try {
      setBusyPaymentId(item.id);
      await deletePayment(item.id);
      setConfirmPaymentId(null);
      await onRefresh();
      onNotify?.('Pending record deleted');
    } catch (err) {
      setPageError(err.message || 'Unable to delete record.');
    } finally {
      setBusyPaymentId(null);
    }
  };

  const confirmDeleteTx = async (tx) => {
    setPageError('');
    try {
      setDeletingId(tx.id);
      await deleteTransaction(tx.id);
      setConfirmTxId(null);
      await onRefresh();
      onNotify?.('Entry deleted');
    } catch (err) {
      setPageError(err.message || 'Unable to delete entry.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setModalError('');
    setCsvFileName(file.name);
    try {
      const text = await file.text();
      const { rows, errors } = parseCsvTransactions(text);
      setParsedRows(rows);
      setCsvErrors(errors);
    } catch {
      setParsedRows([]);
      setCsvErrors(['Unable to read CSV file.']);
    }
  };

  const handleImport = async () => {
    if (!parsedRows.length) return;
    setModalError('');
    try {
      setImporting(true);
      const res = await importTransactions(parsedRows);
      const count = res?.inserted ?? parsedRows.length;
      closeCsvModal();
      await onRefresh();
      onNotify?.(`Imported ${count} rows`);
    } catch (err) {
      setModalError(err.message || 'CSV import failed.');
    } finally {
      setImporting(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'date',
      'type',
      'department',
      'category',
      'description',
      'channel',
      'payment_mode',
      'reference_no',
      'gst_rate',
      'gst_amount',
      'amount',
    ];
    const escape = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const lines = [
      headers.join(','),
      ...(transactions || []).map((tx) =>
        [
          tx.date,
          tx.type,
          tx.department || 'Company Wide',
          tx.category,
          tx.description,
          tx.channel || 'Direct',
          tx.payment_mode || 'Bank Transfer',
          tx.reference_no || '',
          tx.gst_rate ?? 0,
          tx.gst_amount ?? 0,
          tx.amount,
        ]
          .map(escape)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `growsphere-financial-records-${todayIsoDate()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify?.('Exported financial ledger CSV');
  };

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'growsphere-sample-inr.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  if (
    loading &&
    !transactions.length &&
    !pendingItems.length &&
    !localSearch &&
    filterType === 'all' &&
    deptFilter === 'all'
  ) {
    return <LoadingState label="Loading financial records..." />;
  }

  const hasActiveFilter = Boolean(localSearch.trim() || filterType !== 'all' || deptFilter !== 'all');
  const entryAmtNum = Number(form.amount) || 0;
  const entryGstRate = Number(form.gst_rate) || 0;
  const previewGst =
    entryAmtNum > 0 && entryGstRate > 0
      ? Math.round(((entryAmtNum * entryGstRate) / (100 + entryGstRate)) * 100) / 100
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <CurrencyInr size={20} weight="bold" />
          </span>
          <div>
            <h1 className="heading-5 text-slate-900">Money and financial records</h1>
            <p className="body-6 text-slate-500">
              Complete ₹ ledger by department, payment mode, GST, and pending dues.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {[
              { id: 'cashbook', label: `Cashbook (${transactions.length})` },
              { id: 'pending', label: `Pending dues (${pendingCount})` },
              { id: 'reports', label: 'Department P&L and GST' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`button-sm rounded-lg px-3 py-2 transition-colors duration-300 ${
                  subTab === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {subTab === 'cashbook' && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={!transactions.length}
                className="button-sm inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40"
              >
                <DownloadSimple size={16} weight="duotone" className="text-slate-500" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={openCsvModal}
                className="button-sm inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 transition-colors hover:bg-slate-50"
              >
                <UploadSimple size={16} weight="duotone" className="text-emerald-600" />
                Import CSV
              </button>
              <button
                type="button"
                onClick={openEntryModal}
                className="button-sm inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-white transition-all duration-300 hover:bg-emerald-700 active:scale-[0.98]"
              >
                <Plus size={16} weight="bold" />
                Add entry
              </button>
            </>
          )}

          {subTab === 'pending' && (
            <button
              type="button"
              onClick={openPaymentModal}
              className="button-sm inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-white transition-all duration-300 hover:bg-emerald-700 active:scale-[0.98]"
            >
              <Plus size={16} weight="bold" />
              Add pending due or bill
            </button>
          )}
        </div>
      </div>

      <ErrorBanner message={error || pageError} onRetry={onRefresh} />

      {/* Sub tab 1: Cashbook */}
      {subTab === 'cashbook' && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-6">
              <div className="caption-4 text-slate-500">Money in</div>
              <div className="title-1 mt-2 text-emerald-700 tabular-nums">
                {formatCurrency(totals.inflow)}
              </div>
            </Card>
            <Card className="p-6">
              <div className="caption-4 text-slate-500">Money out</div>
              <div className="title-1 mt-2 text-slate-900 tabular-nums">
                {formatCurrency(totals.outflow)}
              </div>
            </Card>
            <Card className="p-6">
              <div className="caption-4 text-slate-500">Net balance</div>
              <div
                className={`title-1 mt-2 tabular-nums ${
                  totals.net >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {formatCurrency(totals.net)}
              </div>
            </Card>
            <Card className="p-6">
              <div className="caption-4 text-slate-500">
                Net GST {hasActiveFilter ? '(Filtered)' : 'payable'}
              </div>
              <div className="title-1 mt-2 text-slate-900 tabular-nums">
                {formatCurrency(totals.netGst)}
              </div>
            </Card>
          </div>

          <Card className="p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <MagnifyingGlass
                    size={15}
                    weight="duotone"
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={localSearch}
                    onChange={(e) => setLocalSearch(e.target.value)}
                    placeholder="Search category, note, reference..."
                    className="body-5 w-56 rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-slate-900 outline-none focus:border-emerald-600 focus:bg-white"
                  />
                </div>

                <select
                  value={deptFilter}
                  onChange={(e) => onDeptFilterChange(e.target.value)}
                  className="body-5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 outline-none focus:border-emerald-600"
                >
                  <option value="all">All departments</option>
                  {availableDepartments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                {[
                  { value: 'all', label: 'All' },
                  { value: 'revenue', label: 'Money in' },
                  { value: 'expense', label: 'Money out' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onFilterChange(opt.value)}
                    className={`button-xsm rounded-lg px-3 py-1 transition-colors ${
                      filterType === opt.value
                        ? 'bg-white font-semibold text-slate-900'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-y-2 text-left">
                <thead>
                  <tr className="caption-5 uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Department</th>
                    <th className="px-3 py-2">Category and note</th>
                    <th className="px-3 py-2">Payment mode</th>
                    <th className="px-3 py-2 text-right">GST</th>
                    <th className="px-3 py-2 text-right">Amount (₹)</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="body-5 rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-500"
                      >
                        {hasActiveFilter ? (
                          'No financial entries match the current filter.'
                        ) : (
                          <>
                            No financial entries yet. Click <strong>Add entry</strong> or{' '}
                            <strong>Import CSV</strong>.
                          </>
                        )}
                      </td>
                    </tr>
                  ) : (
                    transactions.map((tx) => {
                      const isRevenue = tx.type === 'revenue';
                      const isBusy = deletingId === tx.id;
                      const isConfirming = confirmTxId === tx.id;
                      return (
                        <tr
                          key={tx.id}
                          className="rounded-xl bg-slate-50/60 transition-colors hover:bg-slate-50"
                        >
                          <td className="caption-4 whitespace-nowrap rounded-l-xl px-3 py-3 text-slate-500 tabular-nums">
                            {tx.date}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            <span className="caption-5 rounded-lg bg-slate-200/70 px-2 py-1 text-slate-700">
                              {tx.department || 'Company Wide'}
                            </span>
                          </td>
                          <td className="max-w-xs px-3 py-3">
                            <div className="flex items-center gap-2">
                              <span
                                className={`caption-5 inline-flex rounded-full px-2 py-0.5 ${
                                  isRevenue
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-rose-50 text-rose-700'
                                }`}
                              >
                                {isRevenue ? 'In' : 'Out'}
                              </span>
                              <span className="body-5 font-semibold text-slate-800">
                                {tx.category}
                              </span>
                            </div>
                            <div className="caption-5 mt-1 truncate text-slate-500">
                              {tx.description}
                              {tx.reference_no ? `, Ref: ${tx.reference_no}` : ''}
                            </div>
                          </td>
                          <td className="body-5 whitespace-nowrap px-3 py-3 text-slate-600">
                            {tx.payment_mode || 'Bank Transfer'}
                            {tx.channel && tx.channel !== 'Direct' ? `, ${tx.channel}` : ''}
                          </td>
                          <td className="body-5 whitespace-nowrap px-3 py-3 text-right text-slate-500 tabular-nums">
                            {(tx.gst_rate || 0) > 0
                              ? `${formatCurrency(tx.gst_amount)} (${tx.gst_rate}%)`
                              : 'None'}
                          </td>
                          <td
                            className={`body-5 whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums ${
                              isRevenue ? 'text-emerald-700' : 'text-slate-800'
                            }`}
                          >
                            {isRevenue ? '+' : '−'}
                            {formatCurrency(tx.amount)}
                          </td>
                          <td className="whitespace-nowrap rounded-r-xl px-3 py-3 text-right">
                            {isConfirming ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => confirmDeleteTx(tx)}
                                  className="button-xsm rounded-lg bg-rose-600 px-2 py-1 text-white hover:bg-rose-700 disabled:opacity-50"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmTxId(null)}
                                  className="button-xsm rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-600"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                {isRevenue && (
                                  <button
                                    type="button"
                                    onClick={() => setInvoiceTx(tx)}
                                    className="button-xsm inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-700 hover:border-emerald-300 hover:text-emerald-700"
                                    title="View GST tax invoice"
                                  >
                                    <Receipt size={13} weight="duotone" />
                                    Invoice
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => openEditEntryModal(tx)}
                                  className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-slate-800 disabled:opacity-40"
                                  title="Edit entry"
                                >
                                  <PencilSimple size={15} weight="duotone" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmTxId(tx.id)}
                                  className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                                  title="Delete entry"
                                >
                                  <Trash size={15} weight="duotone" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Sub tab 2: Pending Dues and Bills */}
      {subTab === 'pending' && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card className="p-6">
              <div className="caption-4 text-slate-500">Money to receive (customers)</div>
              <div className="title-1 mt-2 text-emerald-700 tabular-nums">
                {formatCurrency(toReceiveTotal)}
              </div>
            </Card>
            <Card className="p-6">
              <div className="caption-4 text-slate-500">Bills to pay (vendors)</div>
              <div className="title-1 mt-2 text-rose-600 tabular-nums">
                {formatCurrency(toPayTotal)}
              </div>
            </Card>
            <Card className="p-6">
              <div className="caption-4 text-slate-500">Net pending balance</div>
              <div
                className={`title-1 mt-2 tabular-nums ${
                  toReceiveTotal - toPayTotal >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {formatCurrency(toReceiveTotal - toPayTotal)}
              </div>
            </Card>
          </div>

          <Card className="p-6">
            {pendingItems.length === 0 ? (
              <div className="body-5 rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-500">
                No pending customer dues or vendor bills. Click{' '}
                <strong>Add pending due or bill</strong> to track upcoming payments.
              </div>
            ) : (
              <div className="space-y-3">
                {pendingItems.map((item) => {
                  const isReceive = item.direction === 'receive';
                  const isPaid = item.status === 'paid';
                  const isBusy = busyPaymentId === item.id;
                  const isConfirming = confirmPaymentId === item.id;

                  return (
                    <div
                      key={item.id}
                      className={`flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center ${
                        isPaid ? 'bg-slate-50 opacity-70' : 'bg-white'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`caption-5 rounded-full px-2 py-1 ${
                              isReceive
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {isReceive ? 'To receive' : 'Bill to pay'}
                          </span>
                          <span className="title-5 text-slate-900">{item.party_name}</span>
                          {item.isOverdue && (
                            <span className="caption-5 rounded-full bg-rose-100 px-2 py-1 font-semibold text-rose-800">
                              Overdue
                            </span>
                          )}
                          <span className="caption-5 rounded-lg bg-slate-100 px-2 py-1 text-slate-600">
                            {item.department || 'Company Wide'}, {item.category}
                          </span>
                        </div>
                        <p className="body-5 mt-1 text-slate-600">{item.description}</p>
                        {item.due_date && (
                          <div className="caption-5 mt-1 text-slate-500 tabular-nums">
                            Due: {item.due_date}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <span
                          className={`title-4 tabular-nums ${
                            isReceive ? 'text-emerald-700' : 'text-slate-900'
                          }`}
                        >
                          {formatCurrency(item.amount)}
                        </span>

                        {!isPaid ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleMarkPaid(item)}
                            className="button-xsm inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle size={14} weight="fill" />
                            Mark paid
                          </button>
                        ) : (
                          <span className="caption-5 rounded-full bg-slate-100 px-2 py-1 text-slate-600">
                            Paid
                          </span>
                        )}

                        {isConfirming ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => confirmDeletePayment(item)}
                              className="button-xsm rounded-lg bg-rose-600 px-2 py-1 text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmPaymentId(null)}
                              className="button-xsm rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-600"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmPaymentId(item.id)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                            title="Delete pending record"
                          >
                            <Trash size={15} weight="duotone" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}

      {/* Sub tab 3: Department P&L and GST Summary */}
      {subTab === 'reports' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card className="p-6">
              <div className="caption-4 text-slate-500">GST collected (on sales)</div>
              <div className="title-1 mt-2 text-slate-900 tabular-nums">
                {formatCurrency(financials.gstCollected || 0)}
              </div>
            </Card>
            <Card className="p-6">
              <div className="caption-4 text-slate-500">GST paid (input credit)</div>
              <div className="title-1 mt-2 text-slate-900 tabular-nums">
                {formatCurrency(financials.gstPaid || 0)}
              </div>
            </Card>
            <Card className="p-6">
              <div className="caption-4 text-slate-500">Net GST payable</div>
              <div className="title-1 mt-2 text-emerald-700 tabular-nums">
                {formatCurrency(financials.netGstPayable || 0)}
              </div>
            </Card>
          </div>

          <Card className="p-6">
            <div className="mb-4">
              <h2 className="title-4 text-slate-900">Payment mode summary (UPI, Cash, Bank)</h2>
            </div>
            {paymentModeBreakdown.length === 0 ? (
              <p className="body-5 text-slate-500">
                Record entries in Cashbook to compare UPI, Bank Transfer, Cash, and Card totals.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {paymentModeBreakdown.map((pm) => (
                  <div
                    key={pm.mode}
                    className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-4 tabular-nums"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="title-5 text-slate-900">{pm.mode}</span>
                      <span className="caption-5 text-slate-500">{pm.count} entries</span>
                    </div>
                    <div className="title-3 mt-2 text-slate-900">{formatCurrency(pm.net)}</div>
                    <div className="caption-5 mt-1 flex justify-between text-slate-500">
                      <span className="text-emerald-700">In {formatCurrency(pm.revenue)}</span>
                      <span>Out {formatCurrency(pm.expenses)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <div className="mb-4">
              <h2 className="title-4 text-slate-900">Department profit and expense breakdown</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-y-2 text-left">
                <thead>
                  <tr className="caption-5 uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2">Department</th>
                    <th className="px-3 py-2 text-right">Money in (₹)</th>
                    <th className="px-3 py-2 text-right">Money out (₹)</th>
                    <th className="px-3 py-2 text-right">Net contribution (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {departmentFinancials.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="body-5 rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-500"
                      >
                        Record money entries tagged with departments to view department P&amp;L.
                      </td>
                    </tr>
                  ) : (
                    departmentFinancials.map((row) => (
                      <tr
                        key={row.department}
                        className="rounded-xl bg-slate-50/60 transition-colors hover:bg-slate-50"
                      >
                        <td className="body-5 rounded-l-xl px-3 py-3 font-semibold text-slate-900">
                          {row.department}
                        </td>
                        <td className="body-5 px-3 py-3 text-right font-medium text-emerald-700 tabular-nums">
                          {formatCurrency(row.revenue)}
                        </td>
                        <td className="body-5 px-3 py-3 text-right text-slate-700 tabular-nums">
                          {formatCurrency(row.expenses)}
                        </td>
                        <td
                          className={`body-5 rounded-r-xl px-3 py-3 text-right font-semibold tabular-nums ${
                            row.net >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {formatCurrency(row.net)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Add / Edit Cashbook Entry Modal */}
      <Modal
        open={entryModalOpen}
        onClose={closeEntryModal}
        title={editingTx ? 'Edit financial entry' : 'Add financial entry'}
        subtitle="Record or update a sale or expense linked to a department (₹)."
      >
        <form onSubmit={handleCreateTransaction} className="space-y-4">
          <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {[
              { value: 'revenue', label: 'Money in (Revenue)' },
              { value: 'expense', label: 'Money out (Expense)' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    type: opt.value,
                    category: opt.value === 'revenue' ? 'Product Sales' : 'Operations',
                  }))
                }
                className={`button-sm rounded-lg py-2 transition-colors ${
                  form.type === opt.value
                    ? opt.value === 'revenue'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-white'
                    : 'text-slate-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Date</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">
                Total amount (₹, including GST)
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                placeholder="25000"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 tabular-nums outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Department</label>
              <input
                type="text"
                list="tx-dept-options"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
              <datalist id="tx-dept-options">
                {availableDepartments.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Category</label>
              <input
                type="text"
                required
                list="tx-categories"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
              <datalist id="tx-categories">
                {CATEGORY_SUGGESTIONS[form.type].map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Payment mode</label>
              <select
                value={form.payment_mode}
                onChange={(e) => setForm({ ...form, payment_mode: e.target.value })}
                className="body-5 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              >
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
              </select>
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">GST rate</label>
              <select
                value={form.gst_rate}
                onChange={(e) => setForm({ ...form, gst_rate: e.target.value })}
                className="body-5 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              >
                <option value="0">No GST (0%)</option>
                <option value="5">5% GST</option>
                <option value="12">12% GST</option>
                <option value="18">18% GST</option>
                <option value="28">28% GST</option>
              </select>
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Channel</label>
              <input
                type="text"
                value={form.channel}
                onChange={(e) => setForm({ ...form, channel: e.target.value })}
                placeholder="Direct, Online Store"
                className="body-5 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {previewGst > 0 && (
            <div className="caption-5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-600 tabular-nums">
              Includes <strong>{formatCurrency(previewGst)}</strong> GST (Base:{' '}
              <strong>{formatCurrency(entryAmtNum - previewGst)}</strong>)
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="caption-4 mb-1 block text-slate-700">Description</label>
              <input
                type="text"
                required
                placeholder="e.g. Monthly office rent or retail order 12"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Invoice / reference</label>
              <input
                type="text"
                value={form.reference_no}
                onChange={(e) => setForm({ ...form, reference_no: e.target.value })}
                placeholder="INV101"
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {modalError && <p className="body-5 text-rose-600">{modalError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeEntryModal}
              className="button-sm rounded-xl border border-slate-200 px-3 py-2 text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="button-sm rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingTx ? 'Update entry' : 'Save entry'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Pending Due or Bill Modal */}
      <Modal
        open={paymentModalOpen}
        onClose={closePaymentModal}
        title="Add pending due or bill"
        subtitle="Track unpaid customer invoices or upcoming vendor bills (₹)."
      >
        <form onSubmit={handleCreatePayment} className="space-y-4">
          <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {[
              { value: 'receive', label: 'Customer owes us' },
              { value: 'pay', label: 'Bill we need to pay' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  setPayForm((prev) => ({
                    ...prev,
                    direction: opt.value,
                    category: opt.value === 'receive' ? 'Product Sales' : 'Operations',
                  }))
                }
                className={`button-sm rounded-lg py-2 transition-colors ${
                  payForm.direction === opt.value
                    ? opt.value === 'receive'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-white'
                    : 'text-slate-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">
                {payForm.direction === 'receive' ? 'Customer name' : 'Vendor or party'}
              </label>
              <input
                type="text"
                required
                value={payForm.party_name}
                onChange={(e) => setPayForm({ ...payForm, party_name: e.target.value })}
                placeholder="e.g. Metro Mart"
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Amount (₹)</label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                placeholder="15000"
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Department</label>
              <input
                type="text"
                list="pay-dept-options"
                value={payForm.department}
                onChange={(e) => setPayForm({ ...payForm, department: e.target.value })}
                className="body-5 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
              <datalist id="pay-dept-options">
                {availableDepartments.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Category</label>
              <input
                type="text"
                list="pay-cat-options"
                value={payForm.category}
                onChange={(e) => setPayForm({ ...payForm, category: e.target.value })}
                className="body-5 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
              <datalist id="pay-cat-options">
                {CATEGORY_SUGGESTIONS[payForm.direction === 'receive' ? 'revenue' : 'expense'].map(
                  (c) => (
                    <option key={c} value={c} />
                  )
                )}
              </datalist>
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Due date</label>
              <input
                type="date"
                value={payForm.due_date}
                onChange={(e) => setPayForm({ ...payForm, due_date: e.target.value })}
                className="body-5 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div>
            <label className="caption-4 mb-1 block text-slate-700">Note</label>
            <input
              type="text"
              required
              value={payForm.description}
              onChange={(e) => setPayForm({ ...payForm, description: e.target.value })}
              placeholder="e.g. Invoice 408 or shop rent for December"
              className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
            />
          </div>

          {modalError && <p className="body-5 text-rose-600">{modalError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closePaymentModal}
              className="button-sm rounded-xl border border-slate-200 px-3 py-2 text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="button-sm rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Add pending due'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={csvModalOpen}
        onClose={closeCsvModal}
        title="Import CSV"
        subtitle="Required columns: date, type, category, description, amount. Optional: department, channel, payment_mode, reference_no, gst_rate."
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileSelected}
              className="hidden"
              id="csv-file-modal"
            />
            <label
              htmlFor="csv-file-modal"
              className="button-sm inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-slate-700 hover:border-emerald-500"
            >
              <UploadSimple size={16} weight="duotone" />
              {csvFileName ? 'Choose another file' : 'Select CSV file'}
            </label>
            {csvFileName && (
              <p className="body-5 mt-3 text-slate-600">
                <strong>{csvFileName}</strong>, {parsedRows.length} valid row(s)
              </p>
            )}
            {csvErrors.length > 0 && (
              <div className="caption-5 mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-left text-amber-800">
                {csvErrors.slice(0, 3).map((err, i) => (
                  <div key={i}>{err}</div>
                ))}
                {csvErrors.length > 3 && (
                  <div className="mt-1 font-semibold">
                    +{csvErrors.length - 3} more warning(s)
                  </div>
                )}
              </div>
            )}
          </div>

          {modalError && <p className="body-5 text-rose-600">{modalError}</p>}

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="button-sm inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-slate-600 hover:bg-slate-50"
            >
              <DownloadSimple size={15} weight="duotone" />
              Sample CSV
            </button>

            <button
              type="button"
              disabled={!parsedRows.length || importing}
              onClick={handleImport}
              className="button-sm rounded-xl bg-emerald-600 px-4 py-2 text-white hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400"
            >
              {importing ? 'Importing...' : `Import (${parsedRows.length})`}
            </button>
          </div>
        </div>
      </Modal>

      {/* Printable GST Tax Invoice Modal */}
      <Modal
        open={Boolean(invoiceTx)}
        onClose={() => setInvoiceTx(null)}
        title="Tax invoice summary"
        subtitle="Formatted Rupee invoice ready for printing or saving as PDF."
      >
        {invoiceTx && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-5">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-4">
                <div>
                  <div className="title-3 text-slate-900">
                    {currentUser?.business_name || 'GrowSphere Business'}
                  </div>
                  <div className="caption-5 text-slate-500">
                    {[
                      currentUser?.city,
                      currentUser?.phone,
                      currentUser?.gstin ? `GSTIN ${currentUser.gstin}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Rupee Tax Invoice'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="caption-3 text-emerald-700">
                    {invoiceTx.reference_no || `INV ${invoiceTx.id}`}
                  </div>
                  <div className="caption-5 text-slate-500 tabular-nums">{invoiceTx.date}</div>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex justify-between gap-4">
                  <span className="caption-4 text-slate-500">Category</span>
                  <span className="body-5 font-semibold text-slate-900">{invoiceTx.category}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="caption-4 text-slate-500">Description</span>
                  <span className="body-5 text-right text-slate-700">{invoiceTx.description}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="caption-4 text-slate-500">Payment mode</span>
                  <span className="body-5 text-slate-700">{invoiceTx.payment_mode || 'UPI'}</span>
                </div>
                <div className="flex justify-between gap-4 tabular-nums">
                  <span className="caption-4 text-slate-500">Taxable base value</span>
                  <span className="body-5 text-slate-800">
                    {formatCurrency(
                      Math.max(
                        0,
                        (Number(invoiceTx.amount) || 0) - (Number(invoiceTx.gst_amount) || 0)
                      )
                    )}
                  </span>
                </div>
                <div className="flex justify-between gap-4 tabular-nums">
                  <span className="caption-4 text-slate-500">
                    GST ({invoiceTx.gst_rate || 0}%)
                  </span>
                  <span className="body-5 text-slate-800">
                    {formatCurrency(invoiceTx.gst_amount || 0)}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <span className="title-4 text-emerald-900">Invoice total (INR)</span>
                <span className="heading-5 text-emerald-950 tabular-nums">
                  {formatCurrency(invoiceTx.amount)}
                </span>
              </div>
            </div>

            <div className="no-print flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInvoiceTx(null)}
                className="button-sm rounded-xl border border-slate-200 px-3 py-2 text-slate-600"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="button-sm inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-3 py-2 text-white hover:bg-emerald-800"
              >
                <Printer size={15} weight="bold" />
                Print invoice
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
