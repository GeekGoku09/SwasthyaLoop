/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  ClipboardList,
  HeartPulse,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Settings,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { api, type AuthSession } from './lib/api';
import { AuthPage } from './pages/AuthPage';
import { ChwWorkspace } from './pages/ChwWorkspace';
import { ClinicianWorkspace } from './pages/ClinicianWorkspace';
import { LandingPage } from './pages/LandingPage';
import { PatientWorkspace } from './pages/PatientWorkspace';
import { SettingsPage } from './pages/SettingsPage';
import { DEFAULT_CLINICAL_THRESHOLDS } from './shared/aiEngine';
import { UI_TRANSLATIONS } from './shared/i18n';
import type {
  ClinicalThresholds,
  ConsentRecord,
  LanguageCode,
  PatientDetailBundle,
  PatientOverviewRow,
} from './shared/types';

function getRoleAvatar(role: 'patient' | 'chw' | 'clinician'): string {
  if (role === 'chw') return '/src/assets/images/avatar_chw_1796058811860.jpg';
  if (role === 'clinician') return '/src/assets/images/avatar_clinician_1796058812881.jpg';
  return '/src/assets/images/avatar_patient_1796058812437.jpg';
}

function getDefaultRouteForRole(role: 'patient' | 'chw' | 'clinician'): string {
  if (role === 'chw') return '/chw';
  if (role === 'clinician') return '/clinician';
  return '/patient';
}

