import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Buildings,
  CalendarBlank,
  ChartPieSlice,
  CheckCircle,
  Circle,
  Clock,
  Compass,
  CurrencyInr,
  Handshake,
  Plus,
  Printer,
  Target,
  Trash,
  TrendUp,
  UsersThree,
} from '@phosphor-icons/react';
import { createGoal, deleteGoal, updateGoal } from '../api';
import {
  formatCompactRupee,
  formatCurrency,
  formatGoalValue,
  formatMonthLabel,
} from '../utils/format';
import { Card, ErrorBanner, LoadingState, Modal } from './UiPrimitives';

const EQUITY_COLORS = [
  'bg-emerald-600',
  'bg-[#181818]',
  'bg-amber-500',
  'bg-emerald-400',
  'bg-amber-300',
];

function CashflowChart({ data = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data.length) {
    return (
      <div className="caption-4 flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-[#FAF9F6] text-slate-400">
        No money entries yet. Add entries in Money to see your monthly cashflow.
      </div>
    );
  }

  const width = 620;
  const height = 220;
  const pad = { top: 18, right: 16, bottom: 32, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const rawMax = Math.max(
    1000,
    ...data.map((d) => Math.max(Number(d.revenue) || 0, Number(d.expenses) || 0))
  );
  const magnitude = 10 ** Math.max(2, Math.floor(Math.log10(rawMax)) - 1);
  const maxVal = Math.ceil((rawMax * 1.15) / magnitude) * magnitude;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((r) => ({
    value: Math.round(maxVal * r),
    y: pad.top + plotH - r * plotH,
  }));

  const slotW = plotW / data.length;
  const barW = Math.min(26, Math.max(12, slotW * 0.24));
  const gap = Math.min(8, Math.max(4, barW * 0.28));
  const baseY = pad.top + plotH;
  const active = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="caption-4 flex items-center gap-4 text-slate-500">
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-sm bg-emerald-600" />
            Money in
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-sm bg-[#181818]" />
            Money out
          </span>
        </div>

        {active ? (
          <div className="caption-4 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-[#FAF9F6] px-3 py-1 text-slate-700 tabular-nums">
            <span className="caption-3 text-slate-900">{formatMonthLabel(active.month)}</span>
            <span className="text-emerald-700">In {formatCurrency(active.revenue)}</span>
            <span className="text-slate-500">Out {formatCurrency(active.expenses)}</span>
            <span
              className={
                active.profit >= 0 ? 'caption-3 text-emerald-700' : 'caption-3 text-rose-600'
              }
            >
              Net {formatCurrency(active.profit)}
            </span>
          </div>
        ) : (
          <span className="caption-5 text-slate-400">Hover a month to inspect</span>
        )}
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="h-48 w-full select-none overflow-visible">
        {ticks.map((t) => (
          <g key={t.value}>
            <line
              x1={pad.left}
              y1={t.y}
              x2={width - pad.right}
              y2={t.y}
              stroke="#e2e8f0"
              strokeDasharray={t.value === 0 ? undefined : '3 4'}
              strokeWidth="1"
            />
            <text
              x={pad.left - 8}
              y={t.y + 4}
              textAnchor="end"
              className="fill-slate-400 text-xs tabular-nums"
            >
              {formatCompactRupee(t.value)}
            </text>
          </g>
        ))}

        {data.map((d, idx) => {
          const cx = pad.left + slotW * idx + slotW / 2;
          const revVal = Number(d.revenue) || 0;
          const expVal = Number(d.expenses) || 0;
          const revH = revVal > 0 ? Math.max(2, (revVal / maxVal) * plotH) : 0;
          const expH = expVal > 0 ? Math.max(2, (expVal / maxVal) * plotH) : 0;
          const isHovered = hoveredIdx === idx;

          return (
            <g
              key={d.month}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={pad.left + slotW * idx + 4}
                y={pad.top}
                width={Math.max(1, slotW - 8)}
                height={plotH}
                rx="6"
                fill={isHovered ? '#FAF9F6' : 'transparent'}
              />
              {revH > 0 && (
                <rect
                  x={cx - barW - gap / 2}
                  y={baseY - revH}
                  width={barW}
                  height={revH}
                  rx="4"
                  fill={isHovered ? '#047857' : '#059669'}
                />
              )}
              {expH > 0 && (
                <rect
                  x={cx + gap / 2}
                  y={baseY - expH}
                  width={barW}
                  height={expH}
                  rx="4"
                  fill={isHovered ? '#181818' : '#334155'}
                />
              )}
              <text
                x={cx}
                y={baseY + 18}
                textAnchor="middle"
                className={`text-xs ${
                  isHovered ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                }`}
              >
                {formatMonthLabel(d.month)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const INITIAL_GOAL_FORM = {
  title: '',
  metric_type: 'revenue',
  current_value: '',
  target_value: '',
  unit: '₹',
  deadline: '',
};

export default function HomeView({
  data,
  currentUser,
  loading,
  error,
  onRefresh,
  onNavigate,
  onNotify,
}) {
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalForm, setGoalForm] = useState(INITIAL_GOAL_FORM);
  const [goalSaving, setGoalSaving] = useState(false);
  const [goalModalError, setGoalModalError] = useState('');
  const [pageError, setPageError] = useState('');
  const [updatingGoalId, setUpdatingGoalId] = useState(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(now);
  const formattedTime = new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now);

  if (loading && !data) {
    return <LoadingState label="Loading business summary..." />;
  }

  const kpis = data?.kpis || {};
  const monthlyTrend = data?.monthlyTrend || [];
  const goals = data?.goals || [];
  const ownersSummary = data?.ownersSummary || { owners: [], totalEquity: 0, isBalanced: false };
  const recentDecisions = data?.recentDecisions || [];
  const pendingSummary = data?.pendingSummary || { toReceive: 0, toPay: 0, pendingCount: 0 };
  const departmentsPreview = data?.departmentsPreview || [];
  const setup = data?.setupProgress || {};

  const setupSteps = [
    {
      done: Boolean(setup.hasDepartments),
      title: 'Create departments',
      hint: 'Set department heads and ₹ budgets',
      tab: 'departments',
    },
    {
      done: Boolean(setup.hasWork),
      title: 'Add employees and tasks',
      hint: 'Assign staff, salaries, and fair hours',
      tab: 'tasks-team',
    },
    {
      done: Boolean(setup.hasOwners),
      title: 'Add owners and equity',
      hint: 'Set founder shares and capital (₹)',
      tab: 'owners',
    },
    {
      done: Boolean(setup.hasMoney),
      title: 'Log financial records',
      hint: 'Record sales, expenses, and GST',
      tab: 'money',
    },
    {
      done: Boolean(setup.hasDecisionsOrGoals),
      title: 'Log a business decision',
      hint: 'Record pricing, hiring, and growth choices',
      tab: 'decisions',
    },
  ];
  const completedSteps = setupSteps.filter((s) => s.done).length;

  const openGoalModal = () => {
    setGoalForm(INITIAL_GOAL_FORM);
    setGoalModalError('');
    setGoalModalOpen(true);
  };

  const closeGoalModal = () => {
    setGoalModalOpen(false);
    setGoalModalError('');
    setGoalForm(INITIAL_GOAL_FORM);
  };

  const handleGoalSubmit = async (e) => {
    e.preventDefault();
    setGoalModalError('');
    const targetVal = Number(goalForm.target_value);
    const currentVal = goalForm.current_value === '' ? 0 : Number(goalForm.current_value);
    if (!goalForm.title.trim()) {
      setGoalModalError('Goal title is required.');
      return;
    }
    if (!Number.isFinite(targetVal) || targetVal <= 0) {
      setGoalModalError('Target must be greater than 0.');
      return;
    }
    if (!Number.isFinite(currentVal) || currentVal < 0) {
      setGoalModalError('Current progress must be 0 or greater.');
      return;
    }
    try {
      setGoalSaving(true);
      await createGoal({
        title: goalForm.title.trim(),
        metric_type: goalForm.metric_type,
        current_value: currentVal,
        target_value: targetVal,
        unit: goalForm.unit,
        deadline: goalForm.deadline || null,
      });
      closeGoalModal();
      await onRefresh();
      onNotify?.('Goal added');
    } catch (err) {
      setGoalModalError(err.message || 'Unable to save goal.');
    } finally {
      setGoalSaving(false);
    }
  };

  const handleStepGoal = async (goal) => {
    setPageError('');
    const step =
      goal.unit === '₹' || goal.unit === '$'
        ? Math.max(1000, Math.round(goal.target_value * 0.05))
        : goal.unit === '%'
          ? 5
          : 1;
    const nextValue = Math.min(goal.target_value, Number(goal.current_value || 0) + step);
    try {
      setUpdatingGoalId(goal.id);
      await updateGoal(goal.id, { current_value: nextValue });
      await onRefresh();
      onNotify?.(`Updated "${goal.title}"`);
    } catch (err) {
      setPageError(err.message || 'Unable to update goal.');
      onNotify?.(err.message || 'Unable to update goal', 'error');
    } finally {
      setUpdatingGoalId(null);
    }
  };

  const handleDeleteGoal = async (goal) => {
    setPageError('');
    try {
      setUpdatingGoalId(goal.id);
      await deleteGoal(goal.id);
      await onRefresh();
      onNotify?.(`Removed goal "${goal.title}"`);
    } catch (err) {
      setPageError(err.message || 'Unable to delete goal.');
    } finally {
      setUpdatingGoalId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Command Banner Header */}
      <div className="rounded-2xl border border-[#272727] bg-[#181818] p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="caption-3 rounded-full bg-emerald-600 px-3 py-1 text-white">
                {currentUser?.business_name || 'Business Workspace'}
              </span>
              {currentUser?.city && (
                <span className="caption-4 rounded-full bg-[#272727] px-3 py-1 text-slate-300">
                  {currentUser.city}
                </span>
              )}
            </div>
            <h1 className="heading-4 mt-3 text-white">
              {currentUser
                ? `Welcome back, ${currentUser.full_name}`
                : 'Business summary'}
            </h1>
            <p className="body-6 mt-1 text-slate-300">
              Your money, departments, owners, decisions, and team in one calm view.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-3">
            <div className="caption-4 inline-flex items-center gap-3 rounded-xl border border-[#313131] bg-[#1F1F1F] px-3 py-2 text-slate-200 tabular-nums">
              <span className="inline-flex items-center gap-2">
                <CalendarBlank size={15} weight="duotone" className="text-emerald-400" />
                {formattedDate}
              </span>
              <span className="inline-flex items-center gap-2 font-semibold text-white">
                <Clock size={15} weight="duotone" className="text-amber-400" />
                {formattedTime}
              </span>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="button-sm inline-flex items-center gap-2 rounded-xl border border-[#313131] bg-[#272727] px-3 py-2 text-white transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#313131] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 active:scale-[0.98]"
            >
              <Printer size={16} weight="duotone" className="text-slate-300" />
              Print report
            </button>
            <button
              type="button"
              onClick={() => onNavigate('money', { subTab: 'cashbook', openModal: 'entry' })}
              className="button-sm inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 active:scale-[0.98]"
            >
              <Plus size={16} weight="bold" />
              Add money entry
            </button>
          </div>
        </div>
      </div>

      {/* Quick Actions Bar */}
      <div className="no-print flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3">
        <span className="caption-3 px-2 text-slate-500">Quick actions:</span>
        <button
          type="button"
          onClick={() => onNavigate('money', { subTab: 'cashbook', openModal: 'entry' })}
          className="button-xsm inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-800 hover:bg-emerald-100"
        >
          <CurrencyInr size={13} weight="bold" />
          Log sale or expense
        </button>
        <button
          type="button"
          onClick={() => onNavigate('money', { subTab: 'pending' })}
          className="button-xsm inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1 text-amber-800 hover:bg-amber-100"
        >
          Manage pending dues
        </button>
        <button
          type="button"
          onClick={() => onNavigate('tasks-team', { subTab: 'employees' })}
          className="button-xsm inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#FAF9F6] px-3 py-1 text-slate-800 hover:bg-slate-100"
        >
          <UsersThree size={13} weight="fill" />
          Employees and payroll
        </button>
        <button
          type="button"
          onClick={() => onNavigate('departments')}
          className="button-xsm inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#FAF9F6] px-3 py-1 text-slate-800 hover:bg-slate-100"
        >
          <Buildings size={13} weight="fill" />
          Departments
        </button>
        <button
          type="button"
          onClick={() => onNavigate('decisions')}
          className="button-xsm inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#FAF9F6] px-3 py-1 text-slate-800 hover:bg-slate-100"
        >
          <Compass size={13} weight="fill" />
          Calculators and log
        </button>
      </div>

      <ErrorBanner message={error || pageError} onRetry={onRefresh} />

      {/* Guided Start Here Checklist */}
      {completedSteps < setupSteps.length && (
        <Card className="no-print border-emerald-200 bg-emerald-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="title-4 text-slate-900">Start here: quick business setup</h2>
              <p className="caption-5 text-slate-600">
                Complete these 5 simple steps to connect your departments, team, and finances.
              </p>
            </div>
            <span className="caption-3 rounded-full bg-white px-3 py-1 text-emerald-800 tabular-nums">
              {completedSteps} of {setupSteps.length} done
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {setupSteps.map((step, idx) => (
              <button
                key={step.title}
                type="button"
                onClick={() => onNavigate(step.tab)}
                className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  step.done
                    ? 'border-emerald-200 bg-white/80'
                    : 'border-slate-200 bg-white hover:border-emerald-300'
                }`}
              >
                {step.done ? (
                  <CheckCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-emerald-600" />
                ) : (
                  <Circle size={18} weight="regular" className="mt-0.5 shrink-0 text-slate-300" />
                )}
                <div>
                  <div
                    className={`caption-3 ${
                      step.done ? 'text-emerald-800 line-through' : 'text-slate-900'
                    }`}
                  >
                    {idx + 1}. {step.title}
                  </div>
                  <div className="caption-5 mt-1 text-slate-500">{step.hint}</div>
                </div>
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* 4 Summary Cards (Crisp white surface + vivid solid icon badges) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="caption-4 flex items-center justify-between text-slate-500">
            <span>Money in (Revenue)</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <CurrencyInr size={16} weight="bold" />
            </span>
          </div>
          <div className="heading-5 mt-3 text-slate-900 tabular-nums">
            {formatCurrency(kpis.totalRevenue)}
          </div>
        </Card>

        <Card className="p-4">
          <div className="caption-4 flex items-center justify-between text-slate-500">
            <span>Money out (Expenses)</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#181818] text-white">
              <CurrencyInr size={16} weight="bold" />
            </span>
          </div>
          <div className="heading-5 mt-3 text-slate-900 tabular-nums">
            {formatCurrency(kpis.totalExpenses)}
          </div>
        </Card>

        <Card className="p-4">
          <div className="caption-4 flex items-center justify-between text-slate-500">
            <span>Net profit</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <TrendUp size={16} weight="bold" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="heading-5 text-slate-900 tabular-nums">
              {formatCurrency(kpis.netProfit)}
            </span>
            <span className="caption-3 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700 tabular-nums">
              {kpis.profitMargin ?? 0}%
            </span>
          </div>
          {(kpis.netGstPayable ?? 0) !== 0 && (
            <div className="caption-5 mt-1 text-slate-500 tabular-nums">
              After GST: {formatCurrency(kpis.netProfitAfterGst)}
            </div>
          )}
        </Card>

        <Card className="p-4">
          <div className="caption-4 flex items-center justify-between text-slate-500">
            <span>Team health</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-slate-950">
              <Handshake size={16} weight="fill" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="heading-5 text-slate-900 tabular-nums">
              {kpis.sdg8Score ?? 0}
              <span className="body-6 text-slate-400">/100</span>
            </span>
            <span className="caption-5 text-slate-500 tabular-nums">
              Tasks {kpis.tasksDone ?? 0}/{kpis.tasksTotal ?? 0}
            </span>
          </div>
        </Card>
      </div>

      {/* Pending Dues Strip */}
      {pendingSummary.pendingCount > 0 && (
        <div className="caption-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span className="caption-3 text-slate-800">
              Pending bills and dues ({pendingSummary.pendingCount}):
            </span>
            {pendingSummary.overdueCount > 0 && (
              <span className="caption-5 rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                {pendingSummary.overdueCount} overdue
              </span>
            )}
            <span className="text-emerald-700">
              To receive: <strong>{formatCurrency(pendingSummary.toReceive)}</strong>
            </span>
            <span className="text-rose-600">
              To pay: <strong>{formatCurrency(pendingSummary.toPay)}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('money', { subTab: 'pending' })}
            className="no-print button-xsm inline-flex items-center gap-1 text-emerald-700 hover:underline"
          >
            Manage dues <ArrowRight size={14} weight="bold" />
          </button>
        </div>
      )}

      {/* Monthly Cashflow + Departments Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <div className="mb-4">
            <h2 className="title-4 text-slate-900">Monthly cashflow</h2>
            <p className="caption-5 text-slate-500">Money in compared with money out</p>
          </div>
          <CashflowChart data={monthlyTrend} />
        </Card>

        <Card className="flex flex-col justify-between p-6">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Buildings size={18} weight="duotone" className="text-emerald-600" />
                <h2 className="title-4 text-slate-900">Departments</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('departments')}
                className="no-print button-xsm inline-flex items-center gap-1 text-emerald-700 hover:underline"
              >
                Manage <ArrowRight size={14} weight="bold" />
              </button>
            </div>

            {departmentsPreview.length === 0 ? (
              <div className="caption-5 mt-4 rounded-xl border border-dashed border-slate-200 bg-[#FAF9F6] py-8 text-center text-slate-400">
                No departments yet. Create departments to track team payroll and budgets.
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                {departmentsPreview.map((dept) => (
                  <div
                    key={dept.id}
                    className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-3"
                  >
                    <div className="caption-4 flex items-center justify-between">
                      <span className="caption-3 text-slate-900">{dept.name}</span>
                      <span className="text-slate-500 tabular-nums">
                        {dept.employeeCount} staff
                      </span>
                    </div>
                    <div className="caption-5 mt-1 flex items-center justify-between text-slate-500 tabular-nums">
                      <span>This mo: {formatCurrency(dept.currentMonthExpenses ?? 0)}</span>
                      <span>Budget: {formatCurrency(dept.monthly_budget)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="caption-4 mt-4 rounded-xl bg-[#FAF9F6] px-3 py-2 text-slate-600 tabular-nums">
            Monthly payroll:{' '}
            <strong className="text-slate-900">
              {formatCurrency(kpis.monthlyPayroll ?? 0)}
            </strong>{' '}
            ({kpis.activeEmployees ?? 0} active)
          </div>
        </Card>
      </div>

      {/* Decisions & Equity Snapshot */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="flex flex-col justify-between p-6">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass size={18} weight="duotone" className="text-emerald-600" />
                <h2 className="title-4 text-slate-900">Business decisions</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('decisions')}
                className="no-print button-xsm inline-flex items-center gap-1 text-emerald-700 hover:underline"
              >
                Open decisions <ArrowRight size={14} weight="bold" />
              </button>
            </div>

            {recentDecisions.length === 0 ? (
              <div className="caption-5 mt-4 rounded-xl border border-dashed border-slate-200 bg-[#FAF9F6] py-8 text-center text-slate-400">
                No decisions logged yet. Use Decisions for calculators, growth ideas, and logs.
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                {recentDecisions.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#FAF9F6] p-3"
                  >
                    <div className="min-w-0">
                      <div className="caption-3 truncate text-slate-800">{d.title}</div>
                      <div className="caption-5 text-slate-500">
                        {d.category} · by {d.proposed_by}
                      </div>
                    </div>
                    <span
                      className={`caption-3 shrink-0 rounded-full px-2 py-0.5 capitalize ${
                        d.status === 'done'
                          ? 'bg-emerald-50 text-emerald-700'
                          : d.status === 'approved'
                            ? 'bg-slate-900 text-white'
                            : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {d.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-6">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ChartPieSlice size={18} weight="duotone" className="text-emerald-600" />
                <h2 className="title-4 text-slate-900">Owners and equity split</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('owners')}
                className="no-print button-xsm inline-flex items-center gap-1 text-emerald-700 hover:underline"
              >
                Manage owners <ArrowRight size={14} weight="bold" />
              </button>
            </div>

            {ownersSummary.owners.length === 0 ? (
              <div className="caption-5 mt-4 rounded-xl border border-dashed border-slate-200 bg-[#FAF9F6] py-8 text-center text-slate-400">
                No owners added yet. Add founders and partners in Owners and Equity.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                  {ownersSummary.owners.map((o, idx) => {
                    const total = Math.max(100, ownersSummary.totalEquity || 100);
                    return (
                      <div
                        key={o.id}
                        style={{ width: `${(Math.max(0, o.equity_pct) / total) * 100}%` }}
                        className={EQUITY_COLORS[idx % EQUITY_COLORS.length]}
                        title={`${o.name}: ${o.equity_pct}%`}
                      />
                    );
                  })}
                </div>
                <div className="space-y-2">
                  {ownersSummary.owners.map((o, idx) => (
                    <div
                      key={o.id}
                      className="caption-4 flex items-center justify-between rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                        <span
                          className={`h-2 w-2 rounded-full ${EQUITY_COLORS[idx % EQUITY_COLORS.length]}`}
                        />
                        {o.name}
                        <span className="text-slate-400">({o.equity_pct}%)</span>
                      </span>
                      <span className="caption-3 text-slate-700 tabular-nums">
                        {formatCurrency(o.profitShare)} share
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Business Goals */}
      <Card className="p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Target size={18} weight="duotone" className="text-emerald-600" />
            <h2 className="title-4 text-slate-900">Business goals</h2>
          </div>
          <button
            type="button"
            onClick={openGoalModal}
            className="no-print button-xsm inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 transition-colors duration-300 hover:bg-slate-50"
          >
            <Plus size={14} weight="bold" className="text-emerald-600" />
            Add goal
          </button>
        </div>

        {goals.length === 0 ? (
          <div className="caption-5 mt-4 rounded-xl border border-dashed border-slate-200 bg-[#FAF9F6] py-6 text-center text-slate-400">
            No goals set yet.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {goals.map((goal) => {
              const target = Number(goal.target_value) || 1;
              const current = Number(goal.current_value) || 0;
              const pct = Math.min(100, Math.round((current / target) * 100));
              const isDone = current >= target;
              const isBusy = updatingGoalId === goal.id;

              return (
                <div
                  key={goal.id}
                  className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-4"
                >
                  <div className="caption-3 flex items-center justify-between gap-2">
                    <span className="text-slate-900">{goal.title}</span>
                    <div className="flex items-center gap-1">
                      <span className="text-emerald-700 tabular-nums">{pct}%</span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteGoal(goal)}
                        className="no-print rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                        title="Delete goal"
                      >
                        <Trash size={14} weight="bold" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="caption-5 mt-3 flex items-center justify-between text-slate-500 tabular-nums">
                    <span>
                      {formatGoalValue(current, goal.unit)} / {formatGoalValue(target, goal.unit)}
                    </span>
                    {!isDone ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStepGoal(goal)}
                        className="no-print caption-3 rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-700 hover:text-emerald-700 disabled:opacity-40"
                      >
                        {isBusy ? '...' : '+ Update'}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle size={14} weight="fill" /> Done
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Add Goal Modal */}
      <Modal
        open={goalModalOpen}
        onClose={closeGoalModal}
        title="Add business goal"
        subtitle="Track a clear Rupee, task, or training target."
      >
        <form onSubmit={handleGoalSubmit} className="space-y-4">
          <div>
            <label className="caption-4 mb-1 block text-slate-700">Goal title</label>
            <input
              type="text"
              required
              value={goalForm.title}
              onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
              placeholder="e.g. Monthly sales target"
              className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Type</label>
              <select
                value={goalForm.metric_type}
                onChange={(e) => {
                  const metric = e.target.value;
                  const unit = metric === 'revenue' ? '₹' : metric === 'completion' ? '%' : 'hrs';
                  setGoalForm({ ...goalForm, metric_type: metric, unit });
                }}
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              >
                <option value="revenue">Revenue (₹)</option>
                <option value="completion">Task completion (%)</option>
                <option value="training">Team training (hrs)</option>
              </select>
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Deadline</label>
              <input
                type="date"
                value={goalForm.deadline}
                onChange={(e) => setGoalForm({ ...goalForm, deadline: e.target.value })}
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">
                Current ({goalForm.unit})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={goalForm.current_value}
                onChange={(e) => setGoalForm({ ...goalForm, current_value: e.target.value })}
                placeholder="0"
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">
                Target ({goalForm.unit})
              </label>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                value={goalForm.target_value}
                onChange={(e) => setGoalForm({ ...goalForm, target_value: e.target.value })}
                placeholder="500000"
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {goalModalError && <p className="caption-4 text-rose-600">{goalModalError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeGoalModal}
              className="button-xsm rounded-xl border border-slate-200 px-3 py-2 text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={goalSaving}
              className="button-xsm rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {goalSaving ? 'Saving...' : 'Save goal'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
