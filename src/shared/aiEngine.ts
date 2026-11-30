import type {
  AssistantResponse,
  ClinicalThresholds,
  HealthMeasurement,
  LanguageCode,
  PriorityInput,
  PriorityLevel,
  PriorityResult,
  TrendAnalysisResult,
  TrendFlag,
} from './types';

export const DEFAULT_CLINICAL_THRESHOLDS: ClinicalThresholds = {
  bpElevatedSystolic: 140,
  bpElevatedDiastolic: 90,
  bpUrgentSystolic: 160,
  bpUrgentDiastolic: 100,
  glucoseFastingHigh: 126,
  glucosePostMealHigh: 180,
  glucoseLow: 70,
  missingDataDays: 14,
  lastReviewedBy: 'Facility Protocol (Configurable by Clinician)',
  updatedAt: '2026-11-30T00:00:00.000Z',
};

export const EXPERIMENTAL_PRIORITIZATION_NOTICE =
  'Experimental Care-Continuity Model (Synthetic Data Prototype): Ranks outreach order using engagement and access-barrier signals. Does NOT diagnose disease or replace clinician judgment.';

export const CLINICAL_THRESHOLD_REVIEW_NOTICE =
  'Configurable protocol flags for care-team review only. Does not constitute a medical diagnosis or treatment directive.';

/**
 * Calibrated logistic-scoring weights matching the Scikit-learn LogisticRegression
 * pipeline in backend/app/ai/prioritization.py.
 * Weights prioritize care-continuity drop-off risk:
 * - Days since last measurement (+)
 * - Missed appointments (+)
 * - Previous follow-up outcome score (0=completed, 1=partial, 2=missed) (+)
 * - Self-reported barriers count (+)
 * - Measurement frequency in 30 days (-)
 */
const WEIGHTS = {
  intercept: -2.05,
  daysSinceLast: 0.085,
  missedAppointments: 0.62,
  measurementFrequency30d: -0.22,
  previousOutcomeScore: 0.58,
  barriersCount: 0.36,
};

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

export function computeFollowUpPriority(input: PriorityInput): PriorityResult {
  const days = Math.max(0, Math.min(90, input.daysSinceLastMeasurement));
  const missed = Math.max(0, Math.min(10, input.missedAppointmentsCount));
  const freq = Math.max(0, Math.min(30, input.measurementFrequency30d));
  const outcome = Math.max(0, Math.min(2, input.previousFollowUpOutcomeScore));
  const barriersCount = input.selfReportedBarriers.length;

  const contribDays = days * WEIGHTS.daysSinceLast;
  const contribMissed = missed * WEIGHTS.missedAppointments;
  const contribFreq = freq * WEIGHTS.measurementFrequency30d;
  const contribOutcome = outcome * WEIGHTS.previousOutcomeScore;
  const contribBarriers = barriersCount * WEIGHTS.barriersCount;

  const linearScore =
    WEIGHTS.intercept +
    contribDays +
    contribMissed +
    contribFreq +
    contribOutcome +
    contribBarriers;

  const probability = Number(sigmoid(linearScore).toFixed(3));

  let priorityLevel: PriorityLevel = 'low';
  if (probability >= 0.66) {
    priorityLevel = 'high';
  } else if (probability >= 0.38) {
    priorityLevel = 'medium';
  }

  const featureBreakdown = [
    {
      feature: 'Days since last measurement',
      value: days,
      contribution: Number(contribDays.toFixed(3)),
    },
    {
      feature: 'Missed appointments',
      value: missed,
      contribution: Number(contribMissed.toFixed(3)),
    },
    {
      feature: 'Previous follow-up outcome',
      value: outcome === 2 ? 'Missed/Unreachable' : outcome === 1 ? 'Partial' : 'Completed',
      contribution: Number(contribOutcome.toFixed(3)),
    },
    {
      feature: 'Self-reported care barriers',
      value: barriersCount > 0 ? input.selfReportedBarriers.join(', ') : 'None reported',
      contribution: Number(contribBarriers.toFixed(3)),
    },
    {
      feature: '30-day measurement frequency',
      value: `${freq} readings`,
      contribution: Number(contribFreq.toFixed(3)),
    },
  ];

  const explanations: string[] = [];
  if (days >= 14) {
    explanations.push(`${days} days since last BP or glucose measurement (care gap detected)`);
  } else if (days >= 7) {
    explanations.push(`${days} days since last recorded measurement`);
  } else {
    explanations.push(`Recent measurement recorded ${days} day(s) ago`);
  }

  if (missed >= 2) {
    explanations.push(`${missed} missed follow-up appointments requiring outreach`);
  } else if (missed === 1) {
    explanations.push('1 missed appointment on record');
  }

  if (outcome === 2) {
    explanations.push('Previous follow-up outreach was missed or unreachable');
  } else if (outcome === 1) {
    explanations.push('Previous follow-up had partial completion');
  }

  if (barriersCount > 0) {
    explanations.push(
      `Reported access barriers (${barriersCount}): ${input.selfReportedBarriers.join(', ')}`
    );
  }

  if (freq >= 4) {
    explanations.push(`Consistent self-monitoring (${freq} readings in 30 days) reduces drop-off risk`);
  } else if (freq <= 1) {
    explanations.push(`Low monitoring frequency (${freq} reading in 30 days)`);
  }

  return {
    priorityLevel,
    priorityScore: probability,
    explanations,
    modelType: 'Logistic Regression Care-Continuity Scorer (Synthetic Cohort Calibrated)',
    experimentalNotice: EXPERIMENTAL_PRIORITIZATION_NOTICE,
    featureBreakdown,
  };
}

