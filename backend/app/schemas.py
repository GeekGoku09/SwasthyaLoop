from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field, model_validator


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=100)
    preferred_language: Literal["en", "hi", "te"] = "en"
    phone: str = "+91-90000-00000"
    age: int = Field(ge=18, le=120)
    gender: str = Field(min_length=1, max_length=30)
    village_ward: str = Field(min_length=2, max_length=100)
    conditions: str = "Hypertension"
    barriers_to_care: list[str] = Field(default_factory=list)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class MeasurementCreate(BaseModel):
    patient_id: int = Field(gt=0)
    measurement_type: Literal["bp", "glucose"]
    systolic: Optional[int] = Field(default=None, ge=60, le=260)
    diastolic: Optional[int] = Field(default=None, ge=40, le=160)
    pulse: Optional[int] = Field(default=None, ge=35, le=220)
    glucose_mg_dl: Optional[float] = Field(default=None, ge=30, le=650)
    glucose_context: Optional[Literal["fasting", "post_meal", "random"]] = None
    adherence_reported: Literal["taken", "partial", "missed"] = "taken"
    notes: str = Field(default="", max_length=400)

    @model_validator(mode="after")
    def check_measurement_fields(self) -> "MeasurementCreate":
        if self.measurement_type == "bp":
            if self.systolic is None or self.diastolic is None:
                raise ValueError("Systolic and diastolic values are required for BP.")
            if self.systolic <= self.diastolic:
                raise ValueError("Systolic BP must be greater than diastolic BP.")
        if self.measurement_type == "glucose" and self.glucose_mg_dl is None:
            raise ValueError("Glucose value (mg/dL) is required.")
        return self


class OutreachUpdate(BaseModel):
    status: Literal["pending", "due_today", "overdue", "completed", "escalated"]
    outreach_channel: Literal["home_visit", "phone_call", "clinic_visit"]
    outreach_outcome: str = Field(min_length=3, max_length=400)


class ClinicianReviewRequest(BaseModel):
    care_status: Literal["active", "needs_review", "referred", "stabilized"]
    appointment_type: Literal["routine_followup", "clinician_review", "referral"] = "referral"
    scheduled_date: datetime
    clinician_referral_notes: str = Field(min_length=3, max_length=600)


class AssistantAskRequest(BaseModel):
    query: str = Field(min_length=2, max_length=500)
    language: Literal["en", "hi", "te"] = "en"
    patient_id: Optional[int] = None
