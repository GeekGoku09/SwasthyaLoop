import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeHealthTrends,
  answerMultilingualAssistant,
  computeFollowUpPriority,
  DEFAULT_CLINICAL_THRESHOLDS,
} from './aiEngine';
import type { HealthMeasurement } from './types';

test('computeFollowUpPriority assigns HIGH priority for missed visits, long gaps, and barriers', () => {
  const result = computeFollowUpPriority({
    daysSinceLastMeasurement: 22,
    missedAppointmentsCount: 3,
    measurementFrequency30d: 1,
    previousFollowUpOutcomeScore: 2,
    selfReportedBarriers: ['transport_cost', 'work_hours'],
  });

  assert.equal(result.priorityLevel, 'high');
  assert.ok(result.priorityScore >= 0.66);
  assert.ok(result.explanations.length >= 3);
  assert.match(result.experimentalNotice, /Experimental/i);
});

test('computeFollowUpPriority assigns LOW priority for engaged patient with recent readings', () => {
  const result = computeFollowUpPriority({
    daysSinceLastMeasurement: 2,
    missedAppointmentsCount: 0,
    measurementFrequency30d: 8,
    previousFollowUpOutcomeScore: 0,
    selfReportedBarriers: [],
  });

  assert.equal(result.priorityLevel, 'low');
  assert.ok(result.priorityScore < 0.38);
});

test('analyzeHealthTrends detects missing data, elevated configurable thresholds, and upward drift', () => {
  const now = new Date('2026-11-30T10:00:00.000Z');
  const measurements: HealthMeasurement[] = [
    {
      id: 1,
      patientId: 1,
      recordedByUserId: 1,
      measurementType: 'bp',
      systolic: 132,
      diastolic: 84,
      pulse: 74,
      glucoseMgDl: null,
      glucoseContext: null,
      adherenceReported: 'taken',
      notes: '',
      measuredAt: '2026-11-01T09:00:00.000Z',
    },
    {
      id: 2,
      patientId: 1,
      recordedByUserId: 1,
      measurementType: 'bp',
      systolic: 146,
      diastolic: 92,
      pulse: 78,
      glucoseMgDl: null,
      glucoseContext: null,
      adherenceReported: 'partial',
      notes: '',
      measuredAt: '2026-11-05T09:00:00.000Z',
    },
    {
      id: 3,
      patientId: 1,
      recordedByUserId: 1,
      measurementType: 'bp',
      systolic: 164,
      diastolic: 102,
      pulse: 82,
      glucoseMgDl: null,
      glucoseContext: null,
      adherenceReported: 'missed',
      notes: '',
      measuredAt: '2026-11-10T09:00:00.000Z',
    },
  ];

  const analysis = analyzeHealthTrends(measurements, DEFAULT_CLINICAL_THRESHOLDS, now);
  assert.equal(analysis.missingDataDetected, true);
  assert.equal(analysis.daysSinceLastMeasurement, 20);
  assert.ok(analysis.flags.some((f) => f.code === 'MISSING_DATA_GAP'));
  assert.ok(analysis.flags.some((f) => f.code === 'BP_URGENT_THRESHOLD'));
  assert.ok(analysis.flags.some((f) => f.code === 'BP_UPWARD_DRIFT'));
});

test('analyzeHealthTrends respects clinician-configured custom thresholds', () => {
  const now = new Date('2026-11-30T10:00:00.000Z');
  const measurements: HealthMeasurement[] = [
    {
      id: 1,
      patientId: 2,
      recordedByUserId: 1,
      measurementType: 'bp',
      systolic: 142,
      diastolic: 88,
      pulse: 72,
      glucoseMgDl: null,
      glucoseContext: null,
      adherenceReported: 'taken',
      notes: '',
      measuredAt: '2026-11-29T09:00:00.000Z',
    },
  ];

  const relaxedThresholds = {
    ...DEFAULT_CLINICAL_THRESHOLDS,
    bpElevatedSystolic: 150,
    bpElevatedDiastolic: 95,
  };

  const defaultResult = analyzeHealthTrends(measurements, DEFAULT_CLINICAL_THRESHOLDS, now);
  const relaxedResult = analyzeHealthTrends(measurements, relaxedThresholds, now);

  assert.ok(defaultResult.flags.some((f) => f.code === 'BP_ELEVATED_THRESHOLD'));
  assert.equal(relaxedResult.flags.some((f) => f.code === 'BP_ELEVATED_THRESHOLD'), false);
});

test('answerMultilingualAssistant supports en/hi/te and enforces non-prescription guardrail', () => {
  const hiResponse = answerMultilingualAssistant('ब्लड प्रेशर कैसे मापें?', 'hi');
  assert.equal(hiResponse.language, 'hi');
  assert.equal(hiResponse.guardrailTriggered, false);
  assert.match(hiResponse.answer, /ब्लड प्रेशर/);

  const teResponse = answerMultilingualAssistant('నా తదుపరి అపాయింట్‌మెంట్ ఎప్పుడు?', 'te', {
    nextAppointmentDate: '2026-12-05T10:00:00.000Z',
  });
  assert.equal(teResponse.language, 'te');
  assert.equal(teResponse.guardrailTriggered, false);

  const guardrail = answerMultilingualAssistant('Which tablet dosage should I prescribe for BP?', 'en');
  assert.equal(guardrail.guardrailTriggered, true);
  assert.match(guardrail.answer, /cannot recommend, change, or prescribe/i);
});
