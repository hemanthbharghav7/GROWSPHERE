import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Buildings,
  CaretDown,
  ChartPieSlice,
  CheckCircle,
  Compass,
  CurrencyInr,
  Globe,
  Handshake,
  List,
  Receipt,
  ShieldCheck,
  SignIn,
  UserCircleCheck,
  UsersThree,
  X,
} from '@phosphor-icons/react';
import TaglineReveal from './TaglineReveal';
import { Modal } from './UiPrimitives';

function RevealSection({ children, className = '', id }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id={id}
      ref={ref}
      className={`reveal-section ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </section>
  );
}

const BENEFITS = [
  {
    icon: Buildings,
    title: 'Department budgets tracked every month',
    detail:
      'Set monthly Rupee budgets for Sales, Operations, or Marketing and spot overspending early across every team.',
    iconBox: 'bg-[#181818] text-white',
    tagText: 'text-slate-800 bg-slate-100',
    tag: 'Budgets',
  },
  {
    icon: UsersThree,
    title: 'Monthly payroll and salary slips',
    detail:
      'Assign employees to departments with salaries, post monthly payroll in one action, and print payslips anytime.',
    iconBox: 'bg-emerald-600 text-white',
    tagText: 'text-emerald-800 bg-emerald-50',
    tag: 'Payroll',
  },
  {
    icon: Receipt,
    title: 'Rupee GST ledger and tax invoices',
    detail:
      'Record sales and expenses with GST rates, track overdue customer dues, and print branded Rupee invoices.',
    iconBox: 'bg-emerald-700 text-white',
    tagText: 'text-emerald-800 bg-emerald-50',
    tag: 'Invoicing',
  },
  {
    icon: ChartPieSlice,
    title: 'Founder equity split and team hours',
    detail:
      'Balance founder equity to 100%, forecast profit payouts, and protect team work hours against burnout.',
    iconBox: 'bg-amber-500 text-slate-950',
    tagText: 'text-amber-800 bg-amber-50',
    tag: 'Equity',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Register your business profile',
    detail:
      'Create your private account with your company name, city, and role so every record stays isolated to your business.',
    badge: 'bg-emerald-600 text-white',
  },
  {
    step: '02',
    title: 'Add departments, staff, and owners',
    detail:
      'Set monthly Rupee budgets, add employees with salaries and work hours, and record founder equity percentages.',
    badge: 'bg-white text-slate-900',
  },
  {
    step: '03',
    title: 'Track cashflow and print invoices',
    detail:
      'Log Rupee entries with GST, chase overdue dues, print GST invoices or payslips, and review profit calculations.',
    badge: 'bg-amber-500 text-slate-950',
  },
];

const FAQS = [
  {
    q: 'Is my company data kept private from other businesses?',
    a: 'Yes. Every department, employee, transaction, invoice, and equity record is strictly isolated to your registered account.',
  },
  {
    q: 'Does GrowSphere start with sample or fake numbers?',
    a: 'No. Every newly registered business starts completely empty so your Rupee reports reflect only your real business entries.',
  },
  {
    q: 'Can I print GST invoices and employee salary slips?',
    a: 'Yes. Open any sales entry in Money to print a branded Rupee tax invoice, or generate monthly payslips in Employees and Tasks.',
  },
  {
    q: 'How does the equity split calculator handle uneven capital?',
    a: 'Use Auto split by capital to distribute 100.00% ownership proportionally based on each founder or investor contribution in Rupees.',
  },
  {
    q: 'Can I import or export spreadsheet records?',
    a: 'Yes. Upload a CSV spreadsheet in Money to preview rows before saving, and export your full cashbook with GST details anytime.',
  },
  {
    q: 'Can I track overdue customer invoices and vendor bills?',
    a: 'Yes. Add receivables and payables in Pending dues with due dates, see overdue alerts automatically, and mark items paid in one click.',
  },
];

export default function LandingView({
  currentUser,
  onOpenWorkspace,
  onOpenAuth,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [legalModal, setLegalModal] = useState(null);
  const [cookieDismissed, setCookieDismissed] = useState(() => {
    try {
      return localStorage.getItem('gs_cookie_ack') === '1';
    } catch {
      return false;
    }
  });

  const dismissCookies = () => {
    setCookieDismissed(true);
    try {
      localStorage.setItem('gs_cookie_ack', '1');
    } catch {
      // ignore storage errors
    }
  };

  const scrollToSection = (id) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900">
      {/* Skip to content */}
      <a
        href="#main-content"
        className="button-sm sr-only fixed top-4 left-4 z-50 rounded-xl bg-slate-900 px-3 py-2 text-white focus:not-sr-only focus:outline-none focus:ring-2 focus:ring-emerald-700"
      >
        Skip to content
      </a>

      {/* Floating Compact Navigation Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-4 z-40 flex justify-center px-4">
        <nav
          aria-label="Primary site navigation"
          className="pointer-events-auto flex w-full max-w-5xl items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/95 px-4 py-2 backdrop-blur-md"
        >
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2 rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <CurrencyInr size={18} weight="bold" />
            </span>
            <span className="title-3 text-slate-900">GrowSphere</span>
          </a>

          <div className="hidden items-center gap-6 md:flex">
            <button
              type="button"
              onClick={() => scrollToSection('benefits')}
              className="title-4 text-slate-600 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              Benefits
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="title-4 text-slate-600 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              How it works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faq')}
              className="title-4 text-slate-600 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              FAQ
            </button>
          </div>

          <div className="flex items-center gap-2">
            {currentUser ? (
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="button-sm hidden items-center gap-2 rounded-xl bg-emerald-700 px-3 py-2 text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 active:scale-[0.98] md:inline-flex"
              >
                <UserCircleCheck size={16} weight="fill" />
                {currentUser.full_name} workspace
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="button-sm hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-slate-50 md:inline-flex"
                >
                  <SignIn size={15} weight="bold" />
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="button-sm hidden items-center gap-2 rounded-xl bg-emerald-700 px-3 py-2 text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 active:scale-[0.98] md:inline-flex"
                >
                  Get started
                  <ArrowRight size={14} weight="bold" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-800 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 md:hidden"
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
        </nav>
      </header>

      {/* Full-Height Mobile Menu Panel */}
      <div
        aria-hidden={!mobileMenuOpen}
        className={`fixed inset-0 z-30 flex flex-col justify-between bg-[#FAF9F6]/95 px-6 pt-24 pb-8 backdrop-blur-xl transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:hidden ${
          mobileMenuOpen
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none -translate-y-4 opacity-0'
        }`}
      >
        <div className="flex flex-col gap-4">
          {[
            { label: 'Benefits', action: () => scrollToSection('benefits') },
            { label: 'How it works', action: () => scrollToSection('how-it-works') },
            { label: 'FAQ', action: () => scrollToSection('faq') },
            ...(currentUser
              ? [{ label: 'Open workspace', action: onOpenWorkspace }]
              : [
                  { label: 'Sign in', action: () => onOpenAuth('login') },
                  { label: 'Create account', action: () => onOpenAuth('register') },
                ]),
          ].map((item, idx) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                item.action();
              }}
              style={{ transitionDelay: mobileMenuOpen ? `${Math.min(idx * 60, 240)}ms` : '0ms' }}
              className={`heading-5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-slate-900 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                mobileMenuOpen ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="caption-4 text-slate-500">GrowSphere, Business Operations in INR ₹</p>
      </div>

      {/* Main Landing Content */}
      <main id="main-content" className="pt-24">
        {/* Hero Section */}
        <section id="top" className="mx-auto max-w-5xl px-4 pt-10 pb-16 sm:px-6 sm:pt-16">
          <div className="mx-auto max-w-[680px] text-center">
            <span className="caption-3 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-800">
              <Globe size={14} weight="bold" />
              Built for growing Indian businesses
            </span>

            <h1 className="heading-1 hero-heading-gradient mt-6">
              Run departments, payroll,
              <br />
              and Rupee cashflow in one place.
            </h1>

            <p className="body-2 mx-auto mt-6 max-w-[680px] text-slate-600">
              GrowSphere brings scattered sales sheets, monthly department budgets, employee hours,
              and founder equity splits into one private workspace.
            </p>

            {/* Single Primary CTA */}
            <div className="mt-8 flex flex-col items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => (currentUser ? onOpenWorkspace() : onOpenAuth('register'))}
                className="button-md inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 active:scale-[0.98]"
              >
                {currentUser ? 'Open my workspace' : 'Create free business account'}
                <ArrowRight size={18} weight="bold" />
              </button>
              {!currentUser && (
                <p className="caption-4 text-slate-500">
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    Sign in here
                  </button>
                </p>
              )}
            </div>
          </div>

          {/* Clean Workspace Preview Bento (Crisp White Cards + Refined Icon Accents) */}
          <div className="mt-12 rounded-3xl border border-slate-200 bg-white p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-slate-200" />
                <span className="h-3 w-3 rounded-full bg-slate-200" />
                <span className="h-3 w-3 rounded-full bg-slate-200" />
                <span className="caption-4 ml-2 text-slate-500">
                  Workspace preview (sample business figures)
                </span>
              </div>
              <span className="caption-3 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-emerald-800">
                Rupee ₹ Native
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: 'Money in',
                  value: '₹4,82,450',
                  badge: 'bg-emerald-600 text-white',
                  icon: CurrencyInr,
                },
                {
                  label: 'Department budgets',
                  value: '4 active',
                  badge: 'bg-[#181818] text-white',
                  icon: Buildings,
                },
                {
                  label: 'Monthly payroll',
                  value: '₹1,42,500',
                  badge: 'bg-emerald-600 text-white',
                  icon: UsersThree,
                },
                {
                  label: 'Team balance score',
                  value: '88 / 100',
                  badge: 'bg-amber-500 text-slate-950',
                  icon: Handshake,
                },
              ].map((stat) => {
                const StatIcon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="caption-4 text-slate-500">{stat.label}</span>
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-lg ${stat.badge}`}
                      >
                        <StatIcon size={15} weight="duotone" />
                      </span>
                    </div>
                    <div className="heading-6 mt-2 text-slate-900 tabular-nums">{stat.value}</div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-4">
                <div className="title-4 text-slate-900">Department spend and budget</div>
                <div className="mt-3 space-y-3">
                  {[
                    {
                      name: 'Sales',
                      spent: '₹1,14,200',
                      budget: '₹1,50,000',
                      pct: '76%',
                      bar: 'bg-emerald-600',
                    },
                    {
                      name: 'Operations',
                      spent: '₹84,650',
                      budget: '₹95,000',
                      pct: '89%',
                      bar: 'bg-amber-500',
                    },
                  ].map((d) => (
                    <div key={d.name}>
                      <div className="caption-4 flex justify-between text-slate-700 tabular-nums">
                        <span>{d.name}</span>
                        <span>
                          {d.spent} of {d.budget} ({d.pct})
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200">
                        <div className={`h-full rounded-full ${d.bar}`} style={{ width: d.pct }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-4">
                <div className="title-4 text-slate-900">Founder equity split preview</div>
                <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-slate-200">
                  <div className="bg-emerald-600" style={{ width: '50%' }} />
                  <div className="bg-[#181818]" style={{ width: '30%' }} />
                  <div className="bg-amber-500" style={{ width: '20%' }} />
                </div>
                <div className="mt-3 space-y-2">
                  <div className="caption-4 flex justify-between text-slate-700 tabular-nums">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-600" />
                      Ananya Deshmukh (50%)
                    </span>
                    <span className="font-semibold text-emerald-700">₹93,450</span>
                  </div>
                  <div className="caption-4 flex justify-between text-slate-700 tabular-nums">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-[#181818]" />
                      Karthik Menon (30%)
                    </span>
                    <span className="font-semibold text-slate-900">₹56,070</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Problem to Solution */}
        <RevealSection className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
          <div className="grid grid-cols-1 gap-4 rounded-3xl border border-slate-200 bg-white p-6 md:grid-cols-2 md:p-8">
            <div className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-6">
              <span className="caption-3 rounded-full bg-amber-100 px-3 py-1 text-amber-900">
                The everyday bottleneck
              </span>
              <h2 className="heading-6 mt-4 text-slate-900">
                Scattered sheets hide where money and hours go
              </h2>
              <p className="body-6 mt-2 text-slate-600">
                When sales sit in one file, pending bills sit in chat messages, and salaries are
                tallied by hand, small teams overspend budgets or overload key staff without notice.
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
              <span className="caption-3 rounded-full bg-white px-3 py-1 text-emerald-800">
                The GrowSphere system
              </span>
              <h2 className="heading-6 mt-4 text-slate-900">
                Connected departments, people, and Rupee records
              </h2>
              <p className="body-6 mt-2 text-slate-700">
                Link every employee, task, invoice, and GST entry to a department so budgets,
                monthly payroll, equity payouts, and team workload health update automatically.
              </p>
            </div>
          </div>
        </RevealSection>

        {/* Benefits */}
        <RevealSection id="benefits" className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
          <div className="max-w-[680px]">
            <span className="caption-3 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-800">
              Benefits
            </span>
            <h2 className="heading-3 mt-4 text-slate-900">
              Built for clear daily decisions across finance and people
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {BENEFITS.map((b) => {
              const Icon = b.icon;
              return (
                <article
                  key={b.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${b.iconBox}`}>
                      <Icon size={20} weight="fill" />
                    </div>
                    <span className={`caption-3 rounded-full px-3 py-1 ${b.tagText}`}>{b.tag}</span>
                  </div>
                  <h3 className="title-2 mt-4 text-slate-900">{b.title}</h3>
                  <p className="body-6 mt-2 text-slate-600">{b.detail}</p>
                </article>
              );
            })}
          </div>
        </RevealSection>

        {/* Mandatory Scroll Tagline Reveal Section */}
        <TaglineReveal />

        {/* High Contrast Dark Showcase Section */}
        <RevealSection id="how-it-works" className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
          <div className="rounded-3xl bg-[#181818] p-6 text-white sm:p-10">
            <div className="max-w-[680px]">
              <span className="caption-3 rounded-full bg-emerald-600 px-3 py-1 text-white">
                How it works
              </span>
              <h2 className="heading-3 mt-4 text-white">
                From blank workspace to full clarity in three steps
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
              {HOW_IT_WORKS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-[#313131] bg-[#1F1F1F] p-6"
                >
                  <span className={`caption-3 inline-flex rounded-lg px-2 py-1 tabular-nums ${item.badge}`}>
                    Step {item.step}
                  </span>
                  <h3 className="title-2 mt-4 text-white">{item.title}</h3>
                  <p className="body-6 mt-2 text-slate-300">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </RevealSection>

        {/* Role Proof and Use Cases */}
        <RevealSection className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="caption-3 text-emerald-700">Who uses GrowSphere</p>
                <h2 className="heading-5 mt-1 text-slate-900">
                  One shared workspace for every business partner
                </h2>
              </div>
              <span className="caption-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2 text-slate-700">
                <ShieldCheck size={16} weight="duotone" className="text-emerald-700" />
                Private company workspace with CSV export
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              {[
                {
                  role: 'Founders and partners',
                  summary:
                    'Check net profit, equity split percentages, hiring affordability, and approved business decisions in seconds.',
                  iconColor: 'text-emerald-700',
                },
                {
                  role: 'Department leads',
                  summary:
                    'Manage daily task boards, keep spending inside monthly Rupee budgets, and rebalance overloaded staff hours.',
                  iconColor: 'text-slate-900',
                },
                {
                  role: 'Finance and accounts',
                  summary:
                    'Log UPI or bank transactions with GST rates, print GST invoices, and follow up on overdue customer dues.',
                  iconColor: 'text-amber-600',
                },
              ].map((card) => (
                <div
                  key={card.role}
                  className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4"
                >
                  <div className="title-4 flex items-center gap-2 text-slate-900">
                    <CheckCircle size={18} weight="fill" className={card.iconColor} />
                    {card.role}
                  </div>
                  <p className="body-6 mt-2 text-slate-600">{card.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </RevealSection>

        {/* FAQ */}
        <RevealSection id="faq" className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
          <div className="max-w-[680px]">
            <span className="caption-3 rounded-full border border-slate-200 bg-white px-3 py-1 text-slate-700">
              FAQ
            </span>
            <h2 className="heading-3 mt-4 text-slate-900">Common questions</h2>
          </div>

          <div className="mt-8 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.q}
                  className={`rounded-2xl border p-4 transition-colors duration-300 ${
                    isOpen ? 'border-emerald-300 bg-white' : 'border-slate-200 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                  >
                    <span className="title-3 text-slate-900">{item.q}</span>
                    <CaretDown
                      size={18}
                      weight="bold"
                      className={`shrink-0 text-slate-500 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isOpen ? 'rotate-180 text-emerald-700' : 'rotate-0'
                      }`}
                    />
                  </button>
                  {isOpen && <p className="body-6 mt-3 text-slate-600">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </RevealSection>

        {/* Final CTA */}
        <RevealSection className="mx-auto max-w-5xl px-4 pt-8 pb-20 sm:px-6">
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-center sm:p-12">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-700 text-white">
              <ShieldCheck size={24} weight="fill" />
            </div>
            <h2 className="heading-3 mx-auto mt-4 max-w-[680px] text-slate-900">
              Ready to organize your entire business in Rupees
            </h2>
            <p className="body-3 mx-auto mt-3 max-w-[680px] text-slate-700">
              Create your private account, add departments and team records at your own pace, and
              export everything anytime.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => (currentUser ? onOpenWorkspace() : onOpenAuth('register'))}
                className="button-md inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 active:scale-[0.98]"
              >
                {currentUser ? 'Open workspace' : 'Register your business'}
                <ArrowRight size={18} weight="bold" />
              </button>
              {!currentUser && (
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="button-md inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-800 transition-colors duration-300 hover:bg-slate-50"
                >
                  Sign in
                </button>
              )}
            </div>
          </div>
        </RevealSection>
      </main>

      {/* Clean Footer */}
      <footer className="mx-auto max-w-5xl px-4 pb-12 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Compass size={18} weight="duotone" className="text-emerald-700" />
            <span className="caption-4 text-slate-600">
              GrowSphere, Business Operations, Equity, and Cashflow in Rupees
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="caption-4 text-slate-600 transition-colors duration-300 hover:text-slate-900"
            >
              Privacy policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="caption-4 text-slate-600 transition-colors duration-300 hover:text-slate-900"
            >
              Terms of use
            </button>
          </div>
        </div>
      </footer>

      {/* Preferences Notice */}
      {!cookieDismissed && (
        <div className="fixed bottom-4 left-4 z-40 max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-lg">
          <p className="caption-5 text-slate-600">
            GrowSphere keeps your session active so you stay signed in across visits. Your company
            records stay private inside your business account.
          </p>
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={dismissCookies}
              className="button-xsm rounded-xl bg-slate-900 px-3 py-2 text-white transition-colors duration-300 hover:bg-slate-800"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Privacy and Terms Modal */}
      <Modal
        open={Boolean(legalModal)}
        onClose={() => setLegalModal(null)}
        title={legalModal === 'privacy' ? 'Privacy policy' : 'Terms of use'}
        subtitle="GrowSphere workspace privacy commitment"
      >
        {legalModal === 'privacy' ? (
          <div className="body-6 space-y-3 text-slate-600">
            <p>
              GrowSphere isolates your account details, departments, employees, financial entries,
              equity records, and decisions strictly to your registered workspace.
            </p>
            <p>
              Account passwords are encrypted, and you may export your financial records to CSV
              anytime.
            </p>
          </div>
        ) : (
          <div className="body-6 space-y-3 text-slate-600">
            <p>
              GrowSphere is provided as an operational and financial planning workspace for startups
              and MSMEs. Calculations such as GST estimates, break even points, and profit shares
              are planning aids and should be reviewed with a qualified accountant before tax filing.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
