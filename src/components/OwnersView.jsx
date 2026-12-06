import { useState } from 'react';
import {
  ChartPieSlice,
  CheckCircle,
  PencilSimple,
  Plus,
  Scales,
  SlidersHorizontal,
  Trash,
  Warning,
} from '@phosphor-icons/react';
import {
  autoSplitOwners,
  createOwner,
  deleteOwner,
  equalSplitOwners,
  updateOwner,
} from '../api';
import { formatCurrency } from '../utils/format';
import { Card, ErrorBanner, LoadingState, Modal } from './UiPrimitives';

const EQUITY_COLORS = [
  'bg-emerald-600',
  'bg-[#181818]',
  'bg-amber-500',
  'bg-emerald-400',
  'bg-amber-300',
];

const INITIAL_OWNER_FORM = {
  name: '',
  role: 'Founder',
  capital_invested: '',
  equity_pct: '',
  monthly_draw: '0',
  status: 'active',
};

export default function OwnersView({
  data,
  loading,
  error,
  onRefresh,
  onNotify,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOwner, setEditingOwner] = useState(null);
  const [form, setForm] = useState(INITIAL_OWNER_FORM);
  const [saving, setSaving] = useState(false);
  const [splitting, setSplitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [pageError, setPageError] = useState('');
  const [modalError, setModalError] = useState('');

  // Reinvestment and profit payout planner state
  const [reinvestPct, setReinvestPct] = useState(40);
  const [simulatedProfit, setSimulatedProfit] = useState('');

  if (loading && !data) {
    return <LoadingState label="Loading owners and equity split..." />;
  }

  const owners = data?.owners || [];
  const totalEquity = data?.totalEquity ?? 0;
  const totalCapital = data?.totalCapital ?? 0;
  const netProfit = data?.netProfit ?? 0;
  const isBalanced = data?.isBalanced ?? false;

  const planningProfit =
    simulatedProfit.trim() !== '' && Number.isFinite(Number(simulatedProfit))
      ? Math.max(0, Number(simulatedProfit))
      : Math.max(0, netProfit);
  const retainedAmount = Math.round(planningProfit * (reinvestPct / 100));
  const distributableAmount = Math.max(0, planningProfit - retainedAmount);

  const openAddModal = () => {
    setEditingOwner(null);
    setForm(INITIAL_OWNER_FORM);
    setModalError('');
    setModalOpen(true);
  };

  const openEditModal = (owner) => {
    setEditingOwner(owner);
    setForm({
      name: owner.name,
      role: owner.role,
      capital_invested: String(owner.capital_invested ?? 0),
      equity_pct: String(owner.equity_pct ?? 0),
      monthly_draw: String(owner.monthly_draw ?? 0),
      status: owner.status || 'active',
    });
    setModalError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setModalError('');
    setEditingOwner(null);
    setForm(INITIAL_OWNER_FORM);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setModalError('');

    if (!form.name.trim()) {
      setModalError('Owner name is required.');
      return;
    }

    const capital = form.capital_invested === '' ? 0 : Number(form.capital_invested);
    const equity = form.equity_pct === '' ? 0 : Number(form.equity_pct);
    const draw = form.monthly_draw === '' ? 0 : Number(form.monthly_draw);

    if (!Number.isFinite(capital) || capital < 0) {
      setModalError('Capital invested must be ₹0 or greater.');
      return;
    }
    if (!Number.isFinite(equity) || equity < 0 || equity > 100) {
      setModalError('Equity % must be between 0 and 100.');
      return;
    }
    if (!Number.isFinite(draw) || draw < 0) {
      setModalError('Monthly draw must be ₹0 or greater.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      role: form.role.trim() || 'Founder',
      capital_invested: capital,
      equity_pct: equity,
      monthly_draw: draw,
      status: form.status,
    };

    try {
      setSaving(true);
      if (editingOwner) {
        await updateOwner(editingOwner.id, payload);
        onNotify?.(`Updated ${payload.name}`);
      } else {
        await createOwner(payload);
        onNotify?.(`Added owner ${payload.name}`);
      }
      closeModal();
      await onRefresh();
    } catch (err) {
      setModalError(err.message || 'Unable to save owner.');
    } finally {
      setSaving(false);
    }
  };

  const handleAutoSplit = async () => {
    setPageError('');
    try {
      setSplitting(true);
      await autoSplitOwners();
      await onRefresh();
      onNotify?.('Equity split balanced to 100% by capital invested');
    } catch (err) {
      setPageError(err.message || 'Unable to auto split equity.');
    } finally {
      setSplitting(false);
    }
  };

  const handleEqualSplit = async () => {
    setPageError('');
    try {
      setSplitting(true);
      await equalSplitOwners();
      await onRefresh();
      onNotify?.('Equity split equally across all owners');
    } catch (err) {
      setPageError(err.message || 'Unable to split equity equally.');
    } finally {
      setSplitting(false);
    }
  };

  const confirmDelete = async (owner) => {
    setPageError('');
    try {
      setDeletingId(owner.id);
      await deleteOwner(owner.id);
      setConfirmDeleteId(null);
      await onRefresh();
      onNotify?.(`Removed ${owner.name}`);
    } catch (err) {
      setPageError(err.message || 'Unable to remove owner.');
    } finally {
      setDeletingId(null);
    }
  };

  const barScale = Math.max(100, totalEquity || 100);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#181818] text-amber-400">
            <ChartPieSlice size={20} weight="fill" />
          </span>
          <div>
            <h1 className="heading-5 text-slate-900">Owners and equity split</h1>
            <p className="body-6 text-slate-500">
              Add founders or partners, split equity fairly, and plan profit payouts in ₹.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {owners.length > 0 && (
            <>
              <button
                type="button"
                disabled={splitting}
                onClick={handleEqualSplit}
                className="button-sm inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 transition-colors duration-300 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
              >
                Equal split
              </button>
              <button
                type="button"
                disabled={splitting}
                onClick={handleAutoSplit}
                className="button-sm inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 transition-colors duration-300 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
              >
                <Scales size={16} weight="duotone" className="text-emerald-600" />
                {splitting ? 'Splitting...' : 'Auto split by capital'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={openAddModal}
            className="button-sm inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-white transition-all duration-300 hover:bg-emerald-700 active:scale-[0.98]"
          >
            <Plus size={16} weight="bold" />
            Add owner
          </button>
        </div>
      </div>

      <ErrorBanner message={error || pageError} onRetry={onRefresh} />

      {owners.length > 0 && !isBalanced && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <span className="body-5 inline-flex items-center gap-2">
            <Warning size={16} weight="duotone" className="shrink-0 text-amber-600" />
            Total equity is currently <strong>{totalEquity}%</strong> (should equal{' '}
            <strong>100%</strong>). Edit percentages or click <strong>Auto split by capital</strong>.
          </span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-6">
          <div className="caption-4 text-slate-500">Total owners</div>
          <div className="title-1 mt-2 text-slate-900 tabular-nums">{owners.length}</div>
        </Card>

        <Card className="p-6">
          <div className="caption-4 text-slate-500">Capital invested</div>
          <div className="title-1 mt-2 text-slate-900 tabular-nums">
            {formatCurrency(totalCapital)}
          </div>
        </Card>

        <Card className="p-6">
          <div className="caption-4 text-slate-500">Equity allocated</div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="title-1 text-slate-900 tabular-nums">{totalEquity}%</span>
            {owners.length > 0 && (
              <span
                className={`caption-5 inline-flex items-center gap-1 rounded-full px-2 py-1 ${
                  isBalanced ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                }`}
              >
                {isBalanced ? (
                  <>
                    <CheckCircle size={12} weight="fill" /> 100% balanced
                  </>
                ) : (
                  'Needs 100%'
                )}
              </span>
            )}
          </div>
        </Card>

        <Card className="p-6">
          <div className="caption-4 text-slate-500">Current net profit</div>
          <div className="title-1 mt-2 text-emerald-700 tabular-nums">
            {formatCurrency(netProfit)}
          </div>
        </Card>
      </div>

      {/* Visual Equity Breakdown Bar */}
      <Card className="p-6">
        <div className="flex items-center gap-2">
          <ChartPieSlice size={18} weight="duotone" className="text-emerald-600" />
          <h2 className="title-4 text-slate-900">Ownership split bar</h2>
        </div>

        {owners.length === 0 ? (
          <div className="body-5 mt-4 rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-500">
            No owners added yet. Click <strong>Add owner</strong> to set up your cap table.
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
              {owners.map((owner, idx) => (
                <div
                  key={owner.id}
                  style={{ width: `${(Math.max(0, owner.equity_pct) / barScale) * 100}%` }}
                  className={`shrink-0 ${EQUITY_COLORS[idx % EQUITY_COLORS.length]} transition-all duration-300`}
                  title={`${owner.name}: ${owner.equity_pct}%`}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-4">
              {owners.map((owner, idx) => (
                <div key={owner.id} className="body-5 inline-flex items-center gap-2 text-slate-700">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${EQUITY_COLORS[idx % EQUITY_COLORS.length]}`}
                  />
                  <span className="font-semibold">{owner.name}</span>
                  <span className="text-slate-500 tabular-nums">{owner.equity_pct}%</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Reinvestment and Profit Payout Planner */}
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <SlidersHorizontal size={16} weight="duotone" />
            </span>
            <div>
              <h2 className="title-4 text-slate-900">
                Profit reinvestment and owner payout planner
              </h2>
              <p className="body-5 text-slate-500">
                Test how much profit to keep in the business compared to owner payouts.
              </p>
            </div>
          </div>

          <div className="w-full sm:w-56">
            <label className="caption-5 mb-1 block text-slate-600">
              Simulate profit (₹), optional
            </label>
            <input
              type="number"
              min="0"
              step="1000"
              value={simulatedProfit}
              onChange={(e) => setSimulatedProfit(e.target.value)}
              placeholder={`Live: ${formatCurrency(Math.max(0, netProfit))}`}
              className="body-5 w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 tabular-nums outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="caption-4 flex items-center justify-between text-slate-700">
              <span>Keep for business growth: {reinvestPct}%</span>
              <span>Owner payout: {100 - reinvestPct}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={reinvestPct}
              onChange={(e) => setReinvestPct(Number(e.target.value))}
              className="mt-3 w-full accent-emerald-600"
            />
            <div className="mt-4 grid grid-cols-1 gap-3 tabular-nums sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="caption-5 text-slate-500">Retained in business</div>
                <div className="title-4 mt-1 text-slate-900">{formatCurrency(retainedAmount)}</div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="caption-5 text-slate-500">Distributable to owners</div>
                <div className="title-4 mt-1 text-emerald-700">
                  {formatCurrency(distributableAmount)}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="title-5 text-slate-900">Estimated payout per owner</div>
            {owners.length === 0 ? (
              <p className="body-5 mt-4 text-slate-500">
                Add owners to calculate individual ₹ payouts.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {owners.map((owner) => {
                  const payout = Math.round(distributableAmount * (owner.equity_pct / 100));
                  return (
                    <div
                      key={owner.id}
                      className="body-5 flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 tabular-nums"
                    >
                      <span className="font-medium text-slate-800">
                        {owner.name} <span className="text-slate-500">({owner.equity_pct}%)</span>
                      </span>
                      <span className="font-semibold text-emerald-700">
                        {formatCurrency(payout)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Owner Directory */}
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="title-4 text-slate-900">Owner directory and full profit share</h2>
          <span className="caption-5 text-slate-500">{owners.length} listed</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-y-2 text-left">
            <thead>
              <tr className="caption-5 uppercase tracking-wider text-slate-500">
                <th className="px-3 py-2">Owner</th>
                <th className="px-3 py-2">Involvement</th>
                <th className="px-3 py-2 text-right">Capital invested</th>
                <th className="px-3 py-2 text-right">Equity %</th>
                <th className="px-3 py-2 text-right">Monthly draw</th>
                <th className="px-3 py-2 text-right">Full profit share</th>
                <th className="px-3 py-2 text-right">Annual take home</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {owners.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="body-5 rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-500"
                  >
                    Add your first owner or founder above.
                  </td>
                </tr>
              ) : (
                owners.map((owner, idx) => {
                  const isDeleting = deletingId === owner.id;
                  const isConfirming = confirmDeleteId === owner.id;
                  return (
                    <tr
                      key={owner.id}
                      className="rounded-xl bg-slate-50/60 transition-colors hover:bg-slate-50"
                    >
                      <td className="rounded-l-xl px-3 py-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${EQUITY_COLORS[idx % EQUITY_COLORS.length]}`}
                          />
                          <div>
                            <div className="body-5 font-semibold text-slate-900">{owner.name}</div>
                            <div className="caption-5 text-slate-500">{owner.role}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`caption-5 inline-flex rounded-full px-2 py-1 ${
                            owner.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {owner.status === 'active' ? 'Active partner' : 'Silent investor'}
                        </span>
                      </td>
                      <td className="body-5 px-3 py-3 text-right text-slate-700 tabular-nums">
                        {formatCurrency(owner.capital_invested)}
                      </td>
                      <td className="body-5 px-3 py-3 text-right font-semibold text-slate-900 tabular-nums">
                        {owner.equity_pct}%
                      </td>
                      <td className="body-5 px-3 py-3 text-right text-slate-600 tabular-nums">
                        {formatCurrency(owner.monthly_draw)}
                      </td>
                      <td
                        className={`body-5 px-3 py-3 text-right font-semibold tabular-nums ${
                          owner.profitShare >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {formatCurrency(owner.profitShare)}
                      </td>
                      <td className="body-5 px-3 py-3 text-right font-semibold text-slate-900 tabular-nums">
                        {formatCurrency((owner.monthly_draw || 0) * 12 + (owner.profitShare || 0))}
                      </td>
                      <td className="rounded-r-xl px-3 py-3 text-right">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => confirmDelete(owner)}
                              className="button-xsm rounded-lg bg-rose-600 px-2 py-1 text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              {isDeleting ? 'Removing...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="button-xsm rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-600 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => openEditModal(owner)}
                              className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-slate-800 disabled:opacity-40"
                              title="Edit owner"
                            >
                              <PencilSimple size={15} weight="duotone" />
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(owner.id)}
                              className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                              title="Delete owner"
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

      {/* Add / Edit Owner Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editingOwner ? `Edit ${editingOwner.name}` : 'Add business owner'}
        subtitle="Enter ownership details in Indian Rupees (₹)."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Owner name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Rohan Sharma"
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Role</label>
              <input
                type="text"
                required
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder="Founder / Partner"
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Capital invested (₹)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.capital_invested}
                onChange={(e) => setForm({ ...form, capital_invested: e.target.value })}
                placeholder="500000"
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Equity (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.equity_pct}
                onChange={(e) => setForm({ ...form, equity_pct: e.target.value })}
                placeholder="50"
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">
                Monthly draw / salary (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.monthly_draw}
                onChange={(e) => setForm({ ...form, monthly_draw: e.target.value })}
                placeholder="0"
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Involvement</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
              >
                <option value="active">Active partner</option>
                <option value="silent">Silent investor</option>
              </select>
            </div>
          </div>

          {modalError && <p className="body-5 text-rose-600">{modalError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="button-sm rounded-xl border border-slate-200 px-3 py-2 text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="button-sm rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingOwner ? 'Update owner' : 'Save owner'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
