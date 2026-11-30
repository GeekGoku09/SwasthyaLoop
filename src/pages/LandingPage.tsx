import React from 'react';
import { ArrowRight, CheckCircle2, Globe2, ShieldCheck, Stethoscope, Users } from 'lucide-react';
import { PWAInstallButton } from '../components/PWAControls';

interface LandingPageProps {
  onNavigate: (path: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            SwasthyaLoop
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#overview" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Overview
            </a>
            <a href="#care-model" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Care Model
            </a>
            <a href="#safety" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Safety &amp; AI
            </a>
            <a href="#architecture" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Architecture
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/auth')}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              Sign In / Demo
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Split */}
        <section id="overview" className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-12 lg:py-16">
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
              <div className="flex flex-col justify-between space-y-6 lg:col-span-6">
                <div className="space-y-4">
                  <p className="text-xs font-semibold tracking-wide text-teal-700">
                    Preventive Healthcare &amp; Chronic Care Continuity
                  </p>
                  <h1
                    className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl leading-[1.12]"
                    style={{ textWrap: 'balance' }}
                  >
                    Keeping Hypertension and Diabetes Care Connected Between Clinic Visits
                  </h1>
                  <p className="max-w-xl text-base leading-relaxed text-slate-600">
                    SwasthyaLoop links patient home monitoring, ASHA and ANM community outreach,
                    and Primary Health Centre clinician review into one shared care-continuity
                    workflow in English, हिन्दी, and తెలుగు.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => onNavigate('/auth')}
                      className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
                    >
                      Launch Demo Workspace
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('/auth?mode=register')}
                      className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      Patient Registration
                    </button>
                    <PWAInstallButton />
                  </div>

                  <p className="text-xs leading-relaxed text-slate-500">
                    Prototype Notice: Decision-support and care-coordination platform using synthetic
                    cohort data. Does not diagnose diseases, prescribe medications, or replace
                    qualified healthcare professionals.
                  </p>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-72 w-full overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-teal-50 to-slate-100 lg:h-full lg:min-h-[380px]">
                  <img
                    src="/src/assets/images/hero_care_continuity_1796058810268.jpg"
                    alt="Community health worker checking a patient's blood pressure and logging results on a tablet in a primary health center"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* 4-column summary bar below hero split */}
            <div className="mt-10 grid grid-cols-2 gap-4 border-t border-slate-200 pt-8 lg:grid-cols-4">
              <div className="space-y-1">
                <p className="font-mono-tabular text-2xl font-bold text-slate-900">3 Roles</p>
                <p className="text-xs text-slate-600">Patient, ASHA/ANM Worker, PHC Clinician</p>
              </div>
              <div className="space-y-1">
                <p className="font-mono-tabular text-2xl font-bold text-slate-900">14 Patients</p>
                <p className="text-xs text-slate-600">Synthetic longitudinal BP &amp; glucose cohort</p>
              </div>
              <div className="space-y-1">
                <p className="font-mono-tabular text-2xl font-bold text-slate-900">EN · HI · TE</p>
                <p className="text-xs text-slate-600">Multilingual interface &amp; education guardrails</p>
              </div>
              <div className="space-y-1">
                <p className="font-mono-tabular text-2xl font-bold text-slate-900">9 Tables</p>
                <p className="text-xs text-slate-600">Consent, audit logging &amp; RBAC enforced</p>
              </div>
            </div>
          </div>
        </section>

        {/* Mechanism / Care Model */}
        <section id="care-model" className="mx-auto max-w-7xl px-6 py-14">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              End-to-End Care Continuity Loop
            </h2>
            <p className="text-sm text-slate-600">
              Each measurement, missed appointment, and outreach interaction updates a shared
              timeline across the care team.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-xs font-semibold text-teal-700">01</span>
                <Users className="h-5 w-5 text-teal-700" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">
                Patient Monitoring &amp; Multilingual Support
              </h3>
              <p className="text-sm leading-relaxed text-slate-600">
                Patients log blood pressure, fasting or post-meal blood glucose, and medication
                continuity while accessing preventive guidance in English, Hindi, or Telugu.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-xs font-semibold text-teal-700">02</span>
                <Globe2 className="h-5 w-5 text-blue-700" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">
                ASHA / ANM Priority Outreach Queue
              </h3>
              <p className="text-sm leading-relaxed text-slate-600">
                An explainable follow-up prioritization model ranks overdue visits, monitoring gaps,
                and access barriers into High, Medium, and Low outreach queues by household.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-xs font-semibold text-teal-700">03</span>
                <Stethoscope className="h-5 w-5 text-teal-700" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">
                Clinician Trend Review &amp; Referral
              </h3>
              <p className="text-sm leading-relaxed text-slate-600">
                Medical officers review historical BP/glucose charts, facility-configurable
                threshold flags, and outreach notes before recording referral decisions.
              </p>
            </div>
          </div>
        </section>

        {/* Responsible AI & Architecture */}
        <section id="safety" className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-14">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-teal-700">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Responsible AI &amp; Clinical Boundaries
                  </h2>
                </div>
                <ul className="space-y-3 text-sm text-slate-600">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>Follow-up prioritization, not diagnosis:</strong> Ranks outreach
                      urgency using engagement gaps, missed appointments, and access barriers.
                      Results are explicitly labeled experimental on synthetic data.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>Configurable clinician thresholds:</strong> Trend alerts use editable
                      facility parameters subject to clinician review rather than hardcoded rules.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>Consent, RBAC &amp; Audit Trails:</strong> Granular patient consent
                      toggles govern AI prioritization, and every sensitive action is audit-logged.
                    </span>
                  </li>
                </ul>
              </div>

              <div id="architecture" className="rounded-xl border border-slate-200 bg-slate-50 p-6 space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Technical Stack &amp; Interoperability Roadmap
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Built with React, TypeScript, Tailwind CSS, Recharts, and PWA offline shell
                  support, paired with a relational 9-table persistence layer, JWT role-based
                  authentication, and a reproducible Python FastAPI + Scikit-learn + PostgreSQL
                  deployment stack.
                </p>
                <div className="border-t border-slate-200 pt-3 text-xs text-slate-500 space-y-1">
                  <p>
                    <strong>ABDM Status:</strong> Ayushman Bharat Digital Mission (ABHA) linking is
                    modeled strictly as a future integration point and is inactive in this
                    prototype.
                  </p>
                  <p>
                    <strong>Data Notice:</strong> All patient records in this workspace are 100%
                    synthetic.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            SwasthyaLoop · Preventive Care Continuity Prototype · Synthetic Data Only
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/auth')}
            className="text-xs font-semibold text-teal-700 hover:text-teal-800 text-left sm:text-right"
          >
            Open Interactive Demo
          </button>
        </div>
      </footer>
    </div>
  );
};
