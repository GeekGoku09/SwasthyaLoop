import json
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Generator, List

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from .ai.multilingual_assistant import answer_multilingual_query
from .ai.prioritization import FollowUpPrioritizer, PrioritizationInput
from .ai.trend_analysis import analyze_health_trends
from .models import (
    AppointmentRecord,
    AuditLog,
    Base,
    ConsentRecord,
    FollowUpTask,
    HealthMeasurement,
    NotificationLog,
    PatientProfile,
    User,
)
from .schemas import (
    AssistantAskRequest,
    ClinicianReviewRequest,
    LoginRequest,
    MeasurementCreate,
    OutreachUpdate,
    RegisterRequest,
)

DATABASE_URL = os.getenv(
    "DATABASE_URL", "postgresql://swasthya:swasthya_dev@localhost:5432/swasthyaloop"
)
JWT_SECRET = os.getenv("JWT_SECRET") or secrets.token_hex(32)
JWT_ALGORITHM = "HS256"

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer()
prioritizer = FollowUpPrioritizer()

app = FastAPI(
    title="SwasthyaLoop Care Continuity API",
    description="Preventive healthcare coordination API for hypertension and diabetes (Non-diagnostic prototype).",
    version="0.1.0",
)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@app.on_event("startup")
def on_startup() -> None:
    Base.metadata.create_all(bind=engine)


def create_access_token(user: User) -> str:
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=12),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = int(payload["sub"])
    except (JWTError, KeyError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        ) from exc

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


def require_roles(*roles: str):
    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return user

    return checker


def write_audit(
    db: Session,
    actor: User,
    action: str,
    resource_type: str,
    resource_id: str,
    details: str,
) -> None:
    db.add(
        AuditLog(
            actor_user_id=actor.id,
            actor_role=actor.role,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            details=details,
        )
    )


@app.get("/api/health")
def health() -> dict:
    return {
        "status": "ok",
        "service": "SwasthyaLoop FastAPI",
        "abdm_integration": "future_placeholder_inactive",
    }


@app.post("/api/auth/register", status_code=201)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> dict:
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        email=payload.email.lower(),
        password_hash=pwd_context.hash(payload.password),
        full_name=payload.full_name,
        role="patient",
        preferred_language=payload.preferred_language,
        phone=payload.phone,
    )
    db.add(user)
    db.flush()

    count = db.query(PatientProfile).count()
    profile = PatientProfile(
        user_id=user.id,
        patient_code=f"SL-{1001 + count}",
        age=payload.age,
        gender=payload.gender,
        village_ward=payload.village_ward,
        household_id=f"HH-{100 + count}",
        conditions=payload.conditions,
        barriers_to_care=json.dumps(payload.barriers_to_care),
    )
    db.add(profile)
    db.flush()

    for scope in ("care_coordination", "ai_follow_up_prioritization", "multilingual_reminders"):
        db.add(
            ConsentRecord(
                patient_id=profile.id,
                consent_scope=scope,
                granted=True,
                granted_at=datetime.utcnow(),
                updated_by_user_id=user.id,
            )
        )

    write_audit(db, user, "PATIENT_REGISTERED", "patient_profile", str(profile.id), profile.patient_code)
    db.commit()
    return {"token": create_access_token(user), "patient_id": profile.id}


