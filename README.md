# SwasthyaLoop — Preventive Healthcare & Chronic Care Continuity Platform

SwasthyaLoop is an AI-enabled preventive healthcare prototype designed to connect **patients**, **community health workers (ASHA/ANM)**, and **PHC clinicians** around ongoing hypertension and diabetes care continuity.

> **Important Clinical & Responsible AI Disclaimer:**
> SwasthyaLoop is a care-coordination and decision-support prototype built strictly with synthetic data. It does **not** diagnose diseases, prescribe or modify medications, or replace qualified healthcare professionals. Follow-up prioritization scores are experimental outputs trained on synthetic engagement data. ABDM (Ayushman Bharat Digital Mission) integration is reserved as a future integration point only and is not active.

---

## Core Capabilities

1. **Patient Application (PWA, Multilingual EN / HI / TE)**
   - Patient registration and JWT-authenticated sign-in
   - Blood pressure & blood glucose measurement logging with medication adherence self-reporting
   - Historical BP & glucose trend charts (Recharts) and configurable threshold flags
   - Appointment reminders and multilingual notification logs
   - Reviewed preventive health education guides & guarded multilingual assistant (English, हिन्दी, తెలుగు)

2. **Community Health Worker (ASHA / ANM) Dashboard**
   - Cohort summary: Follow-ups due today, overdue appointments, missing measurement alerts
   - Household-level overview (`HH-MG-01` through `HH-TD-05`) across 14 synthetic patients
   - Patient management & care record entry
   - Experimental AI Follow-Up Priority Queue with plain-language factor explanations
   - Patient outreach outcome tracking (`home_visit`, `phone_call`, `clinic_visit`)

3. **Clinician Dashboard & Summary**
   - Cohort risk filtering (`Needs Review`, `Referred`, `Active`, `Stabilized`)
   - Historical BP/glucose charts, trend drift analysis, and configurable facility thresholds
   - Non-diagnostic AI-generated care summaries
   - Clinician referral & care status management

---

## Quick Start (Live Full-Stack Preview)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The Express + Vite server initializes the 9-table SQLite database (`./data/swasthyaloop.db`) and seeds 14 synthetic patients (`SL-1001` – `SL-1014`), 2 community health workers, and 1 clinician.

### Netlify Frontend Deploy

The Netlify build command installs dependencies from `package-lock.json` with `npm ci` before running Vite, so CLI deploy previews also work from a checkout without `node_modules`. Netlify publishes the frontend from `dist`. The deploy does not run the local Express/SQLite API, so features that require `/api` need a separate backend deployment.

### Python FastAPI + PostgreSQL + Docker Stack

To run the containerized PostgreSQL + FastAPI + React stack:

```bash
docker compose up --build
```

FastAPI interactive OpenAPI documentation is available at `http://localhost:8000/docs`.

---

## Hackathon Demo Walkthrough

1. Click **Sign In / Demo** on the landing page.
2. Select **Community Health Worker (ASHA) — Kavitha Reddy (`asha.kavitha@swasthyaloop.org`)**.
3. Explore the **CHW Dashboard** (due today, overdue, missing data alerts, and household grouping).
4. Open **Patient Management**, choose a patient (e.g., `SL-1001 Lakshmi Devi`), and submit a new **Blood Pressure** measurement (e.g., `162/98`).
5. Inspect the updated **Blood Pressure Trend** chart and trend flags immediately below.
6. Click **Run AI Follow-Up Prioritization** to recompute the patient's priority score and plain-language rationale, then check the **AI Priority Queue** tab.
7. Record a **Patient Outreach Outcome** (e.g., *ASHA Home Visit — Completed*).
8. Sign out and sign in as **PHC Clinician — Dr. Arvind Nair (`dr.arvind@swasthyaloop.org`)** to review the patient summary, inspect configurable thresholds, and submit a referral recommendation.
9. Sign in as **Patient — Lakshmi Devi (`lakshmi.devi@swasthyaloop.org`)** and switch between **English**, **हिन्दी**, and **తెలుగు** in the header or **Settings & Language** page.

---

## Running Automated Tests & Reproducible Evaluation

```bash
# TypeScript unit & API integration tests
npm test
npx tsx --test server/routes.test.ts

# Python AI unit tests
python3 -m unittest discover -s backend/tests

# Reproducible synthetic cohort evaluation
python3 backend/evaluate.py
```
