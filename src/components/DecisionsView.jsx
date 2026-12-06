import { useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle,
  Compass,
  Lightbulb,
  MagnifyingGlass,
  Plus,
  Receipt,
  Sparkle,
  Trash,
} from '@phosphor-icons/react';
import { createDecision, createTask, deleteDecision, updateDecision } from '../api';
import { formatCurrency, todayIsoDate } from '../utils/format';
import { Card, ErrorBanner, LoadingState, Modal } from './UiPrimitives';

const makeInitialDecisionForm = () => ({
  title: '',
  category: 'Finance',
  proposed_by: '',
  expected_impact: '',
  decision_date: todayIsoDate(),
});

const TONE_STYLES = {
  good: 'border-emerald-200 bg-emerald-50/50',
  warn: 'border-amber-200 bg-amber-50/60',
  neutral: 'border-slate-200 bg-white',
};

const PLAYBOOK = {
  sales: {
    label: 'Increase sales',
    ideas: [
      {
        title: 'Bundle top selling item with a high margin add on',
        detail: 'Raise average order value without spending extra on marketing.',
        category: 'Growth',
      },
      {
        title: 'Call past 10 repeat customers with a loyal buyer offer',
        detail: 'Retaining existing buyers costs much less than finding new ones.',
        category: 'Growth',
      },
      {
        title: 'Add UPI and instant payment link on every bill',
        detail: 'Faster checkout increases completed orders from WhatsApp and direct leads.',
        category: 'Operations',
      },
    ],
  },
  costs: {
    label: 'Save costs',
    ideas: [
      {
        title: 'Review top 3 recurring monthly subscriptions and drop unused ones',
        detail: 'Immediate monthly cashflow savings with zero impact on customers.',
        category: 'Finance',
      },
      {
        title: 'Negotiate bulk or 15 day payment discount with primary supplier',
        detail: 'Even a 3 to 5% supplier discount directly boosts net profit margin.',
        category: 'Finance',
      },
      {
        title: 'Group local deliveries into fixed daily time slots',
        detail: 'Reduces ad hoc courier and fuel spend significantly.',
        category: 'Operations',
      },
    ],
  },
  cashflow: {
    label: 'Fix cashflow',
    ideas: [
      {
        title: 'Collect 30 to 50% advance on custom or large wholesale orders',
        detail: 'Covers raw material cost upfront instead of locking up working capital.',
        category: 'Finance',
      },
      {
        title: 'Follow up weekly on all pending customer dues in Money',
        detail: 'Prevents overdue invoices from turning into cash crunches.',
        category: 'Finance',
      },
      {
        title: 'Keep a minimum 2 month expense cash buffer before owner payouts',
        detail: 'Protects payroll and rent during slower seasonal weeks.',
        category: 'Equity',
      },
    ],
  },
  team: {
    label: 'Balance team',
    ideas: [
      {
        title: 'Redistribute tasks from anyone working above 100% weekly capacity',
        detail: 'Prevents burnout and keeps output quality consistent across your staff.',
        category: 'Hiring',
      },
      {
        title: 'Schedule 1 hour per week of practical skill training per team member',
        detail: 'Upskilling improves speed, retention, and fair career growth.',
        category: 'Hiring',
      },
      {
        title: 'Document top 3 repetitive daily checklists as SOPs',
        detail: 'Reduces dependency on one founder and speeds up onboarding.',
        category: 'Operations',
      },
    ],
  },
};

