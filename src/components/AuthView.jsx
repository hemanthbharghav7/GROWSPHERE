import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Buildings,
  ChartPieSlice,
  CurrencyInr,
  EnvelopeSimple,
  Eye,
  EyeSlash,
  LockKey,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  UsersThree,
} from '@phosphor-icons/react';
import { loginUser, registerUser } from '../api';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FEATURE_CARDS = [
  {
    icon: Buildings,
    title: 'Departments and budgets',
    detail: 'Track monthly Rupee spending caps across Sales, Operations, and Finance.',
    badgeClass: 'bg-emerald-600 text-white',
  },
  {
    icon: UsersThree,
    title: 'Payroll and team hours',
    detail: 'Post monthly salaries in one click and download employee payslips.',
    badgeClass: 'bg-white text-slate-900',
  },
  {
    icon: ChartPieSlice,
    title: 'Equity, GST, and invoices',
    detail: 'Split founder ownership fairly and print GST invoices in Rupees.',
    badgeClass: 'bg-amber-500 text-slate-950',
  },
];

export default function AuthView({ initialMode = 'login', onSuccess, onBackHome }) {
  const [mode, setMode] = useState(initialMode === 'register' ? 'register' : 'login');
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [industry, setIndustry] = useState('Retail & Wholesale');
  const [role, setRole] = useState('Founder');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanEmail = email.trim();
    if (mode === 'register' && (!fullName.trim() || !businessName.trim())) {
      setErrorMsg('Please enter your full name and business name.');
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    try {
      setSubmitting(true);
      const res =
        mode === 'register'
          ? await registerUser({
              full_name: fullName.trim(),
              business_name: businessName.trim(),
              phone: phone.trim(),
              city: city.trim(),
              industry: industry.trim(),
              role: role.trim() || 'Founder',
              email: cleanEmail,
              password,
            })
          : await loginUser({
              email: cleanEmail,
              password,
            });
      onSuccess?.(res?.user);
    } catch (err) {
      setErrorMsg(err.message || 'Please check your email and password and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="button-sm inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            <ArrowLeft size={16} weight="bold" />
            Back to overview
          </button>

          <span className="caption-4 hidden text-slate-500 sm:inline">
            Private workspace access
          </span>
        </div>

        <div className="grid grid-cols-1 overflow-hidden rounded-3xl border border-slate-200 bg-white lg:grid-cols-12">
          {/* Left Dark Showcase Panel */}
          <aside className="flex flex-col justify-between bg-[#181818] p-8 text-white lg:col-span-5">
            <div>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <CurrencyInr size={20} weight="bold" />
                </span>
                <div>
                  <div className="title-2 text-white">GrowSphere</div>
                  <div className="caption-5 text-slate-400">Business Operations Platform</div>
                </div>
              </div>

              <h1 className="heading-4 mt-8 text-white">
                {mode === 'register'
                  ? 'Set up your private business account'
                  : 'Sign in to your business workspace'}
              </h1>
              <p className="body-5 mt-3 text-slate-300">
                Every business account keeps its own departments, team payroll, GST cashbook, and
                equity records safely separated.
              </p>

              <div className="mt-8 space-y-3">
                {FEATURE_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.title}
                      className="flex items-start gap-3 rounded-2xl border border-[#313131] bg-[#1F1F1F] p-4"
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.badgeClass}`}
                      >
                        <Icon size={18} weight="fill" />
                      </span>
                      <div>
                        <div className="title-4 text-white">{card.title}</div>
                        <p className="caption-5 mt-1 text-slate-400">{card.detail}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-8 flex items-center gap-2 rounded-xl border border-[#313131] bg-[#272727] p-3">
              <ShieldCheck size={18} weight="fill" className="shrink-0 text-emerald-400" />
              <span className="caption-5 text-slate-300">
                Encrypted credentials and isolated workspace storage for your business.
              </span>
            </div>
          </aside>

          {/* Right Auth Form */}
          <main className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7">
            <div className="mx-auto w-full max-w-md">
              <div className="inline-flex w-full rounded-2xl border border-slate-200 bg-[#FAF9F6] p-1">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`button-sm flex-1 rounded-xl px-4 py-2 transition-colors duration-300 ${
                    mode === 'login'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`button-sm flex-1 rounded-xl px-4 py-2 transition-colors duration-300 ${
                    mode === 'register'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create account
                </button>
              </div>

              <div className="mt-6">
                <h2 className="heading-5 text-slate-900">
                  {mode === 'register' ? 'Register your company' : 'Welcome back'}
                </h2>
                <p className="body-5 mt-1 text-slate-500">
                  {mode === 'register'
                    ? 'Save your founder and company details to launch your workspace.'
                    : 'Enter your registered email and password to open your workspace.'}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                {mode === 'register' && (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="caption-4 mb-1 block text-slate-700">Full name</label>
                        <div className="relative">
                          <User
                            size={16}
                            weight="duotone"
                            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="e.g. Ananya Deshmukh"
                            className="body-4 w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 outline-none focus:border-emerald-700"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="caption-4 mb-1 block text-slate-700">Your role</label>
                        <select
                          value={role}
                          onChange={(e) => setRole(e.target.value)}
                          className="body-4 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-emerald-700"
                        >
                          <option value="Founder">Founder</option>
                          <option value="Partner">Partner</option>
                          <option value="Finance Lead">Finance Lead</option>
                          <option value="Operations Manager">Operations Manager</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="caption-4 mb-1 block text-slate-700">Business name</label>
                        <div className="relative">
                          <Buildings
                            size={16}
                            weight="duotone"
                            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            type="text"
                            required
                            value={businessName}
                            onChange={(e) => setBusinessName(e.target.value)}
                            placeholder="e.g. Deshmukh Traders"
                            className="body-4 w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 outline-none focus:border-emerald-700"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="caption-4 mb-1 block text-slate-700">Industry</label>
                        <select
                          value={industry}
                          onChange={(e) => setIndustry(e.target.value)}
                          className="body-4 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-emerald-700"
                        >
                          <option value="Retail & Wholesale">Retail and Wholesale</option>
                          <option value="Manufacturing">Manufacturing</option>
                          <option value="Services & Agency">Services and Agency</option>
                          <option value="Food & Hospitality">Food and Hospitality</option>
                          <option value="Technology">Technology</option>
                          <option value="Healthcare">Healthcare</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="caption-4 mb-1 block text-slate-700">
                          Phone number (optional)
                        </label>
                        <div className="relative">
                          <Phone
                            size={16}
                            weight="duotone"
                            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="9876543210"
                            className="body-4 w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 outline-none focus:border-emerald-700"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="caption-4 mb-1 block text-slate-700">
                          City (optional)
                        </label>
                        <div className="relative">
                          <MapPin
                            size={16}
                            weight="duotone"
                            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            type="text"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            placeholder="e.g. Bengaluru"
                            className="body-4 w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 outline-none focus:border-emerald-700"
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="caption-4 mb-1 block text-slate-700">Email address</label>
                  <div className="relative">
                    <EnvelopeSimple
                      size={16}
                      weight="duotone"
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.in"
                      className="body-4 w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 outline-none focus:border-emerald-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="caption-4 mb-1 block text-slate-700">Password</label>
                  <div className="relative">
                    <LockKey
                      size={16}
                      weight="duotone"
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="body-4 w-full rounded-xl border border-slate-200 bg-white py-2 pr-10 pl-9 outline-none focus:border-emerald-700"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeSlash size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="body-5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700"
                  >
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="button-md flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 active:scale-[0.98] disabled:opacity-50"
                >
                  {submitting
                    ? mode === 'register'
                      ? 'Creating account...'
                      : 'Signing in...'
                    : mode === 'register'
                      ? 'Create account and continue'
                      : 'Sign in to workspace'}
                  <ArrowRight size={18} weight="bold" />
                </button>
              </form>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