function linearSlope(values: number[]): number | null {
  if (values.length < 3) return null;
  const n = values.length;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return 0;
  return Number(((n * sumXY - sumX * sumY) / denom).toFixed(2));
}

export function analyzeHealthTrends(
  measurements: HealthMeasurement[],
  thresholds: ClinicalThresholds = DEFAULT_CLINICAL_THRESHOLDS,
  referenceNow: Date = new Date()
): TrendAnalysisResult {
  const sorted = [...measurements].sort(
    (a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime()
  );
  const bpReadings = sorted.filter(
    (m) => m.measurementType === 'bp' && m.systolic !== null && m.diastolic !== null
  );
  const glucoseReadings = sorted.filter(
    (m) => m.measurementType === 'glucose' && m.glucoseMgDl !== null
  );

  const lastReading = sorted.length > 0 ? sorted[sorted.length - 1] : null;
  const daysSinceLastMeasurement = lastReading
    ? Math.max(
        0,
        Math.floor(
          (referenceNow.getTime() - new Date(lastReading.measuredAt).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : null;

  const missingDataDetected =
    daysSinceLastMeasurement === null || daysSinceLastMeasurement > thresholds.missingDataDays;

  const latestBpRow = bpReadings.length > 0 ? bpReadings[bpReadings.length - 1] : null;
  const latestGlucoseRow =
    glucoseReadings.length > 0 ? glucoseReadings[glucoseReadings.length - 1] : null;

  const latestBp = latestBpRow
    ? {
        systolic: latestBpRow.systolic!,
        diastolic: latestBpRow.diastolic!,
        pulse: latestBpRow.pulse,
        measuredAt: latestBpRow.measuredAt,
      }
    : null;

  const latestGlucose = latestGlucoseRow
    ? {
        value: latestGlucoseRow.glucoseMgDl!,
        context: latestGlucoseRow.glucoseContext,
        measuredAt: latestGlucoseRow.measuredAt,
      }
    : null;

  const averageBp =
    bpReadings.length > 0
      ? {
          systolic: Math.round(
            bpReadings.reduce((acc, r) => acc + (r.systolic ?? 0), 0) / bpReadings.length
          ),
          diastolic: Math.round(
            bpReadings.reduce((acc, r) => acc + (r.diastolic ?? 0), 0) / bpReadings.length
          ),
        }
      : null;

  const averageGlucose =
    glucoseReadings.length > 0
      ? Math.round(
          glucoseReadings.reduce((acc, r) => acc + (r.glucoseMgDl ?? 0), 0) /
            glucoseReadings.length
        )
      : null;

  const bpSystolicSlopePerReading = linearSlope(bpReadings.map((r) => r.systolic!));
  const glucoseSlopePerReading = linearSlope(glucoseReadings.map((r) => r.glucoseMgDl!));

  const flags: TrendFlag[] = [];

  if (daysSinceLastMeasurement === null) {
    flags.push({
      code: 'NO_MEASUREMENTS',
      severity: 'attention',
      title: 'No Recorded Measurements',
      description: 'Patient has no blood pressure or glucose readings logged yet.',
    });
  } else if (daysSinceLastMeasurement > thresholds.missingDataDays) {
    flags.push({
      code: 'MISSING_DATA_GAP',
      severity: 'attention',
      title: 'Measurement Gap Exceeds Threshold',
      description: `Last measurement was ${daysSinceLastMeasurement} days ago (configured threshold: ${thresholds.missingDataDays} days).`,
    });
  }

  // Check multi-day internal gaps between consecutive readings
  for (let i = 1; i < sorted.length; i++) {
    const gapDays =
      (new Date(sorted[i].measuredAt).getTime() - new Date(sorted[i - 1].measuredAt).getTime()) /
      (1000 * 60 * 60 * 24);
    if (gapDays > thresholds.missingDataDays) {
      flags.push({
        code: 'HISTORICAL_MONITORING_GAP',
        severity: 'info',
        title: 'Historical Monitoring Gap Detected',
        description: `Detected a ${Math.round(gapDays)}-day gap between recorded checks.`,
      });
      break;
    }
  }

  if (latestBp) {
    if (
      latestBp.systolic >= thresholds.bpUrgentSystolic ||
      latestBp.diastolic >= thresholds.bpUrgentDiastolic
    ) {
      flags.push({
        code: 'BP_URGENT_THRESHOLD',
        severity: 'urgent_review',
        title: 'BP Above Urgent Clinician Review Threshold',
        description: `Latest BP ${latestBp.systolic}/${latestBp.diastolic} mmHg exceeds configured review threshold (${thresholds.bpUrgentSystolic}/${thresholds.bpUrgentDiastolic} mmHg).`,
      });
    } else if (
      latestBp.systolic >= thresholds.bpElevatedSystolic ||
      latestBp.diastolic >= thresholds.bpElevatedDiastolic
    ) {
      flags.push({
        code: 'BP_ELEVATED_THRESHOLD',
        severity: 'attention',
        title: 'BP Above Follow-Up Threshold',
        description: `Latest BP ${latestBp.systolic}/${latestBp.diastolic} mmHg exceeds configured threshold (${thresholds.bpElevatedSystolic}/${thresholds.bpElevatedDiastolic} mmHg).`,
      });
    }
  }

  if (latestGlucose) {
    if (latestGlucose.value < thresholds.glucoseLow) {
      flags.push({
        code: 'GLUCOSE_LOW_THRESHOLD',
        severity: 'urgent_review',
        title: 'Low Blood Glucose Flag',
        description: `Latest glucose ${latestGlucose.value} mg/dL is below configured low threshold (${thresholds.glucoseLow} mg/dL).`,
      });
    } else if (
      latestGlucose.context === 'fasting' &&
      latestGlucose.value >= thresholds.glucoseFastingHigh
    ) {
      flags.push({
        code: 'GLUCOSE_FASTING_ELEVATED',
        severity: 'attention',
        title: 'Fasting Glucose Above Threshold',
        description: `Latest fasting glucose ${latestGlucose.value} mg/dL exceeds configured threshold (${thresholds.glucoseFastingHigh} mg/dL).`,
      });
    } else if (
      latestGlucose.context !== 'fasting' &&
      latestGlucose.value >= thresholds.glucosePostMealHigh
    ) {
      flags.push({
        code: 'GLUCOSE_POSTMEAL_ELEVATED',
        severity: 'attention',
        title: 'Post-Meal/Random Glucose Above Threshold',
        description: `Latest glucose ${latestGlucose.value} mg/dL exceeds configured threshold (${thresholds.glucosePostMealHigh} mg/dL).`,
      });
    }
  }

  if (bpSystolicSlopePerReading !== null && bpSystolicSlopePerReading >= 4) {
    flags.push({
      code: 'BP_UPWARD_DRIFT',
      severity: 'attention',
      title: 'Upward Systolic BP Trend',
      description: `Systolic readings show an average upward drift of +${bpSystolicSlopePerReading} mmHg per check across ${bpReadings.length} readings.`,
    });
  }

  if (bpReadings.length >= 2 && averageBp && latestBp) {
    const spike = latestBp.systolic - averageBp.systolic;
    if (spike >= 18) {
      flags.push({
        code: 'BP_SUDDEN_SPIKE',
        severity: 'urgent_review',
        title: 'Unusual Systolic Elevation vs Baseline',
        description: `Latest systolic reading (${latestBp.systolic} mmHg) is +${spike} mmHg above patient's historical average (${averageBp.systolic} mmHg).`,
      });
    }
  }

  if (glucoseReadings.length >= 2 && averageGlucose && latestGlucose) {
    const spike = latestGlucose.value - averageGlucose;
    if (spike >= 45) {
      flags.push({
        code: 'GLUCOSE_SUDDEN_SPIKE',
        severity: 'attention',
        title: 'Unusual Glucose Elevation vs Baseline',
        description: `Latest glucose (${latestGlucose.value} mg/dL) is +${spike} mg/dL above patient's historical average (${averageGlucose} mg/dL).`,
      });
    }
  }

  const summaryParts: string[] = [];
  summaryParts.push(
    `${sorted.length} total recorded checks (${bpReadings.length} BP, ${glucoseReadings.length} glucose).`
  );
  if (latestBp) {
    summaryParts.push(
      `Latest BP: ${latestBp.systolic}/${latestBp.diastolic} mmHg (avg ${averageBp?.systolic}/${averageBp?.diastolic} mmHg).`
    );
  }
  if (latestGlucose) {
    summaryParts.push(
      `Latest glucose: ${latestGlucose.value} mg/dL${latestGlucose.context ? ` (${latestGlucose.context.replace('_', ' ')})` : ''} (avg ${averageGlucose} mg/dL).`
    );
  }
  if (flags.length > 0) {
    summaryParts.push(`Care-team flags (${flags.length}): ${flags.map((f) => f.title).join('; ')}.`);
  } else {
    summaryParts.push('No threshold or trend flags triggered under current facility settings.');
  }

  return {
    totalReadings: sorted.length,
    bpReadingsCount: bpReadings.length,
    glucoseReadingsCount: glucoseReadings.length,
    daysSinceLastMeasurement,
    missingDataDetected,
    latestBp,
    latestGlucose,
    averageBp,
    averageGlucose,
    bpSystolicSlopePerReading,
    glucoseSlopePerReading,
    flags,
    clinicianSummary: summaryParts.join(' '),
    thresholdReviewNotice: CLINICAL_THRESHOLD_REVIEW_NOTICE,
  };
}

const RESTRICTED_MEDICAL_KEYWORDS = [
  'prescribe',
  'prescription',
  'dosage',
  'dose',
  'mg tablet',
  'increase medicine',
  'stop medicine',
  'diagnose',
  'diagnosis',
  'am i sick',
  'which tablet',
  'metformin',
  'amlodipine',
  'insulin dose',
  'दवा बदल',
  'खुराक',
  'ప్రెస్క్రిప్షన్',
  'మందుల మోతాదు',
];

interface AssistantContext {
  patientName?: string;
  nextAppointmentDate?: string | null;
}

export function answerMultilingualAssistant(
  query: string,
  language: LanguageCode,
  context: AssistantContext = {}
): AssistantResponse {
  const normalized = query.toLowerCase().trim();
  const safetyNotices: Record<LanguageCode, string> = {
    en: 'Educational guidance only. SwasthyaLoop does not diagnose conditions, prescribe medicines, or replace your doctor.',
    hi: 'केवल शैक्षिक जानकारी के लिए। SwasthyaLoop किसी बीमारी का निदान नहीं करता, दवा नहीं लिखता, और डॉक्टर का स्थान नहीं लेता।',
    te: 'విద్యాపరమైన సమాచారం మాత్రమే. SwasthyaLoop వ్యాధిని నిర్ధారించదు, మందులు సూచించదు మరియు వైద్యుడికి ప్రత్యామ్నాయం కాదు.',
  };

  const followUps: Record<LanguageCode, string[]> = {
    en: [
      'How do I measure blood pressure accurately?',
      'Why do regular follow-up visits matter?',
      'When is my next scheduled follow-up?',
    ],
    hi: [
      'ब्लड प्रेशर सही तरीके से कैसे मापें?',
      'नियमित फॉलो-अप विजिट क्यों ज़रूरी हैं?',
      'मेरी अगली अपॉइंटमेंट कब है?',
    ],
    te: [
      'రక్తపోటు (BP) సరిగ్గా ఎలా కొలవాలి?',
      'క్రమం తప్పకుండా ఫాలో-అప్ ఎందుకు అవసరం?',
      'నా తదుపరి అపాయింట్‌మెంట్ ఎప్పుడు ఉంది?',
    ],
  };

  const isRestricted = RESTRICTED_MEDICAL_KEYWORDS.some((kw) => normalized.includes(kw));
  if (isRestricted) {
    const guardrailText: Record<LanguageCode, string> = {
      en: 'I cannot recommend, change, or prescribe medications, nor provide a medical diagnosis. Please share your latest blood pressure or glucose log with a qualified clinician at your Primary Health Centre (PHC) or ask your ASHA worker to schedule a doctor review.',
      hi: 'मैं दवाइयाँ लिख नहीं सकता, खुराक बदल नहीं सकता और न ही किसी बीमारी का निदान कर सकता हूँ। कृपया अपनी ताज़ा बीपी या शुगर रीडिंग अपने प्राथमिक स्वास्थ्य केंद्र (PHC) के योग्य डॉक्टर के साथ साझा करें या आशा कार्यकर्ता से डॉक्टर समीक्षा के लिए संपर्क करें।',
      te: 'నేను మందులు సూచించడం, మోతాదు మార్చడం లేదా వ్యాధి నిర్ధారణ చేయడం చేయలేను. దయచేసి మీ తాజా బీపీ లేదా షుగర్ వివరాలను మీ ప్రాథమిక ఆరోగ్య కేంద్రం (PHC)లోని అర్హత గల వైద్యుడితో పంచుకోండి లేదా డాక్టర్ సమీక్ష కోసం మీ ఆశా కార్యకర్తను సంప్రదించండి.',
    };
    return {
      language,
      topic: 'clinical_safety_guardrail',
      answer: guardrailText[language],
      safetyNotice: safetyNotices[language],
      guardrailTriggered: true,
      suggestedFollowUpQuestions: followUps[language],
    };
  }

  // Appointment reminder topic
  if (
    normalized.includes('appointment') ||
    normalized.includes('reminder') ||
    normalized.includes('next') ||
    normalized.includes('अपॉइंटमेंट') ||
    normalized.includes('अगली') ||
    normalized.includes('అపాయింట్') ||
    normalized.includes('తదుపరి')
  ) {
    const dateText = context.nextAppointmentDate
      ? new Date(context.nextAppointmentDate).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : null;

    const answers: Record<LanguageCode, string> = {
      en: dateText
        ? `Your next scheduled care check is on ${dateText}. Please bring your recent BP/glucose log and current medication strip to the clinic, or confirm if you need an ASHA home visit.`
        : 'You currently do not have an upcoming appointment date listed. Use the Follow-Up Reminders page or contact your ASHA worker to schedule your next check-in.',
      hi: dateText
        ? `आपकी अगली निर्धारित स्वास्थ्य जाँच ${dateText} को है। कृपया अपने हाल के बीपी/शुगर रिकॉर्ड और वर्तमान दवा का पत्ता साथ लाएँ, या यदि घर पर आशा विजिट चाहिए तो सूचित करें।`
        : 'अभी आपकी कोई आगामी अपॉइंटमेंट तारीख दर्ज नहीं है। कृपया फॉलो-अप रिमाइंडर पेज देखें या अगली जाँच तय करने के लिए अपनी आशा कार्यकर्ता से संपर्क करें।',
      te: dateText
        ? `మీ తదుపరి ఆరోగ్య పరీక్ష ${dateText} తేదీన నిర్ణయించబడింది. దయచేసి మీ తాజా బీపీ/షుగర్ వివరాలను మరియు ప్రస్తుత మందుల స్ట్రిప్‌ను తీసుకురండి, లేదా ఆశా ఇంటి సందర్శన అవసరమైతే తెలియజేయండి.`
        : 'ప్రస్తుతం రాబోయే అపాయింట్‌మెంట్ తేదీ నమోదు కాలేదు. దయచేసి ఫాలో-అప్ రిమైండర్‌ల పేజీని చూడండి లేదా మీ ఆశా కార్యకర్తను సంప్రదించండి.',
    };
    return {
      language,
      topic: 'appointment_reminder',
      answer: answers[language],
      safetyNotice: safetyNotices[language],
      guardrailTriggered: false,
      suggestedFollowUpQuestions: followUps[language],
    };
  }

  // How to record BP/Glucose measurements
  if (
    normalized.includes('measure') ||
    normalized.includes('record') ||
    normalized.includes('how') ||
    normalized.includes('माप') ||
    normalized.includes('रिकॉर्ड') ||
    normalized.includes('కొలవ') ||
    normalized.includes('నమోదు')
  ) {
    const answers: Record<LanguageCode, string> = {
      en: 'To record an accurate blood pressure reading: sit quietly for 5 minutes with feet flat on the floor, rest your arm at heart level, and avoid tea, coffee, or smoking for 30 minutes beforehand. For blood glucose, note whether the test was Fasting (after 8 hours without food) or Post-Meal (2 hours after eating) before entering the value.',
      hi: 'सही ब्लड प्रेशर मापने के लिए: जाँच से पहले 5 मिनट शांत बैठें, पैर ज़मीन पर सीधे रखें, हाथ को दिल के स्तर पर सहारा दें, और जाँच से 30 मिनट पहले चाय, कॉफी या धूम्रपान न करें। ब्लड शुगर दर्ज करते समय यह ज़रूर चुनें कि रीडिंग खाली पेट (फास्टिंग) है या भोजन के 2 घंटे बाद की।',
      te: 'రక్తపోటు (BP) సరిగ్గా కొలవడానికి: పరీక్షకు ముందు 5 నిమిషాలు ప్రశాంతంగా కూర్చోండి, పాదాలు నేలపై ఉంచండి, చేతిని గుండె స్థాయిలో ఉంచి 30 నిమిషాల ముందు టీ, కాఫీ తీసుకోకండి. షుగర్ వివరాలు నమోదు చేసేటప్పుడు అది పరగడుపున (ఫాస్టింగ్) లేదా భోజనం తర్వాత 2 గంటలకు కొలిచినదో తప్పకుండా ఎంచుకోండి.',
    };
    return {
      language,
      topic: 'measurement_instructions',
      answer: answers[language],
      safetyNotice: safetyNotices[language],
      guardrailTriggered: false,
      suggestedFollowUpQuestions: followUps[language],
    };
  }

  // Why regular follow-ups matter
  if (
    normalized.includes('follow') ||
    normalized.includes('matter') ||
    normalized.includes('why') ||
    normalized.includes('फॉलो-अप') ||
    normalized.includes('ज़रूरी') ||
    normalized.includes('ఫాలో-అప్') ||
    normalized.includes('ఎందుకు')
  ) {
    const answers: Record<LanguageCode, string> = {
      en: 'Hypertension and diabetes often show no daily symptoms even when levels drift upward. Regular follow-up checks help your ASHA worker and doctor spot patterns early, verify medication continuity, and address travel or supply barriers before complications develop.',
      hi: 'उच्च रक्तचाप (बीपी) और मधुमेह (शुगर) में स्तर बढ़ने पर भी अक्सर रोज़मर्रा के लक्षण नहीं दिखते। नियमित फॉलो-अप से आशा कार्यकर्ता और डॉक्टर बदलावों को समय पर पहचान सकते हैं, दवा की निरंतरता सुनिश्चित कर सकते हैं और किसी भी कठिनाई को दूर कर सकते हैं।',
      te: 'అధిక రక్తపోటు (BP) మరియు మధుమేహం (షుగర్) స్థాయిలు పెరిగినప్పటికీ చాలాసార్లు రోజువారీ లక్షణాలు కనిపించవు. క్రమమైన ఫాలో-అప్ పరీక్షల వల్ల మీ ఆశా కార్యకర్త మరియు డాక్టర్ మార్పులను ముందే గుర్తించి, మందుల కొనసాగింపును నిర్ధారించి సమస్యలు రాకుండా సహాయపడతారు.',
    };
    return {
      language,
      topic: 'followup_continuity',
      answer: answers[language],
      safetyNotice: safetyNotices[language],
      guardrailTriggered: false,
      suggestedFollowUpQuestions: followUps[language],
    };
  }

  // Default preventive care summary
  const defaultAnswers: Record<LanguageCode, string> = {
    en: 'SwasthyaLoop helps you track blood pressure and blood glucose readings between clinic visits, stay on schedule with ASHA follow-ups, and share clear trend summaries with your care team. Ask me how to record a measurement, why follow-ups matter, or check your next appointment.',
    hi: 'SwasthyaLoop क्लिनिक विजिट के बीच आपके ब्लड प्रेशर और शुगर की रीडिंग ट्रैक करने, आशा फॉलो-अप समय पर पूरा करने और डॉक्टर के साथ स्पष्ट सारांश साझा करने में मदद करता है। आप मुझसे माप लेने का तरीका, फॉलो-अप का महत्व या अगली अपॉइंटमेंट के बारे में पूछ सकते हैं।',
    te: 'SwasthyaLoop క్లినిక్ సందర్శనల మధ్య మీ రక్తపోటు మరియు షుగర్ వివరాలను నమోదు చేయడానికి, ఆశా ఫాలో-అప్‌లను సమయానికి పూర్తి చేయడానికి మరియు వైద్య బృందంతో స్పష్టమైన సమాచారం పంచుకోవడానికి సహాయపడుతుంది. కొలతలు ఎలా తీసుకోవాలో, ఫాలో-అప్ ప్రాముఖ్యత లేదా తదుపరి అపాయింట్‌మెంట్ గురించి అడగండి.',
  };

  return {
    language,
    topic: 'preventive_overview',
    answer: defaultAnswers[language],
    safetyNotice: safetyNotices[language],
    guardrailTriggered: false,
    suggestedFollowUpQuestions: followUps[language],
  };
}
