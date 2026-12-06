import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Clock,
  CurrencyInr,
  FileText,
  Handshake,
  MagnifyingGlass,
  Minus,
  PencilSimple,
  Plus,
  Printer,
  Trash,
  UserPlus,
  UsersThree,
} from '@phosphor-icons/react';
import {
  createDepartment,
  createTask,
  createTeamMember,
  deleteTask,
  deleteTeamMember,
  runMonthlyPayroll,
  updateTask,
  updateTeamMember,
} from '../api';
import { formatCurrency, todayIsoDate } from '../utils/format';
import { Card, ErrorBanner, LoadingState, Modal } from './UiPrimitives';

const COLUMNS = [
  { key: 'todo', label: 'To do', dotClass: 'bg-slate-400' },
  { key: 'in_progress', label: 'In progress', dotClass: 'bg-amber-500' },
  { key: 'done', label: 'Done', dotClass: 'bg-emerald-500' },
];

const PRIORITY_STYLES = {
  high: 'bg-rose-50 text-rose-700',
  medium: 'bg-amber-50 text-amber-700',
  low: 'bg-slate-100 text-slate-600',
};

const INITIAL_TASK_FORM = {
  title: '',
  assignee: '',
  department: 'General',
  priority: 'medium',
  due_date: '',
};

const makeInitialMemberForm = (defaultDept = 'General') => ({
  name: '',
  role: '',
  department: defaultDept,
  employment_type: 'Full Time',
  monthly_salary: '',
  joining_date: todayIsoDate(),
  status: 'Active',
  weekly_capacity_hours: '40',
  hours_logged: '0',
  training_hours: '0',
});

