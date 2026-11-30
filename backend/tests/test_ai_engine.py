import os
import sys
import unittest
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.ai.multilingual_assistant import answer_multilingual_query
from app.ai.prioritization import FollowUpPrioritizer, PrioritizationInput
from app.ai.trend_analysis import analyze_health_trends


class TestSwasthyaLoopAI(unittest.TestCase):
    def test_prioritization_orders_high_gap_above_engaged(self) -> None:
        model = FollowUpPrioritizer()
        high = model.predict(
            PrioritizationInput(
                days_since_last_measurement=22,
                missed_appointments_count=2,
                measurement_frequency_30d=1,
                previous_followup_outcome_score=2,
                self_reported_barriers=["transport_cost"],
            )
        )
        low = model.predict(
            PrioritizationInput(
                days_since_last_measurement=2,
                missed_appointments_count=0,
                measurement_frequency_30d=8,
                previous_followup_outcome_score=0,
                self_reported_barriers=[],
            )
        )
        self.assertEqual(high["priority_level"], "high")
        self.assertEqual(low["priority_level"], "low")
        self.assertGreater(high["priority_score"], low["priority_score"])
        self.assertIn("Experimental", high["experimental_notice"])

    def test_trend_analysis_flags_gaps_and_configurable_thresholds(self) -> None:
        now = datetime(2026, 11, 30, 10, 0, tzinfo=timezone.utc)
        readings = [
            {"measurement_type": "bp", "systolic": 132, "diastolic": 84, "measured_at": "2026-11-01T09:00:00Z"},
            {"measurement_type": "bp", "systolic": 146, "diastolic": 92, "measured_at": "2026-11-05T09:00:00Z"},
            {"measurement_type": "bp", "systolic": 164, "diastolic": 100, "measured_at": "2026-11-10T09:00:00Z"},
        ]
        result = analyze_health_trends(readings, reference_now=now)
        codes = {f["code"] for f in result["flags"]}
        self.assertTrue(result["missing_data_detected"])
        self.assertIn("MISSING_DATA_GAP", codes)
        self.assertIn("BP_URGENT_THRESHOLD", codes)
        self.assertIn("BP_UPWARD_DRIFT", codes)

    def test_multilingual_assistant_and_guardrail(self) -> None:
        te_reply = answer_multilingual_query("బీపీ సరిగ్గా ఎలా కొలవాలి?", "te")
        self.assertEqual(te_reply["language"], "te")
        self.assertFalse(te_reply["guardrail_triggered"])

        hi_reply = answer_multilingual_query("मेरी अगली अपॉइंटमेंट कब है?", "hi", "2026-12-05")
        self.assertEqual(hi_reply["language"], "hi")
        self.assertFalse(hi_reply["guardrail_triggered"])

        blocked = answer_multilingual_query("Please prescribe metformin dosage", "en")
        self.assertTrue(blocked["guardrail_triggered"])


if __name__ == "__main__":
    unittest.main()
