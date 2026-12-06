import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Buildings,
  ChartPieSlice,
  Compass,
  CurrencyInr,
  Globe,
  House,
  List,
  PencilSimple,
  SignOut,
  Trash,
  UsersThree,
  X,
} from '@phosphor-icons/react';
import {
  clearAllData,
  getAuthMe,
  getDecisions,
  getDepartments,
  getHealth,
  getInsights,
  getOverview,
  getOwners,
  getPayments,
  getTasks,
  getTransactions,
  logoutUser,
  updateUserProfile,
} from './api';
import AuthView from './components/AuthView';
import DecisionsView from './components/DecisionsView';
import DepartmentsView from './components/DepartmentsView';
import HomeView from './components/HomeView';
import LandingView from './components/LandingView';
import MoneyView from './components/MoneyView';
import NotFoundView from './components/NotFoundView';
import OwnersView from './components/OwnersView';
import TasksTeamView from './components/TasksTeamView';
import { LoadingState, Modal, ToastContainer } from './components/UiPrimitives';

const NAV_ITEMS = [
  {
    id: 'home',
    label: 'Home',
    icon: House,
    activeBg: 'bg-[#272727] text-white border-[#313131]',
    iconBg: 'bg-emerald-600 text-white',
    idleIcon: 'text-emerald-400',
  },
  {
    id: 'departments',
    label: 'Departments',
    icon: Buildings,
    activeBg: 'bg-[#272727] text-white border-[#313131]',
    iconBg: 'bg-amber-500 text-slate-950',
    idleIcon: 'text-amber-400',
  },
  {
    id: 'tasks-team',
    label: 'Employees and Tasks',
    icon: UsersThree,
    activeBg: 'bg-[#272727] text-white border-[#313131]',
    iconBg: 'bg-emerald-600 text-white',
    idleIcon: 'text-emerald-400',
  },
  {
    id: 'owners',
    label: 'Owners and Equity',
    icon: ChartPieSlice,
    activeBg: 'bg-[#272727] text-white border-[#313131]',
    iconBg: 'bg-amber-500 text-slate-950',
    idleIcon: 'text-amber-400',
  },
  {
    id: 'decisions',
    label: 'Decisions',
    icon: Compass,
    activeBg: 'bg-[#272727] text-white border-[#313131]',
    iconBg: 'bg-amber-500 text-slate-950',
    idleIcon: 'text-amber-400',
  },
  {
    id: 'money',
    label: 'Money',
    icon: CurrencyInr,
    activeBg: 'bg-[#272727] text-white border-[#313131]',
    iconBg: 'bg-emerald-600 text-white',
    idleIcon: 'text-emerald-400',
  },
];

function resolveRoute(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  if (clean === '/') return 'landing';
  if (clean === '/workspace') return 'workspace';
  if (clean === '/login') return 'login';
  if (clean === '/register') return 'register';
  return 'not-found';
}

