from datetime import datetime
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, relationship


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(120), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(100), nullable=False)
    role = Column(String(20), nullable=False)
    preferred_language = Column(String(5), nullable=False, default="en")
    phone = Column(String(24), nullable=False, default="")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    __table_args__ = (
        CheckConstraint("role IN ('patient', 'chw', 'clinician')", name="ck_user_role"),
        CheckConstraint("preferred_language IN ('en', 'hi', 'te')", name="ck_user_lang"),
    )


class PatientProfile(Base):
    __tablename__ = "patient_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    patient_code = Column(String(24), unique=True, nullable=False, index=True)
    age = Column(Integer, nullable=False)
    gender = Column(String(30), nullable=False)
    village_ward = Column(String(100), nullable=False)
    household_id = Column(String(40), nullable=False, index=True)
    conditions = Column(String(120), nullable=False)
    barriers_to_care = Column(Text, nullable=False, default="[]")
    medication_adherence_status = Column(String(20), nullable=False, default="adherent")
    care_status = Column(String(20), nullable=False, default="active")
    abdm_abha_reference = Column(String(64), nullable=True)  # Future integration point only
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User")

    __table_args__ = (
        CheckConstraint("age >= 18 AND age <= 120", name="ck_patient_age"),
        CheckConstraint(
            "medication_adherence_status IN ('adherent', 'partial', 'missed')",
            name="ck_adherence_status",
        ),
        CheckConstraint(
            "care_status IN ('active', 'needs_review', 'referred', 'stabilized')",
            name="ck_care_status",
        ),
    )


class HealthMeasurement(Base):
    __tablename__ = "health_measurements"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    recorded_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    measurement_type = Column(String(20), nullable=False)
    systolic = Column(Integer, nullable=True)
    diastolic = Column(Integer, nullable=True)
    pulse = Column(Integer, nullable=True)
    glucose_mg_dl = Column(Float, nullable=True)
    glucose_context = Column(String(20), nullable=True)
    adherence_reported = Column(String(20), nullable=False, default="taken")
    notes = Column(Text, nullable=False, default="")
    measured_at = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)

    __table_args__ = (
        CheckConstraint("measurement_type IN ('bp', 'glucose')", name="ck_measurement_type"),
        CheckConstraint("systolic IS NULL OR (systolic >= 60 AND systolic <= 260)", name="ck_systolic_range"),
        CheckConstraint("diastolic IS NULL OR (diastolic >= 40 AND diastolic <= 160)", name="ck_diastolic_range"),
        CheckConstraint("glucose_mg_dl IS NULL OR (glucose_mg_dl >= 30 AND glucose_mg_dl <= 650)", name="ck_glucose_range"),
    )


class FollowUpTask(Base):
    __tablename__ = "follow_up_tasks"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    assigned_chw_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    priority_level = Column(String(16), nullable=False)
    priority_score = Column(Float, nullable=False)
    priority_reasons = Column(Text, nullable=False, default="[]")
    is_experimental_synthetic_model = Column(Boolean, nullable=False, default=True)
    status = Column(String(20), nullable=False, default="pending")
    due_date = Column(DateTime, nullable=False)
    outreach_outcome = Column(Text, nullable=True)
    outreach_channel = Column(String(30), nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)


class AppointmentRecord(Base):
    __tablename__ = "appointment_records"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    clinician_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    scheduled_date = Column(DateTime, nullable=False)
    appointment_type = Column(String(30), nullable=False)
    status = Column(String(20), nullable=False)
    clinician_referral_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)


class ConsentRecord(Base):
    __tablename__ = "consent_records"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    consent_scope = Column(String(60), nullable=False)
    granted = Column(Boolean, nullable=False, default=True)
    granted_at = Column(DateTime, nullable=True)
    revoked_at = Column(DateTime, nullable=True)
    updated_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    __table_args__ = (UniqueConstraint("patient_id", "consent_scope", name="uq_patient_consent_scope"),)


class HealthWorkerAssignment(Base):
    __tablename__ = "health_worker_assignments"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False)
    chw_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    household_id = Column(String(40), nullable=False)
    assigned_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    active = Column(Boolean, nullable=False, default=True)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    actor_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    actor_role = Column(String(20), nullable=False)
    action = Column(String(64), nullable=False)
    resource_type = Column(String(64), nullable=False)
    resource_id = Column(String(64), nullable=False)
    details = Column(Text, nullable=False, default="")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)


class NotificationLog(Base):
    __tablename__ = "notification_logs"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False)
    recipient_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    channel = Column(String(40), nullable=False)
    language = Column(String(5), nullable=False, default="en")
    message = Column(Text, nullable=False)
    status = Column(String(20), nullable=False, default="sent")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
