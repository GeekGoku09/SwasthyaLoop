import type { LanguageCode } from './types';

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  te: 'తెలుగు (Telugu)',
};

export interface UIStrings {
  appName: string;
  disclaimerBanner: string;
  navDashboard: string;
  navMeasure: string;
  navTrends: string;
  navReminders: string;
  navSettings: string;
  navLogout: string;
  patientGreeting: string;
  logBpTitle: string;
  logGlucoseTitle: string;
  systolicLabel: string;
  diastolicLabel: string;
  pulseLabel: string;
  glucoseLabel: string;
  contextLabel: string;
  adherenceLabel: string;
  notesLabel: string;
  submitMeasurement: string;
  upcomingAppointments: string;
  healthAssistantTitle: string;
  assistantPlaceholder: string;
  askAssistant: string;
  educationTitle: string;
  consentTitle: string;
  savePreferences: string;
  latestBp: string;
  latestGlucose: string;
  nextFollowUp: string;
  medicationStatus: string;
}

export const UI_TRANSLATIONS: Record<LanguageCode, UIStrings> = {
  en: {
    appName: 'SwasthyaLoop',
    disclaimerBanner:
      'Care-Continuity Prototype Notice: Decision-support & coordination tool using synthetic cohort data. Does not diagnose disease, prescribe medication, or replace qualified clinicians.',
    navDashboard: 'Dashboard',
    navMeasure: 'Log Reading',
    navTrends: 'Health Trends',
    navReminders: 'Reminders',
    navSettings: 'Settings & Language',
    navLogout: 'Sign Out',
    patientGreeting: 'Personal Care Continuity',
    logBpTitle: 'Record Blood Pressure',
    logGlucoseTitle: 'Record Blood Glucose',
    systolicLabel: 'Systolic (mmHg)',
    diastolicLabel: 'Diastolic (mmHg)',
    pulseLabel: 'Pulse (bpm)',
    glucoseLabel: 'Blood Glucose (mg/dL)',
    contextLabel: 'Measurement Context',
    adherenceLabel: 'Medication Adherence Self-Report',
    notesLabel: 'Notes or Access Barriers',
    submitMeasurement: 'Save Measurement',
    upcomingAppointments: 'Follow-Up Appointments & Reminders',
    healthAssistantTitle: 'Multilingual Preventive Care Assistant',
    assistantPlaceholder: 'Ask about measuring BP/glucose, reminders, or follow-ups...',
    askAssistant: 'Ask Assistant',
    educationTitle: 'Reviewed Preventive Health Guides',
    consentTitle: 'Data & AI Consent Controls',
    savePreferences: 'Save Language & Preferences',
    latestBp: 'Latest Blood Pressure',
    latestGlucose: 'Latest Blood Glucose',
    nextFollowUp: 'Next Scheduled Visit',
    medicationStatus: 'Medication Continuity',
  },
  hi: {
    appName: 'SwasthyaLoop',
    disclaimerBanner:
      'देखभाल-निरंतरता प्रोटोटाइप सूचना: यह कृत्रिम डेटा पर आधारित सहायता उपकरण है। यह रोग का निदान नहीं करता, दवा नहीं लिखता, और डॉक्टर का स्थान नहीं लेता।',
    navDashboard: 'डैशबोर्ड',
    navMeasure: 'रीडिंग दर्ज करें',
    navTrends: 'स्वास्थ्य रुझान',
    navReminders: 'रिमाइंडर',
    navSettings: 'सेटिंग्स और भाषा',
    navLogout: 'लॉग आउट',
    patientGreeting: 'व्यक्तिगत देखभाल निरंतरता',
    logBpTitle: 'ब्लड प्रेशर दर्ज करें',
    logGlucoseTitle: 'ब्लड शुगर दर्ज करें',
    systolicLabel: 'सिस्टोलिक (mmHg)',
    diastolicLabel: 'डायस्टोलिक (mmHg)',
    pulseLabel: 'पल्स (bpm)',
    glucoseLabel: 'ब्लड ग्लूकोज़ (mg/dL)',
    contextLabel: 'जाँच का समय',
    adherenceLabel: 'दवा नियमितता स्व-रिपोर्ट',
    notesLabel: 'टिप्पणी या कठिनाई',
    submitMeasurement: 'रीडिंग सहेजें',
    upcomingAppointments: 'फॉलो-अप अपॉइंटमेंट और रिमाइंडर',
    healthAssistantTitle: 'बहुभाषी निवारक स्वास्थ्य सहायक',
    assistantPlaceholder: 'बीपी/शुगर मापने, रिमाइंडर या फॉलो-अप के बारे में पूछें...',
    askAssistant: 'सहायक से पूछें',
    educationTitle: 'समीक्षित निवारक स्वास्थ्य मार्गदर्शिका',
    consentTitle: 'डेटा और AI सहमति नियंत्रण',
    savePreferences: 'भाषा और प्राथमिकताएँ सहेजें',
    latestBp: 'ताज़ा ब्लड प्रेशर',
    latestGlucose: 'ताज़ा ब्लड शुगर',
    nextFollowUp: 'अगली निर्धारित जाँच',
    medicationStatus: 'दवा निरंतरता',
  },
  te: {
    appName: 'SwasthyaLoop',
    disclaimerBanner:
      'సంరక్షణ కొనసాగింపు నమూనా గమనిక: ఇది కృత్రిమ డేటాతో పనిచేసే సహాయక వేదిక మాత్రమే. వ్యాధి నిర్ధారణ చేయదు, మందులు సూచించదు మరియు వైద్యుడికి ప్రత్యామ్నాయం కాదు.',
    navDashboard: 'డ్యాష్‌బోర్డ్',
    navMeasure: 'కొలత నమోదు',
    navTrends: 'ఆరోగ్య ధోరణులు',
    navReminders: 'రిమైండర్లు',
    navSettings: 'సెట్టింగ్‌లు & భాష',
    navLogout: 'లాగ్ అవుట్',
    patientGreeting: 'వ్యక్తిగత సంరక్షణ కొనసాగింపు',
    logBpTitle: 'రక్తపోటు (BP) నమోదు',
    logGlucoseTitle: 'రక్తంలో చక్కెర (Glucose) నమోదు',
    systolicLabel: 'సిస్టోలిక్ (mmHg)',
    diastolicLabel: 'డయాస్టోలిక్ (mmHg)',
    pulseLabel: 'నాడి (bpm)',
    glucoseLabel: 'బ్లడ్ గ్లూకోజ్ (mg/dL)',
    contextLabel: 'పరీక్ష సమయం',
    adherenceLabel: 'మందుల వినియోగం స్వీయ నివేదిక',
    notesLabel: 'గమనికలు లేదా ఇబ్బందులు',
    submitMeasurement: 'కొలతను సేవ్ చేయండి',
    upcomingAppointments: 'ఫాలో-అప్ అపాయింట్‌మెంట్లు & రిమైండర్లు',
    healthAssistantTitle: 'బహుభాషా నివారణ ఆరోగ్య సహాయకుడు',
    assistantPlaceholder: 'బీపీ/షుగర్ కొలతలు, రిమైండర్లు లేదా ఫాలో-అప్ గురించి అడగండి...',
    askAssistant: 'సహాయకుడిని అడగండి',
    educationTitle: 'సమీక్షించిన నివారణ ఆరోగ్య మార్గదర్శకాలు',
    consentTitle: 'డేటా మరియు AI సమ్మతి నియంత్రణలు',
    savePreferences: 'భాష & ప్రాధాన్యతలు సేవ్ చేయండి',
    latestBp: 'తాజా రక్తపోటు',
    latestGlucose: 'తాజా బ్లడ్ గ్లూకోజ్',
    nextFollowUp: 'తదుపరి పరీక్ష తేదీ',
    medicationStatus: 'మందుల కొనసాగింపు',
  },
};