export default function App() {
  const [route, setRoute] = useState(() => resolveRoute(window.location.pathname));
  const [activeTab, setActiveTab] = useState('home');
  const [navIntent, setNavIntent] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dbOnline, setDbOnline] = useState(null);
  const [clearing, setClearing] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    full_name: '',
    business_name: '',
    phone: '',
    city: '',
    industry: '',
    gstin: '',
    role: 'Founder',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');

  // Overview state
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState('');

  // Departments state
  const [departmentsData, setDepartmentsData] = useState(null);
  const [departmentsLoading, setDepartmentsLoading] = useState(true);
  const [departmentsError, setDepartmentsError] = useState('');

  // Owners state
  const [ownersData, setOwnersData] = useState(null);
  const [ownersLoading, setOwnersLoading] = useState(true);
  const [ownersError, setOwnersError] = useState('');

  // Decisions state
  const [decisionsData, setDecisionsData] = useState(null);
  const [decisionsLoading, setDecisionsLoading] = useState(true);
  const [decisionsError, setDecisionsError] = useState('');

  // Money state
  const [transactions, setTransactions] = useState([]);
  const [txLoading, setTxLoading] = useState(true);
  const [txError, setTxError] = useState('');
  const [txFilterType, setTxFilterType] = useState('all');
  const [txDeptFilter, setTxDeptFilter] = useState('all');
  const [txSearch, setTxSearch] = useState('');
  const [paymentsData, setPaymentsData] = useState(null);
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [paymentsError, setPaymentsError] = useState('');

  // Tasks and Team state
  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [tasksError, setTasksError] = useState('');
  const [insights, setInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(true);
  const [insightsError, setInsightsError] = useState('');

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const goRoute = useCallback((path) => {
    window.history.pushState({}, '', path);
    setRoute(resolveRoute(path));
    window.scrollTo({ top: 0 });
  }, []);

  const notify = useCallback((message, tone = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      const res = await getHealth();
      setDbOnline(Boolean(res?.ok));
    } catch {
      setDbOnline(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getAuthMe()
      .then((res) => {
        if (active && res?.authenticated && res?.user) {
          setCurrentUser(res.user);
        }
      })
      .catch(() => {
        // ignore session lookup failure when offline
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAuthSuccess = useCallback(
    (user) => {
      setCurrentUser(user || null);
      setAuthChecking(false);
      goRoute('/workspace');
      if (user?.full_name) {
        notify(`Signed in as ${user.full_name}`);
      }
    },
    [goRoute, notify]
  );

  const handleLogout = useCallback(async () => {
    await logoutUser();
    setCurrentUser(null);
    setOverview(null);
    setDepartmentsData(null);
    setOwnersData(null);
    setDecisionsData(null);
    setTransactions([]);
    setPaymentsData(null);
    setTasks([]);
    setInsights(null);
    goRoute('/');
    notify('Signed out');
  }, [goRoute, notify]);

  const openProfileModal = () => {
    if (!currentUser) return;
    setProfileForm({
      full_name: currentUser.full_name || '',
      business_name: currentUser.business_name || '',
      phone: currentUser.phone || '',
      city: currentUser.city || '',
      industry: currentUser.industry || '',
      gstin: currentUser.gstin || '',
      role: currentUser.role || 'Founder',
    });
    setProfileError('');
    setProfileModalOpen(true);
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileError('');
    if (!profileForm.full_name.trim()) {
      setProfileError('Full name is required.');
      return;
    }
    try {
      setProfileSaving(true);
      const res = await updateUserProfile({
        full_name: profileForm.full_name.trim(),
        business_name: profileForm.business_name.trim(),
        phone: profileForm.phone.trim(),
        city: profileForm.city.trim(),
        industry: profileForm.industry.trim(),
        gstin: profileForm.gstin.trim().toUpperCase(),
        role: profileForm.role.trim() || 'Founder',
      });
      if (res?.user) setCurrentUser(res.user);
      setProfileModalOpen(false);
      notify('Business profile saved');
    } catch (err) {
      setProfileError(err.message || 'Unable to update business profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const fetchOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError('');
    try {
      const data = await getOverview();
      setOverview(data);
      setDbOnline(true);
    } catch (err) {
      setOverviewError(err.message || 'Unable to load summary.');
      setDbOnline(false);
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const fetchDepartments = useCallback(async () => {
    setDepartmentsLoading(true);
    setDepartmentsError('');
    try {
      const data = await getDepartments();
      setDepartmentsData(data);
      setDbOnline(true);
    } catch (err) {
      setDepartmentsError(err.message || 'Unable to load departments.');
      setDbOnline(false);
    } finally {
      setDepartmentsLoading(false);
    }
  }, []);

  const fetchOwners = useCallback(async () => {
    setOwnersLoading(true);
    setOwnersError('');
    try {
      const data = await getOwners();
      setOwnersData(data);
      setDbOnline(true);
    } catch (err) {
      setOwnersError(err.message || 'Unable to load owners.');
      setDbOnline(false);
    } finally {
      setOwnersLoading(false);
    }
  }, []);

  const fetchDecisions = useCallback(async () => {
    setDecisionsLoading(true);
    setDecisionsError('');
    try {
      const data = await getDecisions();
      setDecisionsData(data);
      setDbOnline(true);
    } catch (err) {
      setDecisionsError(err.message || 'Unable to load decisions.');
      setDbOnline(false);
    } finally {
      setDecisionsLoading(false);
    }
  }, []);

  const fetchTransactions = useCallback(
    async (type = txFilterType, q = txSearch, department = txDeptFilter) => {
      setTxLoading(true);
      setTxError('');
      try {
        const data = await getTransactions({ type, q, department });
        setTransactions(Array.isArray(data) ? data : []);
        setDbOnline(true);
      } catch (err) {
        setTxError(err.message || 'Unable to load financial records.');
        setDbOnline(false);
      } finally {
        setTxLoading(false);
      }
    },
    [txFilterType, txSearch, txDeptFilter]
  );

  const fetchPayments = useCallback(async () => {
    setPaymentsLoading(true);
    setPaymentsError('');
    try {
      const data = await getPayments();
      setPaymentsData(data);
    } catch (err) {
      setPaymentsError(err.message || 'Unable to load pending dues.');
    } finally {
      setPaymentsLoading(false);
    }
  }, []);

  const fetchTasks = useCallback(async () => {
    setTasksLoading(true);
    setTasksError('');
    try {
      const data = await getTasks();
      setTasks(Array.isArray(data) ? data : []);
      setDbOnline(true);
    } catch (err) {
      setTasksError(err.message || 'Unable to load tasks.');
      setDbOnline(false);
    } finally {
      setTasksLoading(false);
    }
  }, []);

  const fetchInsights = useCallback(async () => {
    setInsightsLoading(true);
    setInsightsError('');
    try {
      const data = await getInsights();
      setInsights(data);
    } catch (err) {
      setInsightsError(err.message || 'Unable to load team and financial insights.');
    } finally {
      setInsightsLoading(false);
    }
  }, []);

  const refreshDerived = useCallback(() => {
    return Promise.all([
      fetchOverview(),
      fetchDepartments(),
      fetchOwners(),
      fetchDecisions(),
      fetchTasks(),
      fetchInsights(),
      fetchPayments(),
      fetchTransactions(txFilterType, txSearch, txDeptFilter),
    ]);
  }, [
    fetchOverview,
    fetchDepartments,
    fetchOwners,
    fetchDecisions,
    fetchTasks,
    fetchInsights,
    fetchPayments,
    fetchTransactions,
    txFilterType,
    txSearch,
    txDeptFilter,
  ]);

  const refreshAll = useCallback(() => {
    return Promise.all([
      checkHealth(),
      fetchOverview(),
      fetchDepartments(),
      fetchOwners(),
      fetchDecisions(),
      fetchTransactions(txFilterType, txSearch, txDeptFilter),
      fetchPayments(),
      fetchTasks(),
      fetchInsights(),
    ]);
  }, [
    checkHealth,
    fetchOverview,
    fetchDepartments,
    fetchOwners,
    fetchDecisions,
    fetchTransactions,
    fetchPayments,
    fetchTasks,
    fetchInsights,
    txFilterType,
    txSearch,
    txDeptFilter,
  ]);

  useEffect(() => {
    if (route !== 'workspace' || !currentUser) return;
    checkHealth();
    fetchOverview();
    fetchDepartments();
    fetchOwners();
    fetchDecisions();
    fetchPayments();
    fetchTasks();
    fetchInsights();
  }, [
    route,
    currentUser,
    checkHealth,
    fetchOverview,
    fetchDepartments,
    fetchOwners,
    fetchDecisions,
    fetchPayments,
    fetchTasks,
    fetchInsights,
  ]);

  useEffect(() => {
    if (route !== 'workspace' || !currentUser) return;
    fetchTransactions(txFilterType, txSearch, txDeptFilter);
  }, [route, currentUser, txFilterType, txSearch, txDeptFilter, fetchTransactions]);

  const handleClearData = async () => {
    try {
      setClearing(true);
      await clearAllData();
      setTxFilterType('all');
      setTxDeptFilter('all');
      setTxSearch('');
      setClearConfirmOpen(false);
      await Promise.all([
        checkHealth(),
        fetchOverview(),
        fetchDepartments(),
        fetchOwners(),
        fetchDecisions(),
        fetchTransactions('all', '', 'all'),
        fetchPayments(),
        fetchTasks(),
        fetchInsights(),
      ]);
      notify('All workspace records cleared');
    } catch (err) {
      notify(err.message || 'Unable to clear data', 'error');
    } finally {
      setClearing(false);
    }
  };

  const navigateTo = useCallback((tab, options = null) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    if (options) {
      setNavIntent({ tab, ...options, nonce: Date.now() });
    } else {
      setNavIntent(null);
    }
  }, []);

  const clearNavIntent = useCallback(() => {
    setNavIntent(null);
  }, []);

  if (route === 'not-found') {
    return (
      <NotFoundView
        onGoHome={() => goRoute('/')}
        onOpenWorkspace={() => goRoute(currentUser ? '/workspace' : '/login')}
      />
    );
  }

  if (route === 'login' || route === 'register') {
    return (
      <AuthView
        key={route}
        initialMode={route}
        onSuccess={handleAuthSuccess}
        onBackHome={() => goRoute('/')}
      />
    );
  }

  if (route === 'landing') {
    return (
      <LandingView
        currentUser={currentUser}
        onOpenWorkspace={() => goRoute(currentUser ? '/workspace' : '/login')}
        onOpenAuth={(mode) => goRoute(mode === 'register' ? '/register' : '/login')}
      />
    );
  }

  if (authChecking) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <LoadingState label="Opening your workspace..." />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthView
        initialMode="login"
        onSuccess={handleAuthSuccess}
        onBackHome={() => goRoute('/')}
      />
    );
  }

  const departmentNames = (departmentsData?.departments || []).map((d) => d.name);
  const userInitials = (currentUser.full_name || 'G')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-slate-900 lg:flex-row lg:gap-4 lg:p-4">
      <a
        href="#workspace-main"
        className="button-sm sr-only fixed top-4 left-4 z-50 rounded-xl bg-slate-900 px-3 py-2 text-white focus:not-sr-only"
      >
        Skip to workspace
      </a>

      {/* Desktop Left Sidebar (Cohesive Dark Ink Shell) */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between rounded-2xl border border-[#272727] bg-[#181818] p-4 text-white lg:flex">
        <div>
          <div className="flex items-center justify-between gap-2 px-2">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <CurrencyInr size={18} weight="bold" />
              </div>
              <div className="min-w-0">
                <div className="title-3 text-white">GrowSphere</div>
                <div className="caption-5 truncate text-slate-400">
                  {currentUser.business_name || 'Business Suite'}
                </div>
              </div>
            </div>
          </div>

          <nav aria-label="Workspace navigation" className="mt-6 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                    isActive
                      ? `title-4 ${item.activeBg}`
                      : 'body-5 border-transparent text-slate-300 hover:bg-[#1F1F1F] hover:text-white'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                      isActive ? item.iconBg : `bg-[#272727] ${item.idleIcon}`
                    }`}
                  >
                    <Icon size={16} weight={isActive ? 'fill' : 'duotone'} />
                  </span>
                  <span className="flex-1">{item.label}</span>
                  {item.id === 'decisions' && (decisionsData?.pendingCount || 0) > 0 && (
                    <span className="caption-3 rounded-full bg-amber-500 px-2 py-0.5 text-slate-950 tabular-nums">
                      {decisionsData.pendingCount}
                    </span>
                  )}
                  {item.id === 'money' && (paymentsData?.pendingCount || 0) > 0 && (
                    <span className="caption-3 rounded-full bg-emerald-600 px-2 py-0.5 text-white tabular-nums">
                      {paymentsData.pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 rounded-xl border border-[#313131] bg-[#1F1F1F] p-3">
          {/* Account Profile Card */}
          <div className="rounded-lg border border-[#313131] bg-[#272727] p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="caption-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                  {userInitials || 'GS'}
                </span>
                <div className="min-w-0">
                  <div className="title-5 truncate text-white">{currentUser.full_name}</div>
                  <div className="caption-5 truncate text-slate-400">{currentUser.email}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={openProfileModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-[#313131] hover:text-white"
                title="Edit business profile"
              >
                <PencilSimple size={14} weight="bold" />
              </button>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="caption-5 rounded-full bg-[#181818] px-2 py-0.5 text-emerald-400">
                {currentUser.role}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="button-xsm inline-flex items-center gap-1 rounded-lg border border-[#313131] bg-[#181818] px-2 py-1 text-slate-200 hover:bg-[#313131]"
              >
                <SignOut size={13} weight="bold" />
                Sign out
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between caption-5 text-slate-300">
            <span className="inline-flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  dbOnline === false
                    ? 'bg-rose-500'
                    : dbOnline
                      ? 'bg-emerald-500'
                      : 'bg-amber-400'
                }`}
              />
              {dbOnline === false ? 'Offline' : dbOnline ? 'Live synced' : 'Connecting'}
            </span>
            <span className="caption-3 rounded bg-[#272727] px-2 py-0.5 text-emerald-400">
              INR ₹
            </span>
          </div>

          <div className="flex items-center gap-2 caption-5 text-slate-400">
            <Globe size={14} weight="duotone" className="shrink-0 text-emerald-400" />
            <span>Rupee ₹ Business Suite</span>
          </div>

          <button
            type="button"
            onClick={() => goRoute('/')}
            className="button-xsm flex w-full items-center justify-center gap-2 rounded-lg border border-[#313131] bg-[#272727] px-3 py-2 text-slate-200 transition-colors duration-300 hover:bg-[#313131]"
          >
            <ArrowLeft size={14} weight="bold" />
            Overview site
          </button>

          {!clearConfirmOpen ? (
            <button
              type="button"
              disabled={clearing}
              onClick={() => setClearConfirmOpen(true)}
              className="button-xsm flex w-full items-center justify-center gap-2 rounded-lg border border-[#313131] bg-[#181818] px-3 py-2 text-slate-400 transition-colors duration-300 hover:border-rose-500/40 hover:text-rose-400 disabled:opacity-50"
            >
              <Trash size={14} weight="bold" />
              Reset workspace
            </button>
          ) : (
            <div className="space-y-2 rounded-lg border border-rose-500/40 bg-[#272727] p-2">
              <p className="caption-5 text-rose-300">Delete your business records?</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setClearConfirmOpen(false)}
                  className="button-xsm flex-1 rounded-lg border border-[#313131] bg-[#181818] py-1 text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={clearing}
                  onClick={handleClearData}
                  className="button-xsm flex-1 rounded-lg bg-rose-600 py-1 text-white"
                >
                  {clearing ? 'Clearing' : 'Confirm'}
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Floating Mobile Top Bar */}
        <header className="sticky top-4 z-30 mx-4 mt-4 lg:hidden">
          <div className="flex items-center justify-between rounded-2xl border border-[#272727] bg-[#181818]/95 px-4 py-2 text-white backdrop-blur-md">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <CurrencyInr size={16} weight="bold" />
              </div>
              <span className="title-3 text-white">GrowSphere</span>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#313131] bg-[#272727] text-white"
              aria-label="Toggle workspace menu"
              aria-expanded={mobileMenuOpen}
            >
              <span
                className={`absolute transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  mobileMenuOpen ? 'rotate-90 opacity-0' : 'rotate-0 opacity-100'
                }`}
              >
                <List size={18} weight="bold" />
              </span>
              <span
                className={`absolute transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  mobileMenuOpen ? 'rotate-0 opacity-100' : '-rotate-90 opacity-0'
                }`}
              >
                <X size={18} weight="bold" />
              </span>
            </button>
          </div>
        </header>

        {/* Full-Height Mobile Drawer (B7) */}
        <div
          aria-hidden={!mobileMenuOpen}
          className={`fixed inset-0 z-20 flex flex-col justify-between bg-[#181818]/95 px-6 pt-24 pb-8 text-white backdrop-blur-xl transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:hidden ${
            mobileMenuOpen
              ? 'pointer-events-auto translate-y-0 opacity-100'
              : 'pointer-events-none -translate-y-4 opacity-0'
          }`}
        >
          <div className="space-y-2">
            {NAV_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  style={{ transitionDelay: mobileMenuOpen ? `${Math.min(idx * 60, 360)}ms` : '0ms' }}
                  className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isActive
                      ? `title-3 ${item.activeBg}`
                      : 'body-2 border-[#313131] bg-[#1F1F1F] text-slate-200'
                  } ${mobileMenuOpen ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'}`}
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                      isActive ? item.iconBg : `bg-[#272727] ${item.idleIcon}`
                    }`}
                  >
                    <Icon size={16} weight={isActive ? 'fill' : 'duotone'} />
                  </span>
                  <span className="flex-1">{item.label}</span>
                  {item.id === 'decisions' && (decisionsData?.pendingCount || 0) > 0 && (
                    <span className="caption-3 rounded-full bg-amber-500 px-2 py-0.5 text-slate-950 tabular-nums">
                      {decisionsData.pendingCount}
                    </span>
                  )}
                  {item.id === 'money' && (paymentsData?.pendingCount || 0) > 0 && (
                    <span className="caption-3 rounded-full bg-emerald-600 px-2 py-0.5 text-white tabular-nums">
                      {paymentsData.pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#313131] bg-[#1F1F1F] px-3 py-2">
              <div className="min-w-0">
                <div className="title-5 truncate text-white">{currentUser.full_name}</div>
                <div className="caption-5 truncate text-slate-400">{currentUser.email}</div>
              </div>
              <button
                type="button"
                onClick={openProfileModal}
                className="button-xsm rounded-lg border border-[#313131] bg-[#272727] px-2 py-1 text-white"
              >
                Profile
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="button-xsm shrink-0 rounded-lg border border-[#313131] bg-[#272727] px-2 py-1 text-white"
              >
                Sign out
              </button>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => goRoute('/')}
                className="button-sm flex-1 rounded-xl border border-[#313131] bg-[#272727] px-3 py-2 text-white"
              >
                Overview site
              </button>
              <button
                type="button"
                disabled={clearing}
                onClick={handleClearData}
                className="button-sm flex-1 rounded-xl border border-rose-500/40 bg-[#272727] px-3 py-2 text-rose-300"
              >
                Reset data
              </button>
            </div>
          </div>
        </div>

        <main
          id="workspace-main"
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-4 lg:py-4"
        >
          <div key={activeTab} className="animate-view-in">
            {activeTab === 'home' && (
              <HomeView
                data={overview}
                currentUser={currentUser}
                loading={overviewLoading}
                error={overviewError}
                onRefresh={refreshAll}
                onNavigate={navigateTo}
                onNotify={notify}
              />
            )}

            {activeTab === 'departments' && (
              <DepartmentsView
                data={departmentsData}
                loading={departmentsLoading}
                error={departmentsError}
                onRefresh={refreshDerived}
                onNotify={notify}
                onNavigate={navigateTo}
              />
            )}

            {activeTab === 'tasks-team' && (
              <TasksTeamView
                tasks={tasks}
                insights={insights}
                currentUser={currentUser}
                departmentNames={departmentNames}
                loading={tasksLoading || insightsLoading}
                error={tasksError || insightsError}
                navIntent={navIntent?.tab === 'tasks-team' ? navIntent : null}
                onConsumeIntent={clearNavIntent}
                onRefresh={refreshDerived}
                onNotify={notify}
              />
            )}

            {activeTab === 'owners' && (
              <OwnersView
                data={ownersData}
                loading={ownersLoading}
                error={ownersError}
                onRefresh={refreshDerived}
                onNotify={notify}
              />
            )}

            {activeTab === 'decisions' && (
              <DecisionsView
                data={decisionsData}
                overview={overview}
                loading={decisionsLoading}
                error={decisionsError}
                onRefresh={refreshDerived}
                onNotify={notify}
              />
            )}

            {activeTab === 'money' && (
              <MoneyView
                transactions={transactions}
                paymentsData={paymentsData}
                insights={insights}
                currentUser={currentUser}
                departmentNames={departmentNames}
                loading={txLoading || paymentsLoading}
                error={txError || paymentsError || insightsError}
                filterType={txFilterType}
                deptFilter={txDeptFilter}
                searchQuery={txSearch}
                navIntent={navIntent?.tab === 'money' ? navIntent : null}
                onConsumeIntent={clearNavIntent}
                onFilterChange={setTxFilterType}
                onDeptFilterChange={setTxDeptFilter}
                onSearchChange={setTxSearch}
                onRefresh={refreshDerived}
                onNotify={notify}
              />
            )}
          </div>
        </main>
      </div>

      {/* Business Profile Settings Modal */}
      <Modal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        title="Business profile"
        subtitle="Details saved here appear automatically on GST invoices and employee salary slips."
      >
        <form onSubmit={handleProfileSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Full name</label>
              <input
                type="text"
                required
                value={profileForm.full_name}
                onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-700"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Role</label>
              <input
                type="text"
                value={profileForm.role}
                onChange={(e) => setProfileForm({ ...profileForm, role: e.target.value })}
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Business name</label>
              <input
                type="text"
                value={profileForm.business_name}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, business_name: e.target.value })
                }
                placeholder="Your company name"
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-700"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">GSTIN (optional)</label>
              <input
                type="text"
                value={profileForm.gstin}
                onChange={(e) => setProfileForm({ ...profileForm, gstin: e.target.value })}
                placeholder="e.g. 29ABCDE1234F1Z5"
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 uppercase outline-none focus:border-emerald-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Phone</label>
              <input
                type="tel"
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-700"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">City</label>
              <input
                type="text"
                value={profileForm.city}
                onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-700"
              />
            </div>
            <div>
              <label className="caption-4 mb-1 block text-slate-700">Industry</label>
              <input
                type="text"
                value={profileForm.industry}
                onChange={(e) => setProfileForm({ ...profileForm, industry: e.target.value })}
                className="body-4 w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-emerald-700"
              />
            </div>
          </div>

          {profileError && <p className="body-5 text-rose-600">{profileError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setProfileModalOpen(false)}
              className="button-sm rounded-xl border border-slate-200 px-3 py-2 text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={profileSaving}
              className="button-sm rounded-xl bg-emerald-700 px-3 py-2 text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {profileSaving ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </form>
      </Modal>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
