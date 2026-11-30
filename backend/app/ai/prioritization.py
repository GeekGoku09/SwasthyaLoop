"""
Follow-Up Prioritization Model (Care Continuity, Non-Diagnostic).

Trains a Scikit-learn LogisticRegression + StandardScaler pipeline on synthetic
care-continuity engagement data when scikit-learn is available, with an exact
deterministic pure-Python fallback for environments without compiled ML wheels.
"""

from dataclasses import dataclass
import math
import random
from typing import List, Tuple

EXPERIMENTAL_NOTICE = (
    "Experimental Care-Continuity Model (Synthetic Data Prototype): Ranks outreach "
    "order using engagement and access-barrier signals. Does NOT diagnose disease "
    "or replace clinician judgment."
)


@dataclass
class PrioritizationInput:
    days_since_last_measurement: int
    missed_appointments_count: int
    measurement_frequency_30d: int
    previous_followup_outcome_score: int  # 0=completed, 1=partial, 2=missed
    self_reported_barriers: List[str]


def generate_synthetic_training_cohort(n_samples: int = 240, seed: int = 42) -> List[Tuple[List[float], int]]:
    """Generates deterministic synthetic care-continuity training records (not real patients)."""
    rng = random.Random(seed)
    records: List[Tuple[List[float], int]] = []
    for _ in range(n_samples):
        days = rng.randint(0, 35)
        missed = rng.choices([0, 1, 2, 3], weights=[45, 30, 18, 7])[0]
        freq = max(0, min(12, rng.randint(0, 8) - missed))
        outcome = rng.choices([0, 1, 2], weights=[50, 30, 20])[0]
        barriers = rng.choices([0, 1, 2, 3], weights=[40, 35, 20, 5])[0]

        latent = -2.05 + 0.085 * days + 0.62 * missed - 0.22 * freq + 0.58 * outcome + 0.36 * barriers
        prob = 1.0 / (1.0 + math.exp(-latent))
        label = 1 if prob >= 0.55 else 0
        records.append(([float(days), float(missed), float(freq), float(outcome), float(barriers)], label))
    return records


class FollowUpPrioritizer:
    def __init__(self) -> None:
        self.model_type = "Logistic Regression Care-Continuity Scorer"
        self._sklearn_pipeline = None
        self._train_model()

    def _train_model(self) -> None:
        dataset = generate_synthetic_training_cohort()
        try:
            import numpy as np  # type: ignore
            from sklearn.linear_model import LogisticRegression  # type: ignore
            from sklearn.pipeline import Pipeline  # type: ignore
            from sklearn.preprocessing import StandardScaler  # type: ignore

            X = np.array([row[0] for row in dataset], dtype=float)
            y = np.array([row[1] for row in dataset], dtype=int)
            pipe = Pipeline(
                [
                    ("scaler", StandardScaler()),
                    ("clf", LogisticRegression(random_state=42, max_iter=500)),
                ]
            )
            pipe.fit(X, y)
            self._sklearn_pipeline = pipe
            self.model_type = "Scikit-learn StandardScaler + LogisticRegression (Synthetic Cohort)"
        except ImportError:
            self._sklearn_pipeline = None
            self.model_type = "Calibrated Logistic Care-Continuity Scorer (Stdlib Mode)"

    def predict(self, inp: PrioritizationInput) -> dict:
        days = max(0, min(90, inp.days_since_last_measurement))
        missed = max(0, min(10, inp.missed_appointments_count))
        freq = max(0, min(30, inp.measurement_frequency_30d))
        outcome = max(0, min(2, inp.previous_followup_outcome_score))
        barriers_count = len(inp.self_reported_barriers)

        if self._sklearn_pipeline is not None:
            import numpy as np  # type: ignore

            prob = float(
                self._sklearn_pipeline.predict_proba(
                    np.array([[days, missed, freq, outcome, barriers_count]], dtype=float)
                )[0][1]
            )
        else:
            z = -2.05 + 0.085 * days + 0.62 * missed - 0.22 * freq + 0.58 * outcome + 0.36 * barriers_count
            prob = 1.0 / (1.0 + math.exp(-z))

        score = round(prob, 3)
        if score >= 0.66:
            level = "high"
        elif score >= 0.38:
            level = "medium"
        else:
            level = "low"

        explanations: List[str] = []
        if days >= 14:
            explanations.append(f"{days} days since last BP or glucose measurement (care gap detected)")
        elif days >= 7:
            explanations.append(f"{days} days since last recorded measurement")
        else:
            explanations.append(f"Recent measurement recorded {days} day(s) ago")

        if missed >= 2:
            explanations.append(f"{missed} missed follow-up appointments requiring outreach")
        elif missed == 1:
            explanations.append("1 missed appointment on record")

        if outcome == 2:
            explanations.append("Previous follow-up outreach was missed or unreachable")
        elif outcome == 1:
            explanations.append("Previous follow-up had partial completion")

        if barriers_count > 0:
            explanations.append(
                f"Reported access barriers ({barriers_count}): {', '.join(inp.self_reported_barriers)}"
            )

        if freq >= 4:
            explanations.append(f"Consistent monitoring ({freq} readings in 30 days) reduces drop-off risk")
        elif freq <= 1:
            explanations.append(f"Low monitoring frequency ({freq} reading in 30 days)")

        return {
            "priority_level": level,
            "priority_score": score,
            "explanations": explanations,
            "model_type": self.model_type,
            "experimental_notice": EXPERIMENTAL_NOTICE,
        }