@app.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> dict:
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not pwd_context.verify(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    write_audit(db, user, "USER_LOGIN", "user", str(user.id), f"Role={user.role}")
    db.commit()
    return {"token": create_access_token(user), "role": user.role, "full_name": user.full_name}


@app.post("/api/measurements", status_code=201)
def create_measurement(
    payload: MeasurementCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    profile = db.query(PatientProfile).filter(PatientProfile.id == payload.patient_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Patient not found")
    if user.role == "patient" and profile.user_id != user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    row = HealthMeasurement(
        patient_id=payload.patient_id,
        recorded_by_user_id=user.id,
        measurement_type=payload.measurement_type,
        systolic=payload.systolic,
        diastolic=payload.diastolic,
        pulse=payload.pulse,
        glucose_mg_dl=payload.glucose_mg_dl,
        glucose_context=payload.glucose_context,
        adherence_reported=payload.adherence_reported,
        notes=payload.notes,
    )
    db.add(row)
    write_audit(
        db,
        user,
        "RECORD_MEASUREMENT",
        "health_measurement",
        str(payload.patient_id),
        f"type={payload.measurement_type}",
    )
    db.commit()

    rows = (
        db.query(HealthMeasurement)
        .filter(HealthMeasurement.patient_id == payload.patient_id)
        .all()
    )
    trend = analyze_health_trends(
        [
            {
                "measurement_type": m.measurement_type,
                "systolic": m.systolic,
                "diastolic": m.diastolic,
                "glucose_mg_dl": m.glucose_mg_dl,
                "measured_at": m.measured_at.isoformat(),
            }
            for m in rows
        ]
    )
    return {"measurement_id": row.id, "trend_analysis": trend}


@app.post("/api/ai/prioritize/{patient_id}")
def prioritize_patient(
    patient_id: int,
    user: User = Depends(require_roles("chw", "clinician")),
    db: Session = Depends(get_db),
) -> dict:
    profile = db.query(PatientProfile).filter(PatientProfile.id == patient_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Patient not found")

    consent = (
        db.query(ConsentRecord)
        .filter(
            ConsentRecord.patient_id == patient_id,
            ConsentRecord.consent_scope == "ai_follow_up_prioritization",
        )
        .first()
    )
    if consent and not consent.granted:
        raise HTTPException(status_code=403, detail="Patient revoked AI prioritization consent")

    measurements: List[HealthMeasurement] = (
        db.query(HealthMeasurement).filter(HealthMeasurement.patient_id == patient_id).all()
    )
    now = datetime.utcnow()
    days_since = (
        min((now - m.measured_at).days for m in measurements) if measurements else 30
    )
    freq_30 = sum(1 for m in measurements if (now - m.measured_at).days <= 30)
    missed = (
        db.query(AppointmentRecord)
        .filter(AppointmentRecord.patient_id == patient_id, AppointmentRecord.status == "missed")
        .count()
    )
    barriers = json.loads(profile.barriers_to_care or "[]")

    result = prioritizer.predict(
        PrioritizationInput(
            days_since_last_measurement=days_since,
            missed_appointments_count=missed,
            measurement_frequency_30d=freq_30,
            previous_followup_outcome_score=1,
            self_reported_barriers=barriers,
        )
    )

    task = (
        db.query(FollowUpTask)
        .filter(FollowUpTask.patient_id == patient_id)
        .order_by(FollowUpTask.id.desc())
        .first()
    )
    if task:
        task.priority_level = result["priority_level"]
        task.priority_score = result["priority_score"]
        task.priority_reasons = json.dumps(result["explanations"])

    write_audit(
        db,
        user,
        "RUN_AI_PRIORITIZATION",
        "follow_up_task",
        str(patient_id),
        f"priority={result['priority_level']}",
    )
    db.commit()
    return result


@app.patch("/api/followups/{task_id}/outreach")
def record_outreach(
    task_id: int,
    payload: OutreachUpdate,
    user: User = Depends(require_roles("chw", "clinician")),
    db: Session = Depends(get_db),
) -> dict:
    task = db.query(FollowUpTask).filter(FollowUpTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    task.status = payload.status
    task.outreach_channel = payload.outreach_channel
    task.outreach_outcome = payload.outreach_outcome
    if payload.status == "completed":
        task.completed_at = datetime.utcnow()

    write_audit(db, user, "RECORD_OUTREACH_OUTCOME", "follow_up_task", str(task_id), payload.status)
    db.commit()
    return {"task_id": task.id, "status": task.status}


@app.post("/api/clinician/review/{patient_id}")
def clinician_review(
    patient_id: int,
    payload: ClinicianReviewRequest,
    user: User = Depends(require_roles("clinician")),
    db: Session = Depends(get_db),
) -> dict:
    profile = db.query(PatientProfile).filter(PatientProfile.id == patient_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Patient not found")
    profile.care_status = payload.care_status
    appt = AppointmentRecord(
        patient_id=patient_id,
        clinician_id=user.id,
        scheduled_date=payload.scheduled_date,
        appointment_type=payload.appointment_type,
        status="scheduled",
        clinician_referral_notes=payload.clinician_referral_notes,
    )
    db.add(appt)
    db.add(
        NotificationLog(
            patient_id=patient_id,
            recipient_user_id=profile.user_id,
            channel="in_app",
            language="en",
            message=f"Clinician review recorded: {payload.care_status}",
        )
    )
    write_audit(db, user, "CLINICIAN_CARE_REVIEW", "patient_profile", str(patient_id), payload.care_status)
    db.commit()
    return {"patient_id": patient_id, "care_status": profile.care_status}


@app.post("/api/assistant/ask")
def ask_assistant(
    payload: AssistantAskRequest,
    user: User = Depends(get_current_user),
) -> dict:
    return answer_multilingual_query(payload.query, payload.language)
