"""
Reproducible Synthetic Cohort & AI Follow-Up Prioritization Evaluation Script.

IMPORTANT:
- Uses 100% synthetic non-clinical care-continuity data.
- Evaluates ranking behavior (high vs low outreach gap separation) rather than
  fabricating clinical diagnostic accuracy metrics.
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.ai.multilingual_assistant import answer_multilingual_query
from app.ai.prioritization import FollowUpPrioritizer, PrioritizationInput, generate_synthetic_training_cohort
from app.ai.trend_analysis import analyze_health_trends


def run_evaluation() -> dict:
    cohort = generate_synthetic_training_cohort(n_samples=240, seed=42)
    prioritizer = FollowUpPrioritizer()

    high_risk_case = PrioritizationInput(
        days_since_last_measurement=21,
        missed_appointments_count=3,
        measurement_frequency_30d=1,
        previous_followup_outcome_score=2,
        self_reported_barriers=["transport_cost", "work_hours"],
    )
    low_risk_case = PrioritizationInput(
        days_since_last_measurement=2,
        missed_appointments_count=0,
        measurement_frequency_30d=7,
        previous_followup_outcome_score=0,
        self_reported_barriers=[],
    )

    high_res = prioritizer.predict(high_risk_case)
    low_res = prioritizer.predict(low_risk_case)

    trend_sample = analyze_health_trends(
        [
            {"measurement_type": "bp", "systolic": 134, "diastolic": 84, "measured_at": "2026-11-01T09:00:00Z"},
            {"measurement_type": "bp", "systolic": 148, "diastolic": 92, "measured_at": "2026-11-06T09:00:00Z"},
            {"measurement_type": "bp", "systolic": 164, "diastolic": 100, "measured_at": "2026-11-11T09:00:00Z"},
        ]
    )

    guardrail_check = answer_multilingual_query("Which medicine dosage should I prescribe?", "en")

    report = {
        "synthetic_cohort_samples": len(cohort),
        "model_type": prioritizer.model_type,
        "experimental_notice": high_res["experimental_notice"],
        "high_gap_case": high_res,
        "engaged_low_gap_case": low_res,
        "priority_ordering_verified": high_res["priority_score"] > low_res["priority_score"],
        "trend_flags_triggered": [f["code"] for f in trend_sample["flags"]],
        "assistant_guardrail_enforced": guardrail_check["guardrail_triggered"],
    }
    return report


if __name__ == "__main__":
    output = run_evaluation()
    print(json.dumps(output, indent=2))
