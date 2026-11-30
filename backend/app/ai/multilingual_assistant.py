"""Multilingual Preventive Health Assistant (English, Hindi, Telugu) with safety guardrails."""

from typing import Dict, Optional

RESTRICTED_TERMS = (
    "prescribe",
    "prescription",
    "dosage",
    "dose",
    "diagnose",
    "diagnosis",
    "metformin",
    "amlodipine",
    "insulin dose",
    "खुराक",
    "మందుల మోతాదు",
)

SAFETY_NOTICE: Dict[str, str] = {
    "en": "Educational guidance only. SwasthyaLoop does not diagnose conditions or prescribe medicines.",
    "hi": "केवल शैक्षिक जानकारी के लिए। SwasthyaLoop रोग का निदान नहीं करता और दवा नहीं लिखता।",
    "te": "విద్యాపరమైన సమాచారం మాత్రమే. SwasthyaLoop వ్యాధిని నిర్ధారించదు మరియు మందులు సూచించదు.",
}


def answer_multilingual_query(
    query: str,
    language: str = "en",
    next_appointment_date: Optional[str] = None,
) -> Dict[str, object]:
    lang = language if language in ("en", "hi", "te") else "en"
    q = query.lower().strip()

    if any(term in q for term in RESTRICTED_TERMS):
        blocked = {
            "en": "I cannot recommend, change, or prescribe medications, nor provide a diagnosis. Please consult a qualified clinician at your Primary Health Centre.",
            "hi": "मैं दवा नहीं लिख सकता और न ही किसी बीमारी का निदान कर सकता हूँ। कृपया अपने प्राथमिक स्वास्थ्य केंद्र के डॉक्टर से परामर्श करें।",
            "te": "నేను మందులు సూచించలేను లేదా వ్యాధి నిర్ధారణ చేయలేను. దయచేసి మీ ప్రాథమిక ఆరోగ్య కేంద్రంలోని అర్హత గల వైద్యుడిని సంప్రదించండి.",
        }
        return {
            "language": lang,
            "topic": "clinical_safety_guardrail",
            "answer": blocked[lang],
            "safety_notice": SAFETY_NOTICE[lang],
            "guardrail_triggered": True,
        }

    if any(k in q for k in ("appointment", "reminder", "next", "अपॉइंटमेंट", "అపాయింట్")):
        ans = {
            "en": f"Your next follow-up check is scheduled for {next_appointment_date or 'an upcoming clinic date'}. Please carry your BP/glucose log.",
            "hi": f"आपकी अगली जाँच {next_appointment_date or 'आगामी क्लिनिक तिथि'} को निर्धारित है। कृपया अपना बीपी/शुगर रिकॉर्ड साथ लाएँ।",
            "te": f"మీ తదుపరి పరీక్ష {next_appointment_date or 'త్వరలో రాబోయే తేదీ'}న ఉంది. దయచేసి మీ బీపీ/షుగర్ వివరాలు తీసుకురండి.",
        }
        return {
            "language": lang,
            "topic": "appointment_reminder",
            "answer": ans[lang],
            "safety_notice": SAFETY_NOTICE[lang],
            "guardrail_triggered": False,
        }

    if any(k in q for k in ("measure", "record", "how", "माप", "కొలవ")):
        ans = {
            "en": "Sit quietly for 5 minutes with feet flat and arm at heart level before recording BP. Label glucose checks as Fasting or Post-Meal.",
            "hi": "बीपी मापने से पहले 5 मिनट शांत बैठें और हाथ को दिल के स्तर पर रखें। शुगर जाँच में खाली पेट या भोजन के बाद चुनें।",
            "te": "బీపీ కొలిచే ముందు 5 నిమిషాలు ప్రశాంతంగా కూర్చొని చేతిని గుండె స్థాయిలో ఉంచండి. షుగర్ వివరాలలో ఫాస్టింగ్ లేదా భోజనం తర్వాత ఎంచుకోండి.",
        }
        return {
            "language": lang,
            "topic": "measurement_instructions",
            "answer": ans[lang],
            "safety_notice": SAFETY_NOTICE[lang],
            "guardrail_triggered": False,
        }

    default_ans = {
        "en": "Regular BP and glucose tracking helps your ASHA worker and doctor keep your care on schedule.",
        "hi": "नियमित बीपी और शुगर जाँच से आशा कार्यकर्ता और डॉक्टर आपकी देखभाल समय पर कर पाते हैं।",
        "te": "క్రమమైన బీపీ మరియు షుగర్ పరీక్షలు మీ ఆశా కార్యకర్త మరియు డాక్టర్‌కు మీ సంరక్షణను కొనసాగించడంలో సహాయపడతాయి.",
    }
    return {
        "language": lang,
        "topic": "preventive_overview",
        "answer": default_ans[lang],
        "safety_notice": SAFETY_NOTICE[lang],
        "guardrail_triggered": False,
    }