export default function TasksTeamView({
  tasks,
  insights,
  currentUser,
  departmentNames = [],
  loading,
  error,
  navIntent,
  onConsumeIntent,
  onRefresh,
  onNotify,
}) {
  const [subTab, setSubTab] = useState('employees');
  const [deptFilter, setDeptFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);

  const [taskForm, setTaskForm] = useState(INITIAL_TASK_FORM);
  const [memberForm, setMemberForm] = useState(() => makeInitialMemberForm());
  const [saving, setSaving] = useState(false);
  const [runningPayroll, setRunningPayroll] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState(null);
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [pageError, setPageError] = useState('');
  const [modalError, setModalError] = useState('');
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [payslipMember, setPayslipMember] = useState(null);
  const [quickDeptOpen, setQuickDeptOpen] = useState(false);
  const [quickDeptName, setQuickDeptName] = useState('');
  const [creatingDept, setCreatingDept] = useState(false);

  useEffect(() => {
    if (!navIntent) return;
    if (navIntent.subTab) setSubTab(navIntent.subTab);
    if (navIntent.deptFilter) setDeptFilter(navIntent.deptFilter);
    onConsumeIntent?.();
  }, [navIntent, onConsumeIntent]);

  const sdg8 = insights?.sdg8 || {};
  const team = sdg8.team || [];

  const availableDepartments = useMemo(() => {
    const seen = new Set(['general']);
    const list = ['General'];
    for (const d of departmentNames) {
      const key = d.trim().toLowerCase();
      if (d.trim() && !seen.has(key)) {
        seen.add(key);
        list.push(d.trim());
      }
    }
    return list;
  }, [departmentNames]);

  const filteredTeam = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return team.filter((m) => {
      if (deptFilter !== 'all' && (m.department || 'General').toLowerCase() !== deptFilter.toLowerCase()) {
        return false;
      }
      if (q) {
        return (
          (m.name || '').toLowerCase().includes(q) ||
          (m.role || '').toLowerCase().includes(q) ||
          (m.department || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [team, deptFilter, searchQuery]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (deptFilter !== 'all' && (t.department || 'General').toLowerCase() !== deptFilter.toLowerCase()) {
        return false;
      }
      if (q) {
        return (
          (t.title || '').toLowerCase().includes(q) ||
          (t.assignee || '').toLowerCase().includes(q) ||
          (t.department || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tasks, deptFilter, searchQuery]);

  if (loading && !tasks.length && !insights) {
    return <LoadingState label="Loading employees and tasks..." />;
  }

  const defaultDeptForNew =
    deptFilter !== 'all' ? deptFilter : departmentNames[0] || 'General';

  const openAddMember = () => {
    setEditingMember(null);
    setMemberForm(makeInitialMemberForm(defaultDeptForNew));
    setModalError('');
    setMemberModalOpen(true);
  };

  const openEditMember = (member) => {
    setEditingMember(member);
    setMemberForm({
      name: member.name,
      role: member.role,
      department: member.department || 'General',
      employment_type: member.employment_type || 'Full Time',
      monthly_salary: String(member.monthly_salary ?? 0),
      joining_date: member.joining_date || '',
      status: member.status || 'Active',
      weekly_capacity_hours: String(member.weekly_capacity_hours ?? 40),
      hours_logged: String(member.hours_logged ?? 0),
      training_hours: String(member.training_hours ?? 0),
    });
    setModalError('');
    setMemberModalOpen(true);
  };

  const closeMemberModal = () => {
    setMemberModalOpen(false);
    setModalError('');
    setEditingMember(null);
    setQuickDeptOpen(false);
    setQuickDeptName('');
    setMemberForm(makeInitialMemberForm(defaultDeptForNew));
  };

  const handleQuickCreateDepartment = async () => {
    const trimmed = quickDeptName.trim();
    if (!trimmed) return;
    setModalError('');
    try {
      setCreatingDept(true);
      await createDepartment({ name: trimmed });
      setMemberForm((prev) => ({ ...prev, department: trimmed }));
      setQuickDeptName('');
      setQuickDeptOpen(false);
      await onRefresh();
      onNotify?.(`Created ${trimmed} department`);
    } catch (err) {
      setModalError(err.message || 'Unable to create department.');
    } finally {
      setCreatingDept(false);
    }
  };

  const handleChangeMemberDept = async (member, nextDept) => {
    setPageError('');
    try {
      setBusyMemberId(member.id);
      await updateTeamMember(member.id, { department: nextDept });
      await onRefresh();
      onNotify?.(`${member.name} moved to ${nextDept}`);
    } catch (err) {
      setPageError(err.message || 'Unable to change department.');
    } finally {
      setBusyMemberId(null);
    }
  };

  const openAddTask = () => {
    setModalError('');
    setTaskForm({
      ...INITIAL_TASK_FORM,
      department: defaultDeptForNew,
    });
    setTaskModalOpen(true);
  };

  const closeTaskModal = () => {
    setTaskModalOpen(false);
    setModalError('');
    setTaskForm(INITIAL_TASK_FORM);
  };

  const handleSaveMember = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!memberForm.name.trim() || !memberForm.role.trim()) {
      setModalError('Employee name and job role are required.');
      return;
    }

    const salary =
      memberForm.monthly_salary === '' ? 0 : Number(memberForm.monthly_salary);
    const capacity = Number(memberForm.weekly_capacity_hours);
    const logged = memberForm.hours_logged === '' ? 0 : Number(memberForm.hours_logged);
    const training = memberForm.training_hours === '' ? 0 : Number(memberForm.training_hours);

    if (!Number.isFinite(salary) || salary < 0) {
      setModalError('Monthly salary must be ₹0 or greater.');
      return;
    }
    if (!Number.isFinite(capacity) || capacity <= 0) {
      setModalError('Weekly capacity must be greater than 0 hours.');
      return;
    }
    if (!Number.isFinite(logged) || logged < 0 || !Number.isFinite(training) || training < 0) {
      setModalError('Logged and training hours must be 0 or greater.');
      return;
    }

    const payload = {
      name: memberForm.name.trim(),
      role: memberForm.role.trim(),
      department: memberForm.department.trim() || 'General',
      employment_type: memberForm.employment_type,
      monthly_salary: salary,
      joining_date: memberForm.joining_date || '',
      status: memberForm.status,
      weekly_capacity_hours: capacity,
      hours_logged: logged,
      training_hours: training,
    };

    try {
      setSaving(true);
      if (editingMember) {
        await updateTeamMember(editingMember.id, payload);
        onNotify?.(`Updated ${payload.name}`);
      } else {
        await createTeamMember(payload);
        onNotify?.(`Added ${payload.name} to ${payload.department}`);
      }
      closeMemberModal();
      await onRefresh();
    } catch (err) {
      setModalError(err.message || 'Unable to save employee.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickMemberUpdate = async (member, field, delta) => {
    setPageError('');
    const nextVal = Math.max(0, Math.round(((Number(member[field]) || 0) + delta) * 10) / 10);
    try {
      setBusyMemberId(member.id);
      await updateTeamMember(member.id, { [field]: nextVal });
      await onRefresh();
    } catch (err) {
      setPageError(err.message || 'Unable to update employee.');
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleToggleEmployeeStatus = async (member) => {
    setPageError('');
    const nextStatus = member.status === 'On Leave' ? 'Active' : 'On Leave';
    try {
      setBusyMemberId(member.id);
      await updateTeamMember(member.id, { status: nextStatus });
      await onRefresh();
      onNotify?.(`${member.name} marked ${nextStatus}`);
    } catch (err) {
      setPageError(err.message || 'Unable to update employee status.');
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleDeleteMember = async (member) => {
    setPageError('');
    try {
      setBusyMemberId(member.id);
      await deleteTeamMember(member.id);
      await onRefresh();
      onNotify?.(`Removed ${member.name}`);
    } catch (err) {
      setPageError(err.message || 'Unable to remove employee.');
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleRunPayroll = async () => {
    setPageError('');
    try {
      setRunningPayroll(true);
      const res = await runMonthlyPayroll(todayIsoDate());
      await onRefresh();
      onNotify?.(
        `Posted ${formatCurrency(res.totalPosted)} payroll across ${res.postedEntries} department(s)`
      );
    } catch (err) {
      setPageError(err.message || 'Unable to post monthly payroll.');
    } finally {
      setRunningPayroll(false);
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!taskForm.title.trim() || !taskForm.assignee.trim()) {
      setModalError('Task title and assignee are required.');
      return;
    }
    try {
      setSaving(true);
      await createTask({
        title: taskForm.title.trim(),
        assignee: taskForm.assignee.trim(),
        department: taskForm.department.trim() || 'General',
        priority: taskForm.priority,
        due_date: taskForm.due_date || null,
        status: 'todo',
      });
      closeTaskModal();
      await onRefresh();
      onNotify?.('Task added');
    } catch (err) {
      setModalError(err.message || 'Unable to create task.');
    } finally {
      setSaving(false);
    }
  };

  const handleMoveTask = async (taskId, nextStatus) => {
    const existing = tasks.find((t) => t.id === taskId);
    if (!existing || existing.status === nextStatus) return;

    setPageError('');
    try {
      setBusyTaskId(taskId);
      await updateTask(taskId, { status: nextStatus });
      await onRefresh();
    } catch (err) {
      setPageError(err.message || 'Unable to move task.');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleDeleteTask = async (task) => {
    setPageError('');
    try {
      setBusyTaskId(task.id);
      await deleteTask(task.id);
      await onRefresh();
      onNotify?.('Task deleted');
    } catch (err) {
      setPageError(err.message || 'Unable to delete task.');
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <UsersThree size={20} weight="fill" />
          </span>
          <div>
            <h1 className="heading-5 text-slate-900">Employees and daily tasks</h1>
            <p className="body-6 text-slate-500">
              Assign employees to departments, track salaries in ₹, and balance weekly work hours.
            </p>
          </div>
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
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee or task..."
              className="caption-3 w-44 rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-8 text-slate-800 outline-none focus:border-emerald-600"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="caption-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 outline-none focus:border-emerald-500"
            aria-label="Filter by department"
          >
            <option value="all">All departments</option>
            {availableDepartments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setSubTab('employees')}
              className={`button-xsm rounded-lg px-3 py-1 transition-colors duration-300 ${
                subTab === 'employees'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Employees ({filteredTeam.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('tasks')}
              className={`button-xsm rounded-lg px-3 py-1 transition-colors duration-300 ${
                subTab === 'tasks'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daily tasks ({filteredTasks.length})
            </button>
          </div>

          {subTab === 'employees' ? (
            <button
              type="button"
              onClick={openAddMember}
              className="button-sm inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700"
            >
              <UserPlus size={16} weight="bold" />
              Add employee
            </button>
          ) : (
            <button
              type="button"
              onClick={openAddTask}
              className="button-sm inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700"
            >
              <Plus size={16} weight="bold" />
              Add task
            </button>
          )}
        </div>
      </div>

      <ErrorBanner message={error || pageError} onRetry={onRefresh} />

      {/* Sub-Tab 1: Employees & Payroll */}
      {subTab === 'employees' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card className="p-4">
              <div className="caption-4 text-slate-500">Active employees</div>
              <div className="heading-5 mt-2 text-slate-900 tabular-nums">
                {sdg8.activeEmployeeCount ?? 0}
              </div>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="caption-4 text-slate-500">Monthly payroll total</div>
                  <div className="heading-5 mt-2 text-slate-900 tabular-nums">
                    {formatCurrency(sdg8.totalMonthlyPayroll ?? 0)}
                  </div>
                </div>
                {(sdg8.totalMonthlyPayroll ?? 0) > 0 && (
                  <button
                    type="button"
                    disabled={runningPayroll}
                    onClick={handleRunPayroll}
                    className="button-xsm inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800 transition-colors duration-300 hover:bg-emerald-100 disabled:opacity-50"
                    title="Record monthly salary expenses per department in Money"
                  >
                    <CurrencyInr size={14} weight="bold" />
                    {runningPayroll ? 'Posting...' : 'Post payroll'}
                  </button>
                )}
              </div>
            </Card>

            <Card className="p-4">
              <div className="caption-4 flex items-center justify-between text-slate-500">
                <span>Team health score</span>
                <Handshake size={16} weight="duotone" className="text-emerald-700" />
              </div>
              <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                <span className="heading-5 text-slate-900">
                  {sdg8.score ?? 0}
                  <span className="body-6 text-slate-400">/100</span>
                </span>
                <span className="caption-5 text-slate-500">
                  {sdg8.avgUtilization ?? 0}% avg hours
                </span>
              </div>
            </Card>
          </div>

          <Card className="overflow-hidden">
            {filteredTeam.length === 0 ? (
              <div className="caption-5 px-6 py-12 text-center text-slate-400">
                {team.length === 0 ? (
                  <>
                    No employees found. Click <strong>Add employee</strong> to assign staff to
                    departments, set salaries in ₹, and track fair hours.
                  </>
                ) : (
                  <>No employees assigned to "{deptFilter}".</>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="bg-[#FAF9F6] caption-3 uppercase tracking-wider text-slate-500">
                      <th className="px-6 py-3">Employee</th>
                      <th className="px-4 py-3">Department</th>
                      <th className="px-4 py-3">Type and status</th>
                      <th className="px-4 py-3 text-right">Monthly salary</th>
                      <th className="px-4 py-3">Weekly workload</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTeam.map((member) => {
                      const isBusy = busyMemberId === member.id;
                      return (
                        <tr key={member.id} className="hover:bg-[#FAF9F6]">
                          <td className="px-6 py-3">
                            <div className="flex items-center gap-3">
                              <span className="caption-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800">
                                {(member.name || 'E').slice(0, 2).toUpperCase()}
                              </span>
                              <div>
                                <div className="caption-3 text-slate-900">{member.name}</div>
                                <div className="caption-5 text-slate-500">{member.role}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              disabled={isBusy}
                              value={member.department || 'General'}
                              onChange={(e) => handleChangeMemberDept(member, e.target.value)}
                              aria-label={`Department for ${member.name}`}
                              className="caption-4 rounded-lg border border-slate-200 bg-[#FAF9F6] px-2 py-1 text-slate-800 outline-none focus:border-emerald-600 disabled:opacity-50"
                            >
                              {availableDepartments.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                              {member.department &&
                                !availableDepartments.some(
                                  (d) => d.toLowerCase() === member.department.toLowerCase()
                                ) && <option value={member.department}>{member.department}</option>}
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <div className="caption-5 text-slate-700">
                              {member.employment_type || 'Full Time'}
                            </div>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleEmployeeStatus(member)}
                              title="Click to switch Active or On Leave"
                              className={`caption-3 mt-1 inline-flex rounded-full px-2 py-0.5 transition-opacity hover:opacity-80 ${
                                member.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : member.status === 'On Leave'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {member.status || 'Active'}
                            </button>
                          </td>
                          <td className="caption-3 px-4 py-3 text-right text-slate-900 tabular-nums">
                            {formatCurrency(member.monthly_salary || 0)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span
                                className={`caption-3 rounded-full px-2 py-0.5 ${
                                  member.workloadStatus === 'Overworked'
                                    ? 'bg-rose-50 text-rose-700'
                                    : member.workloadStatus === 'Light Load'
                                      ? 'bg-amber-50 text-amber-700'
                                      : member.workloadStatus === 'Balanced'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {member.workloadStatus}
                              </span>
                              <span className="caption-5 text-slate-600 tabular-nums">
                                {member.hours_logged}/{member.weekly_capacity_hours}h (
                                {member.utilizationPct}%)
                              </span>
                            </div>
                            <div className="caption-5 mt-1 text-slate-400 tabular-nums">
                              {member.training_hours}h training
                            </div>
                          </td>
                          <td className="px-6 py-3 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1">
                              <button
                                type="button"
                                disabled={isBusy || Number(member.hours_logged) <= 0}
                                onClick={() => handleQuickMemberUpdate(member, 'hours_logged', -2)}
                                className="caption-4 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                                title="Subtract 2 hours logged"
                              >
                                <Minus size={12} weight="bold" /> 2h
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleQuickMemberUpdate(member, 'hours_logged', 2)}
                                className="caption-4 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                                title="Add 2 hours logged"
                              >
                                <Clock size={12} weight="bold" /> 2h
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleQuickMemberUpdate(member, 'training_hours', 1)
                                }
                                className="caption-3 inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
                                title="Add 1 hour training"
                              >
                                <BookOpen size={12} weight="bold" /> 1h
                              </button>
                              <button
                                type="button"
                                onClick={() => setPayslipMember(member)}
                                className="caption-4 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-50"
                                title="View printable salary payslip"
                              >
                                <FileText size={12} weight="bold" /> Payslip
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openEditMember(member)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
                                title="Edit employee"
                              >
                                <PencilSimple size={16} weight="bold" />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteMember(member)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                                title="Remove employee"
                              >
                                <Trash size={16} weight="bold" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Sub-Tab 2: Daily Tasks */}
      {subTab === 'tasks' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {COLUMNS.map((col, colIdx) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.key);
            return (
              <div
                key={col.key}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = Number(e.dataTransfer.getData('text/plain')) || draggedTaskId;
                  setDraggedTaskId(null);
                  if (id) handleMoveTask(id, col.key);
                }}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="caption-3 inline-flex items-center gap-2 text-slate-700">
                    <span className={`h-2 w-2 rounded-full ${col.dotClass}`} />
                    {col.label}
                  </span>
                  <span className="caption-3 rounded-full bg-[#FAF9F6] px-2 py-0.5 text-slate-600 tabular-nums">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {colTasks.length === 0 ? (
                    <div className="caption-5 rounded-xl border border-dashed border-slate-200 bg-[#FAF9F6] py-8 text-center text-slate-400">
                      No tasks here
                    </div>
                  ) : (
                    colTasks.map((task) => {
                      const prev = colIdx > 0 ? COLUMNS[colIdx - 1] : null;
                      const next = colIdx < COLUMNS.length - 1 ? COLUMNS[colIdx + 1] : null;
                      const isBusy = busyTaskId === task.id;
                      return (
                        <div
                          key={task.id}
                          draggable={!isBusy}
                          onDragStart={(e) => {
                            setDraggedTaskId(task.id);
                            e.dataTransfer.setData('text/plain', String(task.id));
                          }}
                          className="cursor-grab rounded-xl border border-slate-200 bg-[#FAF9F6] p-3 active:cursor-grabbing"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`caption-3 rounded-full px-2 py-0.5 capitalize ${
                                  PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.medium
                                }`}
                              >
                                {task.priority}
                              </span>
                              <span className="caption-4 rounded bg-white px-2 py-0.5 text-slate-600">
                                {task.department || 'General'}
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteTask(task)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                            >
                              <Trash size={14} weight="bold" />
                            </button>
                          </div>

                          <p className="caption-3 mt-2 text-slate-900">{task.title}</p>

                          <div className="caption-5 mt-2 flex items-center justify-between text-slate-500">
                            <span>{task.assignee}</span>
                            {task.due_date && (
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <CalendarBlank size={12} weight="bold" />
                                {task.due_date}
                              </span>
                            )}
                          </div>

                          <div className="mt-3 flex items-center justify-between rounded-lg bg-white px-2 py-1">
                            <div>
                              {prev && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleMoveTask(task.id, prev.key)}
                                  className="caption-4 inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 disabled:opacity-40"
                                >
                                  <CaretLeft size={12} weight="bold" /> {prev.label}
                                </button>
                              )}
                            </div>
                            <div>
                              {next && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleMoveTask(task.id, next.key)}
                                  className="caption-3 inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-800 disabled:opacity-40"
                                >
                                  {next.label} <CaretRight size={12} weight="bold" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Employee Modal */}
      <Modal
        open={memberModalOpen}
        onClose={closeMemberModal}
        title={editingMember ? `Edit ${editingMember.name}` : 'Add employee'}
        subtitle="Assign to a department, set monthly salary (₹), and track fair working hours."
      >
        <form onSubmit={handleSaveMember} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Full name</label>
              <input
                type="text"
                required
                value={memberForm.name}
                onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })}
                placeholder="e.g. Ananya Verma"
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Job role</label>
              <input
                type="text"
                required
                value={memberForm.role}
                onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value })}
                placeholder="e.g. Sales Executive"
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="caption-4 text-slate-700">Department</label>
                <button
                  type="button"
                  onClick={() => setQuickDeptOpen((v) => !v)}
                  className="caption-5 font-semibold text-emerald-700 hover:underline"
                >
                  {quickDeptOpen ? 'Cancel' : '+ New dept'}
                </button>
              </div>
              {quickDeptOpen ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={quickDeptName}
                    onChange={(e) => setQuickDeptName(e.target.value)}
                    placeholder="Department name"
                    className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    disabled={creatingDept || !quickDeptName.trim()}
                    onClick={handleQuickCreateDepartment}
                    className="button-xsm shrink-0 rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {creatingDept ? '...' : 'Add'}
                  </button>
                </div>
              ) : (
                <select
                  value={memberForm.department}
                  onChange={(e) => setMemberForm({ ...memberForm, department: e.target.value })}
                  className="body-6 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-emerald-500"
                >
                  {availableDepartments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Monthly salary (₹)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={memberForm.monthly_salary}
                onChange={(e) => setMemberForm({ ...memberForm, monthly_salary: e.target.value })}
                placeholder="35000"
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 tabular-nums outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Type</label>
              <select
                value={memberForm.employment_type}
                onChange={(e) => setMemberForm({ ...memberForm, employment_type: e.target.value })}
                className="caption-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              >
                <option value="Full Time">Full Time</option>
                <option value="Part Time">Part Time</option>
                <option value="Contract">Contract</option>
              </select>
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Status</label>
              <select
                value={memberForm.status}
                onChange={(e) => setMemberForm({ ...memberForm, status: e.target.value })}
                className="caption-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              >
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
                <option value="Exited">Exited</option>
              </select>
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Joined</label>
              <input
                type="date"
                value={memberForm.joining_date}
                onChange={(e) => setMemberForm({ ...memberForm, joining_date: e.target.value })}
                className="caption-4 w-full rounded-xl border border-slate-200 px-2 py-2 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Capacity (hrs per wk)</label>
              <input
                type="number"
                min="0.5"
                step="any"
                required
                value={memberForm.weekly_capacity_hours}
                onChange={(e) =>
                  setMemberForm({ ...memberForm, weekly_capacity_hours: e.target.value })
                }
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Logged (hrs)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={memberForm.hours_logged}
                onChange={(e) => setMemberForm({ ...memberForm, hours_logged: e.target.value })}
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Training (hrs)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={memberForm.training_hours}
                onChange={(e) => setMemberForm({ ...memberForm, training_hours: e.target.value })}
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {modalError && <p className="caption-4 text-rose-600">{modalError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeMemberModal}
              className="button-xsm rounded-xl border border-slate-200 px-3 py-2 text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="button-xsm rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingMember ? 'Update employee' : 'Save employee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Task Modal */}
      <Modal
        open={taskModalOpen}
        onClose={closeTaskModal}
        title="Add task"
        subtitle="Create a daily task linked to a department."
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div>
            <label className="caption-4 mb-1 block text-slate-700">Task title</label>
            <input
              type="text"
              required
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              placeholder="e.g. Confirm vendor dispatch"
              className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Assigned to</label>
              <input
                type="text"
                required
                list="task-assignee-options"
                value={taskForm.assignee}
                onChange={(e) => {
                  const val = e.target.value;
                  const match = team.find(
                    (m) => m.name.trim().toLowerCase() === val.trim().toLowerCase()
                  );
                  setTaskForm((prev) => ({
                    ...prev,
                    assignee: val,
                    department: match?.department || prev.department,
                  }));
                }}
                placeholder="Pick employee or type name"
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              />
              <datalist id="task-assignee-options">
                {team.map((m) => (
                  <option key={m.id} value={m.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Department</label>
              <select
                value={taskForm.department}
                onChange={(e) => setTaskForm({ ...taskForm, department: e.target.value })}
                className="body-6 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-emerald-500"
              >
                {availableDepartments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Priority</label>
              <select
                value={taskForm.priority}
                onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Due date</label>
              <input
                type="date"
                value={taskForm.due_date}
                onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
                className="body-6 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {modalError && <p className="caption-4 text-rose-600">{modalError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeTaskModal}
              className="button-xsm rounded-xl border border-slate-200 px-3 py-2 text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="button-xsm rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Add task'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Monthly Salary Payslip Modal */}
      <Modal
        open={Boolean(payslipMember)}
        onClose={() => setPayslipMember(null)}
        title="Monthly salary payslip"
        subtitle="Rupee compensation summary ready to print or save as PDF."
      >
        {payslipMember && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-5">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-4">
                <div>
                  <div className="title-3 text-slate-900">
                    {currentUser?.business_name || 'GrowSphere Business'}
                  </div>
                  <div className="caption-5 text-slate-500">
                    {[currentUser?.city, currentUser?.phone].filter(Boolean).join(', ') ||
                      'Authorized Payroll Statement'}
                  </div>
                </div>
                <span className="caption-3 rounded-full bg-emerald-50 px-3 py-1 text-emerald-800">
                  {todayIsoDate().slice(0, 7)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4">
                <div>
                  <div className="caption-5 text-slate-500">Employee</div>
                  <div className="title-4 text-slate-900">{payslipMember.name}</div>
                </div>
                <div>
                  <div className="caption-5 text-slate-500">Designation</div>
                  <div className="body-5 text-slate-800">{payslipMember.role}</div>
                </div>
                <div>
                  <div className="caption-5 text-slate-500">Department</div>
                  <div className="body-5 text-slate-800">
                    {payslipMember.department || 'General'}
                  </div>
                </div>
                <div>
                  <div className="caption-5 text-slate-500">Employment type</div>
                  <div className="body-5 text-slate-800">
                    {payslipMember.employment_type || 'Full Time'}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div>
                  <div className="caption-4 text-emerald-800">Net monthly pay</div>
                  <div className="caption-5 text-emerald-700">
                    Logged {payslipMember.hours_logged || 0}h of{' '}
                    {payslipMember.weekly_capacity_hours || 40}h weekly capacity
                  </div>
                </div>
                <div className="heading-5 text-emerald-950 tabular-nums">
                  {formatCurrency(payslipMember.monthly_salary || 0)}
                </div>
              </div>
            </div>

            <div className="no-print flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayslipMember(null)}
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
                Print payslip
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