export interface EducationArticle {
  id: string;
  category: string;
  title: Record<LanguageCode, string>;
  summary: Record<LanguageCode, string>;
  bullets: Record<LanguageCode, string[]>;
}

export const REVIEWED_EDUCATION_ARTICLES: EducationArticle[] = [
  {
    id: 'bp-basics',
    category: 'Hypertension Care Continuity',
    title: {
      en: 'Understanding Blood Pressure Checks Between Clinic Visits',
      hi: 'क्लिनिक विजिट के बीच ब्लड प्रेशर जाँच को समझना',
      te: 'క్లినిక్ సందర్శనల మధ్య రక్తపోటు పరీక్షలను అర్థం చేసుకోవడం',
    },
    summary: {
      en: 'Consistent readings over weeks help your clinician make informed care decisions.',
      hi: 'हफ्तों तक नियमित रीडिंग डॉक्टर को सही निर्णय लेने में मदद करती है।',
      te: 'వారాల తరబడి క్రమమైన కొలతలు మీ వైద్యుడికి సరైన నిర్ణయం తీసుకోవడంలో సహాయపడతాయి.',
    },
    bullets: {
      en: [
        'Rest quietly for 5 minutes with back supported before checking BP.',
        'Log readings at roughly the same time of day when possible.',
        'Always review elevated readings with a qualified healthcare clinician.',
      ],
      hi: [
        'बीपी जाँच से पहले पीठ के सहारे 5 मिनट शांत बैठें।',
        'संभव हो तो दिन के लगभग एक ही समय पर रीडिंग दर्ज करें।',
        'बढ़ी हुई रीडिंग की समीक्षा हमेशा योग्य डॉक्टर से कराएँ।',
      ],
      te: [
        'బీపీ కొలిచే ముందు వీపుకు ఆసరాగా 5 నిమిషాలు ప్రశాంతంగా కూర్చోండి.',
        'వీలైతే ప్రతిరోజూ ఒకే సమయంలో కొలతలు నమోదు చేయండి.',
        'పెరిగిన రీడింగ్‌లను ఎల్లప్పుడూ అర్హత గల వైద్యుడితో సమీక్షించండి.',
      ],
    },
  },
  {
    id: 'glucose-basics',
    category: 'Diabetes Care Continuity',
    title: {
      en: 'Fasting vs. Post-Meal Glucose Logging',
      hi: 'खाली पेट बनाम भोजन के बाद शुगर लॉगिंग',
      te: 'పరగడుపున మరియు భోజనం తర్వాత గ్లూకోజ్ నమోదు',
    },
    summary: {
      en: 'Labeling meal timing makes each glucose measurement meaningful for your care team.',
      hi: 'भोजन का समय दर्ज करने से शुगर की हर रीडिंग डॉक्टर के लिए उपयोगी बनती है।',
      te: 'ఆహార సమయాన్ని నమోదు చేయడం వల్ల ప్రతి గ్లూకోజ్ కొలత వైద్య బృందానికి ఉపయోగపడుతుంది.',
    },
    bullets: {
      en: [
        'Fasting checks are taken after at least 8 hours with no caloric intake.',
        'Post-meal checks are typically recorded 2 hours after starting a meal.',
        'Never adjust prescribed diabetes medication without clinician guidance.',
      ],
      hi: [
        'फास्टिंग जाँच कम से कम 8 घंटे बिना कुछ खाए की जाती है।',
        'भोजन के बाद की जाँच आमतौर पर खाना शुरू करने के 2 घंटे बाद दर्ज की जाती है।',
        'डॉक्टर की सलाह के बिना शुगर की दवा की खुराक कभी न बदलें।',
      ],
      te: [
        'కనీసం 8 గంటలు ఆహారం తీసుకోకుండా పరగడుపు (ఫాస్టింగ్) పరీక్ష చేస్తారు.',
        'భోజనం తర్వాత పరీక్షను సాధారణంగా భోజనం ప్రారంభించిన 2 గంటలకు నమోదు చేస్తారు.',
        'వైద్యుడి సలహా లేకుండా మధుమేహ మందుల మోతాదును ఎప్పుడూ మార్చవద్దు.',
      ],
    },
  },
  {
    id: 'followup-continuity',
    category: 'Care Continuity & Access',
    title: {
      en: 'Working With Your ASHA / ANM Worker',
      hi: 'अपनी आशा / एएनएम कार्यकर्ता के साथ समन्वय',
      te: 'మీ ఆశా / ఏఎన్ఎం కార్యకర్తతో సమన్వయం',
    },
    summary: {
      en: 'Share travel, cost, or timing barriers early so community follow-up can support you.',
      hi: 'यात्रा, खर्च या समय की कठिनाइयों को पहले साझा करें ताकि सामुदायिक टीम मदद कर सके।',
      te: 'ప్రయాణ లేదా సమయ ఇబ్బందులను ముందే తెలియజేస్తే ఆశా బృందం మీకు సహాయం చేయగలదు.',
    },
    bullets: {
      en: [
        'Report transport or work-hour constraints when logging a reading.',
        'Confirm home-visit or phone check-in options before missing a clinic visit.',
        'Keep your consent and language preferences updated in Settings.',
      ],
      hi: [
        'रीडिंग दर्ज करते समय यात्रा या काम के समय की बाधाओं को लिखें।',
        'क्लिनिक विजिट छूटने से पहले होम विजिट या फोन जाँच का विकल्प पूछें।',
        'सेटिंग्स में अपनी भाषा और सहमति प्राथमिकताएँ अद्यतन रखें।',
      ],
      te: [
        'కొలత నమోదు చేసేటప్పుడు ప్రయాణ లేదా పని వేళల ఇబ్బందులను తెలియజేయండి.',
        'క్లినిక్ సందర్శన తప్పిపోయే ముందు ఇంటి సందర్శన లేదా ఫోన్ పరీక్ష గురించి అడగండి.',
        'సెట్టింగ్‌లలో మీ భాష మరియు సమ్మతి ఎంపికలను అప్‌డేట్‌గా ఉంచండి.',
      ],
    },
  },
];
