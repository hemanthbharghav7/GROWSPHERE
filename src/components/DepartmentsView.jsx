import { useState } from 'react';
import {
  ArrowRight,
  Buildings,
  Crown,
  ListChecks,
  PencilSimple,
  Plus,
  Trash,
  UserMinus,
  UserPlus,
  UsersThree,
  Warning,
} from '@phosphor-icons/react';
import {
  createDepartment,
  createTeamMember,
  deleteDepartment,
  updateDepartment,
  updateTeamMember,
} from '../api';
import { formatCurrency, todayIsoDate } from '../utils/format';
import { Card, ErrorBanner, LoadingState, Modal } from './UiPrimitives';

const INITIAL_DEPT_FORM = {
  name: '',
  head_name: '',
  monthly_budget: '',
  description: '',
};

const INITIAL_QUICK_EMP = {
  name: '',
  role: '',
  monthly_salary: '',
  employment_type: 'Full Time',
};

export default function DepartmentsView({
  data,
  loading,
  error,
  onRefresh,
  onNotify,
  onNavigate,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [form, setForm] = useState(INITIAL_DEPT_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [pageError, setPageError] = useState('');
  const [modalError, setModalError] = useState('');

  // Department <-> Employee Mapping Modal
  const [teamModalDeptId, setTeamModalDeptId] = useState(null);
  const [quickEmp, setQuickEmp] = useState(INITIAL_QUICK_EMP);
  const [teamBusyId, setTeamBusyId] = useState(null);
  const [teamModalError, setTeamModalError] = useState('');
  const [addingQuickEmp, setAddingQuickEmp] = useState(false);

  if (loading && !data) {
    return <LoadingState label="Loading departments..." />;
  }

  const departments = data?.departments || [];
  const unassignedEmployees = data?.unassignedEmployees || [];
  const allEmployees = data?.allEmployees || [];
  const summary = data?.summary || {};
  const currentMonth = data?.currentMonth || '';

  const activeTeamDept =
    teamModalDeptId !== null ? departments.find((d) => d.id === teamModalDeptId) || null : null;

  const openAdd = () => {
    setEditingDept(null);
    setForm(INITIAL_DEPT_FORM);
    setModalError('');
    setModalOpen(true);
  };

  const openEdit = (dept) => {
    setEditingDept(dept);
    setForm({
      name: dept.name,
      head_name: dept.head_name || '',
      monthly_budget: String(dept.monthly_budget ?? 0),
      description: dept.description || '',
    });
    setModalError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setModalError('');
    setEditingDept(null);
    setForm(INITIAL_DEPT_FORM);
  };

  const openTeamModal = (dept) => {
    setTeamModalDeptId(dept.id);
    setQuickEmp(INITIAL_QUICK_EMP);
    setTeamModalError('');
  };

  const closeTeamModal = () => {
    setTeamModalDeptId(null);
    setQuickEmp(INITIAL_QUICK_EMP);
    setTeamModalError('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!form.name.trim()) {
      setModalError('Department name is required.');
      return;
    }

    const budgetVal = form.monthly_budget === '' ? 0 : Number(form.monthly_budget);
    if (!Number.isFinite(budgetVal) || budgetVal < 0) {
      setModalError('Monthly budget must be ₹0 or greater.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      head_name: form.head_name.trim(),
      monthly_budget: budgetVal,
      description: form.description.trim(),
    };

    try {
      setSaving(true);
      if (editingDept) {
        await updateDepartment(editingDept.id, payload);
        onNotify?.(`Updated ${payload.name} department`);
      } else {
        await createDepartment(payload);
        onNotify?.(`Created ${payload.name} department`);
      }
      closeModal();
      await onRefresh();
    } catch (err) {
      setModalError(err.message || 'Unable to save department.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (dept) => {
    setPageError('');
    try {
      setDeletingId(dept.id);
      await deleteDepartment(dept.id);
      setConfirmDeleteId(null);
      await onRefresh();
      onNotify?.(`Deleted ${dept.name} department`);
    } catch (err) {
      setPageError(err.message || 'Unable to delete department.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleAssignEmployee = async (emp, nextDepartmentName) => {
    setPageError('');
    setTeamModalError('');
    try {
      setTeamBusyId(emp.id);
      await updateTeamMember(emp.id, { department: nextDepartmentName });
      await onRefresh();
      onNotify?.(
        nextDepartmentName === 'General'
          ? `Moved ${emp.name} to General`
          : `Assigned ${emp.name} to ${nextDepartmentName}`
      );
    } catch (err) {
      const msg = err.message || 'Unable to move employee.';
      setPageError(msg);
      setTeamModalError(msg);
    } finally {
      setTeamBusyId(null);
    }
  };

  const handleSetDeptHead = async (dept, memberName) => {
    setTeamModalError('');
    try {
      setTeamBusyId(`head-${memberName}`);
      await updateDepartment(dept.id, { head_name: memberName });
      await onRefresh();
      onNotify?.(`${memberName} set as ${dept.name} head`);
    } catch (err) {
      setTeamModalError(err.message || 'Unable to set department head.');
    } finally {
      setTeamBusyId(null);
    }
  };

  const handleQuickAddMember = async (e) => {
    e.preventDefault();
    if (!activeTeamDept) return;
    setTeamModalError('');

    if (!quickEmp.name.trim() || !quickEmp.role.trim()) {
      setTeamModalError('Employee name and role are required.');
      return;
    }
    const salary = quickEmp.monthly_salary === '' ? 0 : Number(quickEmp.monthly_salary);
    if (!Number.isFinite(salary) || salary < 0) {
      setTeamModalError('Monthly salary must be ₹0 or greater.');
      return;
    }

    try {
      setAddingQuickEmp(true);
      await createTeamMember({
        name: quickEmp.name.trim(),
        role: quickEmp.role.trim(),
        department: activeTeamDept.name,
        employment_type: quickEmp.employment_type,
        monthly_salary: salary,
        joining_date: todayIsoDate(),
        status: 'Active',
        weekly_capacity_hours: 40,
      });
      setQuickEmp(INITIAL_QUICK_EMP);
      await onRefresh();
      onNotify?.(`Added ${quickEmp.name.trim()} to ${activeTeamDept.name}`);
    } catch (err) {
      setTeamModalError(err.message || 'Unable to add employee.');
    } finally {
      setAddingQuickEmp(false);
    }
  };

  const otherEmployees = activeTeamDept
    ? allEmployees.filter(
        (e) => (e.department || 'General').trim().toLowerCase() !== activeTeamDept.name.trim().toLowerCase()
      )
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#181818] text-amber-400">
            <Buildings size={20} weight="fill" />
          </span>
          <div>
            <h1 className="heading-5 text-slate-900">Departments</h1>
            <p className="body-6 text-slate-500">
              Organize your business into departments, map employees, and track monthly Rupee
              budgets.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="button-sm inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 active:scale-[0.98]"
        >
          <Plus size={16} weight="bold" />
          Add department
        </button>
      </div>

      <ErrorBanner message={error || pageError} onRetry={onRefresh} />

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="caption-4 text-slate-500">Total departments</div>
          <div className="heading-5 mt-2 text-slate-900 tabular-nums">
            {summary.departmentCount ?? 0}
          </div>
        </Card>

        <Card className="p-4">
          <div className="caption-4 text-slate-500">Total monthly budgets</div>
          <div className="heading-5 mt-2 text-slate-900 tabular-nums">
            {formatCurrency(summary.totalBudget ?? 0)}
          </div>
        </Card>

        <Card className="p-4">
          <div className="caption-4 text-slate-500">Monthly payroll across depts</div>
          <div className="heading-5 mt-2 text-slate-900 tabular-nums">
            {formatCurrency(summary.totalPayroll ?? 0)}
          </div>
        </Card>

        <Card className="p-4">
          <div className="caption-4 text-slate-500">
            Budget alerts {currentMonth ? `(${currentMonth})` : ''}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`heading-5 tabular-nums ${
                (summary.overBudgetCount ?? 0) > 0 ? 'text-rose-600' : 'text-emerald-700'
              }`}
            >
              {summary.overBudgetCount ?? 0}
            </span>
            <span className="caption-5 text-slate-500">
              {(summary.overBudgetCount ?? 0) === 1 ? 'department over' : 'departments over'}
            </span>
          </div>
        </Card>
      </div>

      {/* Unassigned Employees Callout */}
      {departments.length > 0 && unassignedEmployees.length > 0 && (
        <Card className="border-amber-200 bg-amber-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="title-4 text-slate-900">
                {unassignedEmployees.length} employee(s) not mapped to a department yet
              </div>
              <p className="caption-5 text-slate-600">
                Pick a department next to any staff member below to include their salary in that
                department&apos;s payroll.
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {unassignedEmployees.map((emp) => (
              <div
                key={emp.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="caption-3 truncate text-slate-900">{emp.name}</div>
                  <div className="caption-5 truncate text-slate-500">
                    {emp.role} · {formatCurrency(emp.monthly_salary)}
                  </div>
                </div>
                <select
                  disabled={teamBusyId === emp.id}
                  value=""
                  onChange={(e) => {
                    if (e.target.value) handleAssignEmployee(emp, e.target.value);
                  }}
                  aria-label={`Assign ${emp.name} to a department`}
                  className="caption-4 rounded-lg border border-slate-200 bg-[#FAF9F6] px-2 py-1 text-slate-800 outline-none focus:border-emerald-600"
                >
                  <option value="">Assign dept...</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Department Grid */}
      {departments.length === 0 ? (
        <Card className="p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-600">
            <Buildings size={24} weight="duotone" />
          </div>
          <h2 className="title-2 mt-4 text-slate-900">No departments created yet</h2>
          <p className="body-6 mx-auto mt-1 max-w-md text-slate-500">
            Create departments like Sales, Operations, Tech, Marketing, or Finance to assign
            employees, monitor monthly budgets, and track department profit and expenses.
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="button-sm mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700"
          >
            <Plus size={16} weight="bold" />
            Create first department
          </button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => {
            const pct = Math.min(100, Math.round(dept.budgetUsedPct || 0));
            const isDeleting = deletingId === dept.id;
            const confirming = confirmDeleteId === dept.id;
            const mappedStaff = dept.employees || [];

            return (
              <Card key={dept.id} className="flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="title-2 text-slate-900">{dept.name}</h3>
                        {dept.overBudget && (
                          <span className="caption-3 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-rose-700">
                            <Warning size={12} weight="fill" /> Over budget
                          </span>
                        )}
                      </div>
                      <p className="caption-5 mt-1 text-slate-500">
                        {dept.head_name ? `Head: ${dept.head_name}` : 'No head assigned'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => openEdit(dept)}
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
                        title="Edit department"
                      >
                        <PencilSimple size={16} weight="bold" />
                      </button>
                      {!confirming ? (
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDeleteId(dept.id)}
                          className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                          title="Delete department"
                        >
                          <Trash size={16} weight="bold" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDelete(dept)}
                          className="caption-3 rounded-lg bg-rose-600 px-2 py-1 text-white"
                        >
                          {isDeleting ? '...' : 'Confirm'}
                        </button>
                      )}
                    </div>
                  </div>

                  {dept.description && (
                    <p className="caption-5 mt-2 text-slate-600">{dept.description}</p>
                  )}

                  {/* Mapped Employees Preview */}
                  <div className="mt-4 rounded-xl border border-slate-200 bg-[#FAF9F6] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="caption-4 text-slate-700">
                        Team members ({mappedStaff.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => openTeamModal(dept)}
                        className="button-xsm inline-flex items-center gap-1 rounded-lg bg-[#181818] px-2 py-1 text-white hover:bg-slate-800"
                      >
                        <UserPlus size={12} weight="bold" />
                        Manage team
                      </button>
                    </div>

                    {mappedStaff.length === 0 ? (
                      <p className="caption-5 mt-2 text-slate-500">
                        No staff assigned yet. Click Manage team to add or move staff here.
                      </p>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {mappedStaff.slice(0, 4).map((emp) => {
                          const isHead =
                            dept.head_name &&
                            emp.name.trim().toLowerCase() === dept.head_name.trim().toLowerCase();
                          return (
                            <span
                              key={emp.id}
                              className="caption-5 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-1 text-slate-800"
                            >
                              {isHead && (
                                <Crown size={11} weight="fill" className="text-amber-500" />
                              )}
                              {emp.name}
                            </span>
                          );
                        })}
                        {mappedStaff.length > 4 && (
                          <button
                            type="button"
                            onClick={() => openTeamModal(dept)}
                            className="caption-5 rounded-full bg-emerald-50 px-2 py-1 text-emerald-700"
                          >
                            +{mappedStaff.length - 4} more
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Budget Progress */}
                  <div className="mt-3 rounded-xl border border-slate-200 bg-[#FAF9F6] p-3">
                    <div className="caption-4 flex items-center justify-between">
                      <span className="text-slate-600">This month vs budget</span>
                      <span
                        className={`caption-3 tabular-nums ${
                          dept.overBudget ? 'text-rose-600' : 'text-slate-800'
                        }`}
                      >
                        {dept.monthly_budget > 0 ? `${dept.budgetUsedPct}%` : 'No budget set'}
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          dept.overBudget ? 'bg-rose-500' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${dept.monthly_budget > 0 ? pct : 0}%` }}
                      />
                    </div>
                    <div className="caption-5 mt-2 flex items-center justify-between text-slate-500 tabular-nums">
                      <span>Spent: {formatCurrency(dept.currentMonthExpenses ?? 0)}</span>
                      <span>Budget: {formatCurrency(dept.monthly_budget)}</span>
                    </div>
                    {dept.monthly_budget > 0 && (
                      <div
                        className={`caption-5 mt-1 font-medium tabular-nums ${
                          dept.overBudget ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {dept.overBudget
                          ? `Over by ${formatCurrency((dept.currentMonthExpenses ?? 0) - dept.monthly_budget)}`
                          : `Remaining: ${formatCurrency(dept.monthly_budget - (dept.currentMonthExpenses ?? 0))}`}
                      </div>
                    )}
                  </div>

                  {/* Quick Metrics */}
                  <div className="mt-3 grid grid-cols-2 gap-3 tabular-nums">
                    <div className="rounded-xl border border-slate-200 p-3">
                      <div className="caption-5 text-slate-500">Total revenue</div>
                      <div className="body-4 mt-1 text-emerald-700">
                        {formatCurrency(dept.totalRevenue)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3">
                      <div className="caption-5 text-slate-500">Monthly payroll</div>
                      <div className="body-4 mt-1 text-slate-900">
                        {formatCurrency(dept.monthlyPayroll)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="caption-4 mt-4 flex items-center justify-between rounded-xl bg-[#FAF9F6] px-3 py-2 text-slate-600">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate?.('tasks-team', { subTab: 'employees', deptFilter: dept.name })
                    }
                    className="inline-flex items-center gap-2 font-medium text-slate-700 hover:text-emerald-700"
                  >
                    <UsersThree size={16} weight="duotone" className="text-slate-400" />
                    {dept.employeeCount} employee(s)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate?.('tasks-team', { subTab: 'tasks', deptFilter: dept.name })
                    }
                    className="inline-flex items-center gap-2 font-medium text-slate-700 hover:text-emerald-700"
                  >
                    <ListChecks size={16} weight="duotone" className="text-slate-400" />
                    {dept.openTasksCount} open task(s)
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Manage Team in Department Modal */}
      <Modal
        open={Boolean(activeTeamDept)}
        onClose={closeTeamModal}
        title={activeTeamDept ? `${activeTeamDept.name} team mapping` : 'Manage team'}
        subtitle="Assign existing employees, set the department head, or add new staff directly here."
      >
        {activeTeamDept && (
          <div className="space-y-5">
            {/* Current Employees in Department */}
            <div>
              <div className="caption-3 mb-2 text-slate-700">
                Assigned to {activeTeamDept.name} ({(activeTeamDept.employees || []).length})
              </div>
              {(activeTeamDept.employees || []).length === 0 ? (
                <div className="caption-5 rounded-xl border border-dashed border-slate-200 bg-[#FAF9F6] p-4 text-center text-slate-500">
                  No employees assigned to {activeTeamDept.name} yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {(activeTeamDept.employees || []).map((emp) => {
                    const isHead =
                      activeTeamDept.head_name &&
                      emp.name.trim().toLowerCase() ===
                        activeTeamDept.head_name.trim().toLowerCase();
                    return (
                      <div
                        key={emp.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2"
                      >
                        <div>
                          <div className="caption-3 flex items-center gap-1 text-slate-900">
                            {emp.name}
                            {isHead && (
                              <span className="caption-5 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">
                                <Crown size={11} weight="fill" /> Head
                              </span>
                            )}
                          </div>
                          <div className="caption-5 text-slate-500">
                            {emp.role} · {formatCurrency(emp.monthly_salary)}/mo
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          {!isHead && (
                            <button
                              type="button"
                              disabled={teamBusyId === `head-${emp.name}`}
                              onClick={() => handleSetDeptHead(activeTeamDept, emp.name)}
                              className="button-xsm rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-amber-900 hover:bg-amber-100"
                            >
                              Make head
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={teamBusyId === emp.id}
                            onClick={() => handleAssignEmployee(emp, 'General')}
                            className="button-xsm inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-700 hover:bg-slate-50"
                            title="Move out to General"
                          >
                            <UserMinus size={12} weight="bold" />
                            Unassign
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Move Existing Employees from Other Teams */}
            {otherEmployees.length > 0 && (
              <div>
                <div className="caption-3 mb-2 text-slate-700">
                  Move existing staff into {activeTeamDept.name}
                </div>
                <div className="max-h-40 space-y-2 overflow-y-auto">
                  {otherEmployees.map((emp) => (
                    <div
                      key={emp.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="caption-3 truncate text-slate-900">{emp.name}</div>
                        <div className="caption-5 truncate text-slate-500">
                          {emp.role} · currently {emp.department || 'General'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={teamBusyId === emp.id}
                        onClick={() => handleAssignEmployee(emp, activeTeamDept.name)}
                        className="button-xsm inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <ArrowRight size={12} weight="bold" />
                        Assign
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Add New Employee Directly to This Department */}
            <form
              onSubmit={handleQuickAddMember}
              className="space-y-3 rounded-xl border border-slate-200 bg-[#FAF9F6] p-4"
            >
              <div className="caption-3 text-slate-900">
                Add a new employee directly into {activeTeamDept.name}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={quickEmp.name}
                  onChange={(e) => setQuickEmp({ ...quickEmp, name: e.target.value })}
                  placeholder="Full name"
                  className="body-6 rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-emerald-600"
                />
                <input
                  type="text"
                  required
                  value={quickEmp.role}
                  onChange={(e) => setQuickEmp({ ...quickEmp, role: e.target.value })}
                  placeholder="Job role"
                  className="body-6 rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-emerald-600"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={quickEmp.monthly_salary}
                  onChange={(e) => setQuickEmp({ ...quickEmp, monthly_salary: e.target.value })}
                  placeholder="Monthly salary (₹)"
                  className="body-6 rounded-xl border border-slate-200 bg-white px-3 py-2 tabular-nums outline-none focus:border-emerald-600"
                />
                <select
                  value={quickEmp.employment_type}
                  onChange={(e) => setQuickEmp({ ...quickEmp, employment_type: e.target.value })}
                  className="body-6 rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-emerald-600"
                >
                  <option value="Full Time">Full Time</option>
                  <option value="Part Time">Part Time</option>
                  <option value="Contract">Contract</option>
                </select>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={addingQuickEmp}
                  className="button-sm inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <UserPlus size={14} weight="bold" />
                  {addingQuickEmp ? 'Adding...' : `Add to ${activeTeamDept.name}`}
                </button>
              </div>
            </form>

            {teamModalError && <p className="caption-4 text-rose-600">{teamModalError}</p>}
          </div>
        )}
      </Modal>

      {/* Add / Edit Department Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editingDept ? `Edit ${editingDept.name}` : 'Create department'}
        subtitle="Set up a business department with a head and monthly budget (₹)."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Department name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Sales, Operations, Tech"
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Department head</label>
              <input
                type="text"
                list="dept-head-employees"
                value={form.head_name}
                onChange={(e) => setForm({ ...form, head_name: e.target.value })}
                placeholder="Pick employee or type name"
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              />
              <datalist id="dept-head-employees">
                {allEmployees.map((emp) => (
                  <option key={emp.id} value={emp.name} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="caption-4 mb-1 block text-slate-700">Monthly budget (₹)</label>
            <input
              type="number"
              min="0"
              step="any"
              value={form.monthly_budget}
              onChange={(e) => setForm({ ...form, monthly_budget: e.target.value })}
              placeholder="150000"
              className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 tabular-nums outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="caption-4 mb-1 block text-slate-700">
              Purpose and responsibilities
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Short summary of what this department handles"
              className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
            />
          </div>

          {modalError && <p className="caption-4 text-rose-600">{modalError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="button-xsm rounded-xl border border-slate-200 px-3 py-2 text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="button-xsm rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingDept ? 'Update department' : 'Save department'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
