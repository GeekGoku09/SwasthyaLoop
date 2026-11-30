"""
Health Trend Analysis Module.

Implements historical measurement analysis, missing data detection, configurable
facility threshold flags, and unusual trend identification.
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


DEFAULT_THRESHOLDS = {
    "bp_elevated_systolic": 140,
    "bp_elevated_diastolic": 90,
    "bp_urgent_systolic": 160,
    "bp_urgent_diastolic": 100,
    "glucose_fasting_high": 126,
    "glucose_post_meal_high": 180,
    "glucose_low": 70,
    "missing_data_days": 14,
}


def _linear_slope(values: List[float]) -> Optional[float]:
    if len(values) < 3:
        return None
    n = len(values)
    sx = sum(range(n))
    sy = sum(values)
    sxy = sum(i * v for i, v in enumerate(values))
    sxx = sum(i * i for i in range(n))
    denom = n * sxx - sx * sx
    if denom == 0:
        return 0.0
    return round((n * sxy - sx * sy) / denom, 2)


def analyze_health_trends(
    measurements: List[Dict[str, Any]],
    thresholds: Optional[Dict[str, int]] = None,
    reference_now: Optional[datetime] = None,
) -> Dict[str, Any]:
    cfg = {**DEFAULT_THRESHOLDS, **(thresholds or {})}
    now = reference_now or datetime.now(timezone.utc)
    sorted_rows = sorted(measurements, key=lambda r: r["measured_at"])

    bp_rows = [r for r in sorted_rows if r["measurement_type"] == "bp" and r.get("systolic") is not None]
    glucose_rows = [r for r in sorted_rows if r["measurement_type"] == "glucose" and r.get("glucose_mg_dl") is not None]

    days_since_last: Optional[int] = None
    if sorted_rows:
        last_dt = sorted_rows[-1]["measured_at"]
        if isinstance(last_dt, str):
            last_dt = datetime.fromisoformat(last_dt.replace("Z", "+00:00"))
        if last_dt.tzinfo is None:
            last_dt = last_dt.replace(tzinfo=timezone.utc)
        days_since_last = max(0, (now - last_dt).days)

    missing_data = days_since_last is None or days_since_last > cfg["missing_data_days"]
    flags: List[Dict[str, str]] = []

    if days_since_last is None:
        flags.append({
            "code": "NO_MEASUREMENTS",
            "severity": "attention",
            "title": "No Recorded Measurements",
            "description": "Patient has no recorded BP or glucose readings.",
        })
    elif days_since_last > cfg["missing_data_days"]:
        flags.append({
            "code": "MISSING_DATA_GAP",
            "severity": "attention",
            "title": "Measurement Gap Exceeds Threshold",
            "description": f"Last reading was {days_since_last} days ago (threshold: {cfg['missing_data_days']} days).",
        })

    if bp_rows:
        latest_bp = bp_rows[-1]
        sys_val = int(latest_bp["systolic"])
        dia_val = int(latest_bp["diastolic"])
        if sys_val >= cfg["bp_urgent_systolic"] or dia_val >= cfg["bp_urgent_diastolic"]:
            flags.append({
                "code": "BP_URGENT_THRESHOLD",
                "severity": "urgent_review",
                "title": "BP Above Urgent Clinician Review Threshold",
                "description": f"Latest BP {sys_val}/{dia_val} mmHg exceeds configured review threshold.",
            })
        elif sys_val >= cfg["bp_elevated_systolic"] or dia_val >= cfg["bp_elevated_diastolic"]:
            flags.append({
                "code": "BP_ELEVATED_THRESHOLD",
                "severity": "attention",
                "title": "BP Above Follow-Up Threshold",
                "description": f"Latest BP {sys_val}/{dia_val} mmHg exceeds configured threshold.",
            })

    bp_slope = _linear_slope([float(r["systolic"]) for r in bp_rows])
    if bp_slope is not None and bp_slope >= 4.0:
        flags.append({
            "code": "BP_UPWARD_DRIFT",
            "severity": "attention",
            "title": "Upward Systolic BP Trend",
            "description": f"Systolic readings show +{bp_slope} mmHg average change per check.",
        })

    return {
        "total_readings": len(sorted_rows),
        "bp_readings_count": len(bp_rows),
        "glucose_readings_count": len(glucose_rows),
        "days_since_last_measurement": days_since_last,
        "missing_data_detected": missing_data,
        "bp_systolic_slope_per_reading": bp_slope,
        "flags": flags,
        "threshold_review_notice": "Configurable protocol flags for care-team review only; not a diagnosis.",
    }
