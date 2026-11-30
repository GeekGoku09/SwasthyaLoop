import React, { useEffect, useState } from 'react';
import { ArrowLeft, ShieldCheck, Stethoscope, UserCheck, Users } from 'lucide-react';
import { api, type AuthSession, type DemoAccountInfo } from '../lib/api';
import type { LanguageCode } from '../shared/types';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  onAuthenticated: (session: AuthSession) => void;
  onBack: () => void;
}

const BARRIER_OPTIONS = [
  { id: 'transport_cost', label: 'Transport / travel distance' },
  { id: 'work_hours', label: 'Work schedule conflict' },
  { id: 'medicine_stockout', label: 'Medicine supply / refill gap' },
  { id: 'mobility_limitation', label: 'Mobility / caregiver need' },
];

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode = 'login',
  onAuthenticated,
  onBack,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountInfo[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Registration state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regAge, setRegAge] = useState('52');
  const [regGender, setRegGender] = useState('Female');
  const [regWard, setRegWard] = useState('Mangalagiri Ward 4');
  const [regPhone, setRegPhone] = useState('+91-90000-20001');
  const [regLang, setRegLang] = useState<LanguageCode>('en');
  const [regConditions, setRegConditions] = useState('Hypertension');
  const [regBarriers, setRegBarriers] = useState<string[]>([]);

  useEffect(() => {
    api
      .getDemoAccounts()
      .then((res) => setDemoAccounts(res.accounts))
      .catch(() => {});
  }, []);

  const handleDemoLogin = async (demoEmail: string) => {
    setError(null);
    setLoading(true);
    try {
      const session = await api.demoLogin(demoEmail);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in to demo account.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await api.login(email, password);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await api.register({
        email: regEmail,
        password: regPassword,
        fullName: regName,
        preferredLanguage: regLang,
        phone: regPhone,
        age: Number(regAge),
        gender: regGender,
        villageWard: regWard,
        conditions: regConditions,
        barriersToCare: regBarriers,
      });
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const toggleBarrier = (id: string) => {
    setRegBarriers((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 px-6 py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to SwasthyaLoop Overview
          </button>
          <span className="text-xs text-slate-500">Synthetic Hackathon Prototype</span>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Quick Demo Role Switcher */}
          <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="space-y-1.5 border-b border-slate-100 pb-4">
              <h1 className="font-display text-xl font-bold text-slate-900">
                Hackathon Demo Access
              </h1>
              <p className="text-xs leading-relaxed text-slate-600">
                Select any synthetic role below to launch a live JWT-authenticated session and test
                the complete end-to-end care continuity workflow.
              </p>
            </div>

            <div className="space-y-3">
              {demoAccounts.map((acc) => {
                const Icon =
                  acc.role === 'chw'
                    ? Users
                    : acc.role === 'clinician'
                    ? Stethoscope
                    : UserCheck;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    aria-label={`Demo Sign In as ${acc.label}: ${acc.name}`}
                    onClick={() => handleDemoLogin(acc.email)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 p-4 text-left transition-colors hover:border-teal-600 hover:bg-teal-50/40 disabled:opacity-60"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-teal-700">{acc.label}</p>
                        <p className="text-sm font-semibold text-slate-900">{acc.name}</p>
                        <p className="font-mono-tabular text-xs text-slate-500">{acc.email}</p>
                      </div>
                      <Icon className="h-5 w-5 shrink-0 text-teal-700 mt-0.5" aria-hidden="true" />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <ShieldCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span>Recommended Demo Sequence</span>
              </div>
              <p>
                1. Sign in as ASHA Worker (Kavitha Reddy) to view the cohort, log a BP reading,
                run AI prioritization, and record outreach. 2. Switch to PHC Clinician (Dr. Arvind
                Nair) to review the updated patient summary and referral status.
              </p>
            </div>
          </section>

          {/* Right: Standard Email Login & Patient Registration */}
          <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="inline-flex rounded-lg bg-slate-100 p-1" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                    mode === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Patient Registration
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-slate-700">
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@swasthyaloop.org"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700">
                      Full Name (Synthetic / Demo)
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="e.g., Padma Rao"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700">
                      Email Address
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="padma@example.org"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700">
                      Password (min 8 chars)
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      minLength={8}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-age" className="block text-xs font-medium text-slate-700">
                      Age
                    </label>
                    <input
                      id="reg-age"
                      type="number"
                      min={18}
                      max={120}
                      required
                      value={regAge}
                      onChange={(e) => setRegAge(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-tabular text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-gender" className="block text-xs font-medium text-slate-700">
                      Gender
                    </label>
                    <select
                      id="reg-gender"
                      value={regGender}
                      onChange={(e) => setRegGender(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="reg-ward" className="block text-xs font-medium text-slate-700">
                      Village / Ward
                    </label>
                    <input
                      id="reg-ward"
                      type="text"
                      required
                      value={regWard}
                      onChange={(e) => setRegWard(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-lang" className="block text-xs font-medium text-slate-700">
                      Preferred Language
                    </label>
                    <select
                      id="reg-lang"
                      value={regLang}
                      onChange={(e) => setRegLang(e.target.value as LanguageCode)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="en">English</option>
                      <option value="hi">हिन्दी (Hindi)</option>
                      <option value="te">తెలుగు (Telugu)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reg-cond" className="block text-xs font-medium text-slate-700">
                      Care Program
                    </label>
                    <select
                      id="reg-cond"
                      value={regConditions}
                      onChange={(e) => setRegConditions(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="Hypertension">Hypertension</option>
                      <option value="Type 2 Diabetes">Type 2 Diabetes</option>
                      <option value="Hypertension & Type 2 Diabetes">Both</option>
                    </select>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-700">
                    Self-Reported Access Barriers (Optional)
                  </span>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {BARRIER_OPTIONS.map((b) => (
                      <label
                        key={b.id}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700 cursor-pointer hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={regBarriers.includes(b.id)}
                          onChange={() => toggleBarrier(b.id)}
                          className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                        />
                        <span>{b.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
                >
                  {loading ? 'Creating Profile...' : 'Register Patient Account'}
                </button>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