export default function DecisionsView({
  data,
  overview,
  loading,
  error,
  onRefresh,
  onNotify,
}) {
  const [subTab, setSubTab] = useState('log');
  const [statusFilter, setStatusFilter] = useState('all');
  const [decisionSearch, setDecisionSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(() => makeInitialDecisionForm());
  const [saving, setSaving] = useState(false);
  const [busyDecisionId, setBusyDecisionId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [pageError, setPageError] = useState('');
  const [modalError, setModalError] = useState('');

  // Calculator 1: Break even and pricing
  const [unitPrice, setUnitPrice] = useState('1200');
  const [unitCost, setUnitCost] = useState('700');
  const [fixedCosts, setFixedCosts] = useState('60000');

  // Calculator 2: Hiring affordability
  const [hireSalary, setHireSalary] = useState('25000');
  const [monthlySurplus, setMonthlySurplus] = useState('');

  // Calculator 3: GST and profit margin pricing
  const [gstBaseCost, setGstBaseCost] = useState('500');
  const [desiredMargin, setDesiredMargin] = useState('30');
  const [calcGstRate, setCalcGstRate] = useState('18');

  // Growth Playbook
  const [playbookFocus, setPlaybookFocus] = useState('sales');
  const [creatingIdea, setCreatingIdea] = useState('');

  const decisions = data?.decisions || [];
  const advisor = data?.advisor || [];

  const filteredDecisions = useMemo(() => {
    const q = decisionSearch.trim().toLowerCase();
    return decisions.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (q) {
        return (
          (d.title || '').toLowerCase().includes(q) ||
          (d.category || '').toLowerCase().includes(q) ||
          (d.proposed_by || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [decisions, statusFilter, decisionSearch]);

  if (loading && !data) {
    return <LoadingState label="Loading business decisions..." />;
  }

  // Break even math
  const p = Number(unitPrice) || 0;
  const c = Number(unitCost) || 0;
  const fc = Number(fixedCosts) || 0;
  const profitPerUnit = p - c;
  const breakEvenUnits = profitPerUnit > 0 ? Math.ceil(fc / profitPerUnit) : null;
  const breakEvenRevenue = breakEvenUnits !== null ? breakEvenUnits * p : null;

  // Hiring math (uses current month net profit)
  const liveMonthProfit = Math.max(0, Number(overview?.kpis?.currentMonthNetProfit) || 0);
  const activeSurplus =
    monthlySurplus.trim() !== '' && Number.isFinite(Number(monthlySurplus))
      ? Number(monthlySurplus)
      : liveMonthProfit;
  const salaryNum = Number(hireSalary) || 0;
  const remainingAfterHire = activeSurplus - salaryNum;

  // GST and margin math
  const costNum = Math.max(0, Number(gstBaseCost) || 0);
  const marginPctNum = Math.min(95, Math.max(0, Number(desiredMargin) || 0));
  const gstSlabNum = Math.max(0, Number(calcGstRate) || 0);
  const baseSellPrice = marginPctNum > 0 ? costNum / (1 - marginPctNum / 100) : costNum;
  const gstPerUnit = baseSellPrice * (gstSlabNum / 100);
  const finalInvoicePrice = baseSellPrice + gstPerUnit;
  const marginRupees = baseSellPrice - costNum;

  const openLogModal = () => {
    setForm(makeInitialDecisionForm());
    setModalError('');
    setModalOpen(true);
  };

  const closeLogModal = () => {
    setModalOpen(false);
    setModalError('');
    setForm(makeInitialDecisionForm());
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!form.title.trim() || !form.proposed_by.trim()) {
      setModalError('Decision title and proposed by name are required.');
      return;
    }

    try {
      setSaving(true);
      await createDecision({
        title: form.title.trim(),
        category: form.category,
        proposed_by: form.proposed_by.trim(),
        expected_impact: form.expected_impact.trim(),
        status: 'pending',
        decision_date: form.decision_date,
      });
      closeLogModal();
      await onRefresh();
      onNotify?.('Decision logged');
    } catch (err) {
      setModalError(err.message || 'Unable to log decision.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (decision, nextStatus) => {
    setPageError('');
    try {
      setBusyDecisionId(decision.id);
      await updateDecision(decision.id, { status: nextStatus });
      await onRefresh();
      onNotify?.(`Decision marked ${nextStatus}`);
    } catch (err) {
      setPageError(err.message || 'Unable to update decision.');
    } finally {
      setBusyDecisionId(null);
    }
  };

  const confirmDelete = async (decision) => {
    setPageError('');
    try {
      setBusyDecisionId(decision.id);
      await deleteDecision(decision.id);
      setConfirmDeleteId(null);
      await onRefresh();
      onNotify?.('Decision removed');
    } catch (err) {
      setPageError(err.message || 'Unable to delete decision.');
    } finally {
      setBusyDecisionId(null);
    }
  };

  const handleTurnIntoDecision = async (idea) => {
    setPageError('');
    try {
      setCreatingIdea(idea.title);
      await createDecision({
        title: idea.title,
        category: idea.category,
        proposed_by: 'Owner',
        expected_impact: idea.detail,
        status: 'pending',
        decision_date: todayIsoDate(),
      });
      await onRefresh();
      onNotify?.('Added to decision log');
    } catch (err) {
      setPageError(err.message || 'Unable to add decision.');
    } finally {
      setCreatingIdea('');
    }
  };

  const handleTurnIntoTask = async (idea) => {
    setPageError('');
    try {
      setCreatingIdea(idea.title);
      await createTask({
        title: idea.title,
        assignee: 'Owner',
        department: idea.category === 'Hiring' ? 'General' : idea.category,
        priority: 'medium',
        status: 'todo',
      });
      await onRefresh();
      onNotify?.('Added to employees and tasks');
    } catch (err) {
      setPageError(err.message || 'Unable to create task.');
    } finally {
      setCreatingIdea('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
            <Compass size={20} weight="fill" />
          </span>
          <div>
            <h1 className="heading-5 text-slate-900">Business decisions</h1>
            <p className="body-6 text-slate-500">
              Clear answers, practical ₹ calculators, growth ideas, and owner decision log.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {[
              { id: 'log', label: 'Answers and log' },
              { id: 'calculators', label: 'Calculators' },
              { id: 'playbook', label: 'Growth ideas' },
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

          <button
            type="button"
            onClick={openLogModal}
            className="button-sm inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-white transition-all duration-300 hover:bg-emerald-700 active:scale-[0.98]"
          >
            <Plus size={16} weight="bold" />
            Log decision
          </button>
        </div>
      </div>

      <ErrorBanner message={error || pageError} onRetry={onRefresh} />

      {/* Tab 1: Plain English Answers and Decision Log */}
      {subTab === 'log' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Lightbulb size={18} weight="duotone" className="text-emerald-600" />
              <h2 className="title-4 text-slate-900">Key business questions answered</h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {advisor.map((item) => (
                <div
                  key={item.question}
                  className={`rounded-2xl border p-4 ${
                    TONE_STYLES[item.tone] || TONE_STYLES.neutral
                  }`}
                >
                  <div className="title-5 text-slate-900">{item.question}</div>
                  <p className="body-5 mt-2 text-slate-600">{item.answer}</p>
                </div>
              ))}
            </div>
          </div>

          <Card className="p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Compass size={18} weight="duotone" className="text-emerald-600" />
                <h2 className="title-4 text-slate-900">Owner decision log</h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <MagnifyingGlass
                    size={14}
                    weight="duotone"
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={decisionSearch}
                    onChange={(e) => setDecisionSearch(e.target.value)}
                    placeholder="Search decisions..."
                    className="caption-3 w-40 rounded-xl border border-slate-200 bg-[#FAF9F6] py-1 pr-3 pl-8 text-slate-800 outline-none focus:border-emerald-600 focus:bg-white"
                  />
                </div>

                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                  {['all', 'pending', 'approved', 'done'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`button-xsm rounded-lg px-3 py-1 capitalize transition-colors ${
                        statusFilter === st
                          ? 'bg-white font-semibold text-slate-900'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredDecisions.length === 0 ? (
              <div className="body-5 rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-500">
                {decisions.length === 0 ? (
                  <>
                    No decisions logged yet. Click <strong>Log decision</strong> or pick an idea
                    from <strong>Growth ideas</strong>.
                  </>
                ) : (
                  <>No decisions with status &ldquo;{statusFilter}&rdquo;.</>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredDecisions.map((d) => {
                  const isBusy = busyDecisionId === d.id;
                  const isConfirming = confirmDeleteId === d.id;
                  return (
                    <div
                      key={d.id}
                      className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="title-5 text-slate-900">{d.title}</span>
                          <span className="caption-5 rounded-full bg-slate-200/70 px-2 py-1 text-slate-700">
                            {d.category}
                          </span>
                          <span
                            className={`caption-5 rounded-full px-2 py-1 capitalize ${
                              d.status === 'done'
                                ? 'bg-emerald-50 text-emerald-700'
                                : d.status === 'approved'
                                  ? 'bg-[#181818] text-white'
                                  : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {d.status}
                          </span>
                        </div>
                        {d.expected_impact && (
                          <p className="body-5 mt-1 text-slate-600">{d.expected_impact}</p>
                        )}
                        <div className="caption-5 mt-1 text-slate-500">
                          Proposed by {d.proposed_by}
                          {d.decision_date ? `, ${d.decision_date}` : ''}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {d.status === 'pending' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(d, 'approved')}
                            className="button-xsm rounded-lg border border-slate-300 bg-white px-3 py-1 text-slate-800 hover:bg-slate-100 disabled:opacity-40"
                          >
                            Approve
                          </button>
                        )}
                        {d.status !== 'done' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(d, 'done')}
                            className="button-xsm inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
                          >
                            <CheckCircle size={13} weight="fill" />
                            Mark done
                          </button>
                        )}
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => confirmDelete(d)}
                              className="button-xsm rounded-lg bg-rose-600 px-2 py-1 text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(null)}
                              className="button-xsm rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-600"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(d.id)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                            title="Delete decision"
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
        </div>
      )}

      {/* Tab 2: Interactive Business Calculators */}
      {subTab === 'calculators' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Break even and pricing calculator */}
          <Card className="p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Calculator size={18} weight="duotone" />
              </span>
              <div>
                <h2 className="title-4 text-slate-900">Break even and pricing calculator</h2>
                <p className="body-5 text-slate-500">
                  Find out how many sales you need each month to cover costs.
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="caption-5 mb-1 block text-slate-600">Selling price (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 tabular-nums outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="caption-5 mb-1 block text-slate-600">Cost per sale (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                  className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 tabular-nums outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="caption-5 mb-1 block text-slate-600">
                  Monthly fixed costs (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={fixedCosts}
                  onChange={(e) => setFixedCosts(e.target.value)}
                  className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 tabular-nums outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
              {profitPerUnit <= 0 ? (
                <p className="body-5 font-semibold text-rose-600">
                  Selling price must be higher than cost per sale to make a profit.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 tabular-nums sm:grid-cols-3">
                  <div>
                    <div className="caption-5 text-slate-500">Profit / sale</div>
                    <div className="title-2 mt-1 text-emerald-700">
                      {formatCurrency(profitPerUnit)}
                    </div>
                  </div>
                  <div>
                    <div className="caption-5 text-slate-500">Break even sales</div>
                    <div className="title-2 mt-1 text-slate-900">{breakEvenUnits} / mo</div>
                  </div>
                  <div>
                    <div className="caption-5 text-slate-500">Break even revenue</div>
                    <div className="title-2 mt-1 text-slate-900">
                      {formatCurrency(breakEvenRevenue)}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Hiring Affordability Calculator */}
          <Card className="p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Sparkle size={18} weight="duotone" />
              </span>
              <div>
                <h2 className="title-4 text-slate-900">Can we afford to hire?</h2>
                <p className="body-5 text-slate-500">
                  Check if a new role fits safely within this month&apos;s profit buffer.
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="caption-5 mb-1 block text-slate-600">
                  New hire monthly salary (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={hireSalary}
                  onChange={(e) => setHireSalary(e.target.value)}
                  className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 tabular-nums outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="caption-5 mb-1 block text-slate-600">
                  Monthly profit buffer (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={monthlySurplus}
                  onChange={(e) => setMonthlySurplus(e.target.value)}
                  placeholder={`This month: ${formatCurrency(liveMonthProfit)}`}
                  className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 tabular-nums outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            {salaryNum <= 0 ? (
              <div className="body-5 mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-600">
                Enter a monthly salary above ₹0 to check hiring affordability.
              </div>
            ) : (
              <div
                className={`body-5 mt-6 rounded-xl border p-4 ${
                  remainingAfterHire >= salaryNum * 0.5
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : remainingAfterHire >= 0
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                {remainingAfterHire >= salaryNum * 0.5 ? (
                  <>
                    <div className="title-5">Safe to hire</div>
                    <p className="mt-1">
                      After paying {formatCurrency(salaryNum)}/mo, you keep a healthy{' '}
                      <strong>{formatCurrency(remainingAfterHire)}</strong> cushion and reduce team
                      overload.
                    </p>
                  </>
                ) : remainingAfterHire >= 0 ? (
                  <>
                    <div className="title-5">Tight buffer, consider part time first</div>
                    <p className="mt-1">
                      Profit covers the salary, leaving only{' '}
                      <strong>{formatCurrency(remainingAfterHire)}</strong> buffer. Start with a
                      part time or contract role.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="title-5">Not yet affordable</div>
                    <p className="mt-1">
                      You need{' '}
                      <strong>{formatCurrency(Math.abs(remainingAfterHire))}</strong> more monthly
                      profit before hiring full time safely.
                    </p>
                  </>
                )}
              </div>
            )}
          </Card>

          {/* GST and Profit Margin Pricing Calculator */}
          <Card className="p-6 lg:col-span-2">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Receipt size={18} weight="duotone" />
              </span>
              <div>
                <h2 className="title-4 text-slate-900">GST and profit margin pricing calculator</h2>
                <p className="body-5 text-slate-500">
                  Calculate base selling price, GST tax, and final Rupee customer price from your
                  unit cost.
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="caption-5 mb-1 block text-slate-600">Product cost (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={gstBaseCost}
                  onChange={(e) => setGstBaseCost(e.target.value)}
                  className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 tabular-nums outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="caption-5 mb-1 block text-slate-600">Desired margin (%)</label>
                <input
                  type="number"
                  min="0"
                  max="95"
                  value={desiredMargin}
                  onChange={(e) => setDesiredMargin(e.target.value)}
                  className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 tabular-nums outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="caption-5 mb-1 block text-slate-600">GST rate slab</label>
                <select
                  value={calcGstRate}
                  onChange={(e) => setCalcGstRate(e.target.value)}
                  className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
                >
                  <option value="0">0% (Exempt)</option>
                  <option value="5">5% GST</option>
                  <option value="12">12% GST</option>
                  <option value="18">18% GST</option>
                  <option value="28">28% GST</option>
                </select>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-[#FAF9F6] p-4 tabular-nums sm:grid-cols-4">
              <div>
                <div className="caption-5 text-slate-500">Base price</div>
                <div className="title-2 mt-1 text-slate-900">{formatCurrency(baseSellPrice)}</div>
              </div>
              <div>
                <div className="caption-5 text-slate-500">GST ({gstSlabNum}%)</div>
                <div className="title-2 mt-1 text-slate-900">{formatCurrency(gstPerUnit)}</div>
              </div>
              <div>
                <div className="caption-5 text-slate-500">Final customer price</div>
                <div className="title-2 mt-1 text-amber-700">
                  {formatCurrency(finalInvoicePrice)}
                </div>
              </div>
              <div>
                <div className="caption-5 text-slate-500">Net profit per unit</div>
                <div className="title-2 mt-1 text-emerald-700">{formatCurrency(marginRupees)}</div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Tab 3: Practical Growth Playbook */}
      {subTab === 'playbook' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {Object.entries(PLAYBOOK).map(([key, group]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPlaybookFocus(key)}
                className={`button-sm rounded-xl border px-3 py-2 transition-colors duration-300 ${
                  playbookFocus === key
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {group.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {PLAYBOOK[playbookFocus].ideas.map((idea) => {
              const isBusy = creatingIdea === idea.title;
              return (
                <Card key={idea.title} className="flex flex-col justify-between gap-4 p-6">
                  <div>
                    <span className="caption-5 rounded-full bg-emerald-50 px-2 py-1 text-emerald-700">
                      {idea.category}
                    </span>
                    <h3 className="title-4 mt-3 text-slate-900">{idea.title}</h3>
                    <p className="body-5 mt-2 text-slate-600">{idea.detail}</p>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleTurnIntoDecision(idea)}
                      className="button-xsm flex-1 rounded-xl border border-slate-200 px-3 py-2 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      + Log decision
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleTurnIntoTask(idea)}
                      className="button-xsm flex-1 rounded-xl bg-emerald-50 px-3 py-2 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                    >
                      + Add task
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Log Decision Modal */}
      <Modal
        open={modalOpen}
        onClose={closeLogModal}
        title="Log business decision"
        subtitle="Record important choices so all owners stay aligned."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="caption-4 mb-1 block text-slate-700">Decision</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Reinvest 25% of monthly profit into inventory"
              className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              >
                <option value="Finance">Finance</option>
                <option value="Equity">Equity</option>
                <option value="Growth">Growth</option>
                <option value="Hiring">Hiring</option>
                <option value="Operations">Operations</option>
              </select>
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Date</label>
              <input
                type="date"
                value={form.decision_date}
                onChange={(e) => setForm({ ...form, decision_date: e.target.value })}
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div>
            <label className="caption-4 mb-1 block text-slate-700">Proposed by</label>
            <input
              type="text"
              required
              value={form.proposed_by}
              onChange={(e) => setForm({ ...form, proposed_by: e.target.value })}
              placeholder="Owner or manager name"
              className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="caption-4 mb-1 block text-slate-700">
              Expected impact (₹ or goal)
            </label>
            <textarea
              rows={2}
              value={form.expected_impact}
              onChange={(e) => setForm({ ...form, expected_impact: e.target.value })}
              placeholder="e.g. Expected to save ₹20,000 per month or speed up delivery"
              className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
            />
          </div>

          {modalError && <p className="body-5 text-rose-600">{modalError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeLogModal}
              className="button-sm rounded-xl border border-slate-200 px-3 py-2 text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="button-sm rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save decision'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
