# SwasthyaLoop System Architecture

## 1. High-Level Component Diagram

```text
+-----------------------------------------------------------------------+
|                React 19 + TypeScript + Tailwind + Recharts PWA        |
|  - Patient App (EN / HI / TE, Measurements, Trends, Assistant)        |
|  - ASHA/ANM Dashboard (Households, AI Priority Queue, Outreach)       |
|  - Clinician Dashboard (Summaries, Configurable Thresholds, Referral) |
+-----------------------------------+-----------------------------------+
                                    | HTTPS / REST (Bearer JWT)
                                    v
+-----------------------------------------------------------------------+
|                     API & Auth Gateway Layer                          |
|  - Live Preview Runtime: Express (server.ts) + Zod + Scrypt + JWT     |
|  - Production Stack: Python FastAPI (backend/app/main.py) + Pydantic  |
|  - RBAC Enforcement (patient / chw / clinician) + Audit Logging       |
+-------------------+-------------------------------+-------------------+
                    |                               |
                    v                               v
+-----------------------------------+   +-------------------------------+
|        Relational Database        |   |       AI & Decision Support   |
|  - 9 Normalized Tables            |   | 1. Follow-Up Prioritization   |
|  - SQLite (Preview) / PostgreSQL  |   |    (Scikit-learn LogisticReg) |
|  - Consent & Audit Trail Enforced |   | 2. Health Trend Analysis      |
+-----------------------------------+   |    (Configurable Thresholds)  |
                                        | 3. Multilingual Assistant     |
                                        |    (EN / HI / TE Guardrails)  |
                                        +---------------+---------------+
                                                        |
                                                        v (Future Scope)
                                        +-------------------------------+
                                        | ABDM / ABHA Sandbox Adapter   |
                                        | (Inactive Future Integration) |
                                        +-------------------------------+
```

## 2. Relational Database Schema (9 Core Tables)

1. `users` (`id`, `email`, `password_hash`, `full_name`, `role`, `preferred_language`, `phone`, `created_at`)
2. `patient_profiles` (`id`, `user_id` FK, `patient_code`, `age`, `gender`, `village_ward`, `household_id`, `conditions`, `barriers_to_care`, `medication_adherence_status`, `care_status`, `abdm_abha_reference`, `created_at`, `updated_at`)
3. `health_measurements` (`id`, `patient_id` FK, `recorded_by_user_id` FK, `measurement_type`, `systolic`, `diastolic`, `pulse`, `glucose_mg_dl`, `glucose_context`, `adherence_reported`, `notes`, `measured_at`)
4. `follow_up_tasks` (`id`, `patient_id` FK, `assigned_chw_id` FK, `priority_level`, `priority_score`, `priority_reasons`, `is_experimental_synthetic_model`, `status`, `due_date`, `outreach_outcome`, `outreach_channel`, `completed_at`, `created_at`, `updated_at`)
5. `appointment_records` (`id`, `patient_id` FK, `clinician_id` FK, `scheduled_date`, `appointment_type`, `status`, `clinician_referral_notes`, `created_at`)
6. `consent_records` (`id`, `patient_id` FK, `consent_scope`, `granted`, `granted_at`, `revoked_at`, `updated_by_user_id` FK)
7. `health_worker_assignments` (`id`, `patient_id` FK, `chw_user_id` FK, `household_id`, `assigned_at`, `active`)
8. `audit_logs` (`id`, `actor_user_id` FK, `actor_role`, `action`, `resource_type`, `resource_id`, `details`, `created_at`)
9. `notification_logs` (`id`, `patient_id` FK, `recipient_user_id` FK, `channel`, `language`, `message`, `status`, `created_at`)

Plus `facility_thresholds` for clinician-configurable trend review parameters.
