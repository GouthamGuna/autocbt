import { ExamBlueprintEntry, ExamConfig, OptionKey } from '../models/exam.models';

export const OPTION_KEYS: readonly OptionKey[] = ['A', 'B', 'C', 'D'] as const;

export const EXAM_DURATION_MINUTES = 90;
export const EXAM_DURATION_SECONDS = EXAM_DURATION_MINUTES * 60;
export const EXAM_TOTAL_QUESTIONS = 80;
export const POSITIVE_MARK = 1.0;
export const NEGATIVE_MARK = 0.33;

export const OFFICIAL_EXAM_BLUEPRINT: readonly ExamBlueprintEntry[] = [
  { chapter: 'Automobile Fundamentals', count: 5 },
  { chapter: 'IC Engines', count: 15 },
  { chapter: 'Fuel Supply & Combustion', count: 8 },
  { chapter: 'Cooling & Lubrication', count: 5 },
  { chapter: 'Transmission System', count: 10 },
  { chapter: 'Chassis & Suspension', count: 8 },
  { chapter: 'Steering & Braking', count: 10 },
  { chapter: 'Automobile Electrical', count: 8 },
  { chapter: 'Automobile Maintenance', count: 5 },
  { chapter: 'Automobile Air Conditioning', count: 3 },
  { chapter: 'Emission & Pollution', count: 3 },
] as const;

export const OFFICIAL_EXAM_CONFIG: ExamConfig = {
  mode: 'official_80',
  title: 'Diploma Automobile Engineering — Mock Test',
  totalQuestions: EXAM_TOTAL_QUESTIONS,
  durationMinutes: EXAM_DURATION_MINUTES,
  positiveMark: POSITIVE_MARK,
  negativeMark: NEGATIVE_MARK,
};

export const STORAGE_KEYS = {
  activeSession: 'autocbt.activeSession.v1',
  attemptHistory: 'autocbt.attemptHistory.v1',
  recentQuestionIds: 'autocbt.recentQuestionIds.v1',
  lastResult: 'autocbt.lastResult.v1',
  theme: 'autocbt.theme.v1',
  tourCompleted: 'autocbt.tourCompleted.v1',
} as const;