export default function App() {
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [thresholds, setThresholds] = useState<ClinicalThresholds>(DEFAULT_CLINICAL_THRESHOLDS);
  const [patients, setPatients] = useState<PatientOverviewRow[]>([]);
  const [selectedBundle, setSelectedBundle] = useState<PatientDetailBundle | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navigate = useCallback((nextPath: string) => {
    const cleanPath = nextPath.split('?')[0] || '/';
    window.history.pushState({}, '', nextPath);
    setRoute(cleanPath);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadWorkspaceData = useCallback(async (activeSession: AuthSession) => {
    setLoadingData(true);
    try {
      const [patientsRes, thresholdsRes] = await Promise.all([
        api.getPatients(activeSession.token),
        api.getThresholds(activeSession.token),
      ]);
      setPatients(patientsRes.patients);
      setThresholds(thresholdsRes.thresholds);

      const initialPatientId =
        activeSession.patientId ?? patientsRes.patients[0]?.patient.id ?? null;
      if (initialPatientId) {
        const bundle = await api.getPatientBundle(activeSession.token, initialPatientId);
        setSelectedBundle(bundle);
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  const handleAuthenticated = async (newSession: AuthSession) => {
    setSession(newSession);
    setLanguage(newSession.user.preferredLanguage);
    const targetRoute = getDefaultRouteForRole(newSession.user.role);
    navigate(targetRoute);
    await loadWorkspaceData(newSession);
  };

  const handleSignOut = () => {
    setSession(null);
    setPatients([]);
    setSelectedBundle(null);
    navigate('/');
  };

  const handleSelectPatient = async (patientId: number) => {
    if (!session) return;
    setLoadingData(true);
    try {
      const bundle = await api.getPatientBundle(session.token, patientId);
      setSelectedBundle(bundle);
    } finally {
      setLoadingData(false);
    }
  };

  const handleRefreshPatients = async () => {
    if (!session) return;
    const res = await api.getPatients(session.token);
    setPatients(res.patients);
  };

  const handleLanguageChange = async (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    if (session) {
      await api.updatePreferences(session.token, { preferredLanguage: nextLang });
      setSession({
        ...session,
        user: { ...session.user, preferredLanguage: nextLang },
      });
    }
  };

  const handleConsentsChange = (updated: ConsentRecord[]) => {
    if (!selectedBundle) return;
    setSelectedBundle({
      ...selectedBundle,
      consents: updated,
    });
  };

  // Unauthenticated routes: Landing or Auth
  if (!session) {
    if (route === '/auth') {
      const searchParams = new URLSearchParams(window.location.search);
      const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
      return (
        <>
          <AuthPage
            initialMode={initialMode}
            onAuthenticated={handleAuthenticated}
            onBack={() => navigate('/')}
          />
          <OfflineIndicator />
        </>
      );
    }
    return (
      <>
        <LandingPage onNavigate={navigate} />
        <OfflineIndicator />
      </>
    );
  }

  const t = UI_TRANSLATIONS[language];
  const role = session.user.role;

  const navItems =
    role === 'patient'
      ? [
          { path: '/patient', label: t.navDashboard, Icon: LayoutDashboard },
          { path: '/patient/measure', label: t.navMeasure, Icon: HeartPulse },
          { path: '/patient/trends', label: t.navTrends, Icon: Activity },
          { path: '/patient/reminders', label: t.navReminders, Icon: Bell },
          { path: '/settings', label: t.navSettings, Icon: Settings },
        ]
      : role === 'chw'
      ? [
          { path: '/chw', label: 'CHW Dashboard', Icon: LayoutDashboard },
          { path: '/chw/patients', label: 'Patient Management', Icon: Users },
          { path: '/chw/queue', label: 'AI Priority Queue', Icon: ListOrdered },
          { path: '/settings', label: 'Settings & Language', Icon: Settings },
        ]
      : [
          { path: '/clinician', label: 'Clinician Dashboard', Icon: Stethoscope },
          { path: '/clinician/summary', label: 'Patient Summary', Icon: ClipboardList },
          { path: '/chw/queue', label: 'AI Priority Queue', Icon: ListOrdered },
          { path: '/settings', label: 'Settings & Thresholds', Icon: Settings },
        ];

  const isPatientRoute = route.startsWith('/patient');
  const isChwRoute = route.startsWith('/chw');
  const isClinicianRoute = route.startsWith('/clinician');
  const isSettingsRoute = route === '/settings';

  const currentBreadcrumb =
    navItems.find((item) => route === item.path)?.label ??
    navItems.find((item) => item.path !== '/' && route.startsWith(item.path + '/'))?.label ??
    'Workspace';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Sidebar Navigation (Desktop) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <button
            type="button"
            onClick={() => navigate(getDefaultRouteForRole(role))}
            className="font-display text-lg font-bold tracking-tight text-slate-900"
          >
            SwasthyaLoop
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-4" aria-label="Workspace navigation">
          {navItems.map(({ path, label, Icon }) => {
            const active =
              route === path ||
              (path === '/clinician/summary' && route.startsWith('/clinician/summary'));
            return (
              <button
                key={path}
                type="button"
                onClick={() => navigate(path)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <div className="flex items-center gap-3">
            <img
              src={getRoleAvatar(role)}
              alt={`${session.user.fullName} avatar`}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-lg border border-slate-200 object-cover bg-slate-100 shrink-0"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">
                {session.user.fullName}
              </p>
              <p className="text-[11px] uppercase tracking-wide text-slate-500">{role}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {t.navLogout}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-3 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label="Toggle workspace menu"
                className="shrink-0 rounded-lg border border-slate-200 p-2 text-slate-700 lg:hidden"
              >
                {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2 text-xs text-slate-500">
                <span className="hidden sm:inline font-semibold text-slate-900">SwasthyaLoop</span>
                <span className="hidden sm:inline" aria-hidden="true">/</span>
                <span className="truncate font-medium text-slate-700">{currentBreadcrumb}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <label htmlFor="header-lang-select" className="sr-only">
                Select language
              </label>
              <select
                id="header-lang-select"
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 sm:px-2.5 text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
                <option value="te">తెలుగు</option>
              </select>
              <PWAInstallButton />
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 sm:px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 lg:hidden"
              >
                {t.navLogout}
              </button>
            </div>
          </div>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <nav className="mt-3 border-t border-slate-100 pt-3 space-y-1 lg:hidden">
              {navItems.map(({ path, label, Icon }) => (
                <button
                  key={path}
                  type="button"
                  onClick={() => navigate(path)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium ${
                    route === path ? 'bg-teal-50 text-teal-800 font-semibold' : 'text-slate-700'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          )}
        </header>

        <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
          {isSettingsRoute ? (
            <SettingsPage
              token={session.token}
              role={role}
              patientId={selectedBundle?.patient.id ?? session.patientId}
              language={language}
              thresholds={thresholds}
              consents={selectedBundle?.consents ?? []}
              onLanguageChange={handleLanguageChange}
              onConsentsChange={handleConsentsChange}
              onThresholdsChange={setThresholds}
            />
          ) : role === 'patient' || isPatientRoute ? (
            <PatientWorkspace
              token={session.token}
              subRoute={
                route === '/patient/measure'
                  ? 'measure'
                  : route === '/patient/trends'
                  ? 'trends'
                  : route === '/patient/reminders'
                  ? 'reminders'
                  : 'dashboard'
              }
              bundle={selectedBundle}
              thresholds={thresholds}
              language={language}
              loading={loadingData}
              onNavigate={navigate}
              onBundleUpdated={setSelectedBundle}
            />
          ) : role === 'clinician' && !isChwRoute ? (
            <ClinicianWorkspace
              token={session.token}
              subRoute={
                isClinicianRoute && route.startsWith('/clinician/summary') ? 'summary' : 'dashboard'
              }
              patients={patients}
              selectedBundle={selectedBundle}
              thresholds={thresholds}
              onSelectPatientSummary={async (id) => {
                await handleSelectPatient(id);
                navigate(`/clinician/summary/${id}`);
              }}
              onBundleUpdated={setSelectedBundle}
              onRefreshPatients={handleRefreshPatients}
              onNavigate={navigate}
            />
          ) : (
            <ChwWorkspace
              token={session.token}
              subRoute={
                route === '/chw/patients'
                  ? 'patients'
                  : route === '/chw/queue'
                  ? 'queue'
                  : 'dashboard'
              }
              patients={patients}
              selectedBundle={selectedBundle}
              thresholds={thresholds}
              language={language}
              loading={loadingData}
              onSelectPatient={handleSelectPatient}
              onBundleUpdated={setSelectedBundle}
              onRefreshPatients={handleRefreshPatients}
              onNavigate={navigate}
            />
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white px-6 py-3">
          <p className="text-[11px] leading-relaxed text-slate-500">
            {t.disclaimerBanner}
          </p>
        </footer>
      </div>

      <OfflineIndicator />
    </div>
  );
}
