export type OptionKey = 'A' | 'B' | 'C' | 'D';

export type QuestionSource = 'bank_4000_dedup' | 'fundamentals_500';

export type QuestionStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked_for_review'
  | 'answered_and_marked';

export type ExamMode = 'official_80' | 'quick_20' | 'chapter_practice';

export type ExamPhase = 'idle' | 'active' | 'submitted';

export interface RawBankQuestion {
  id: string;
  chapter: string;
  topic: string;
  question: string;
  options: Record<OptionKey, string>;
  answer: OptionKey;
  answer_text: string;
  explanation: string;
}

export interface RawBankFile {
  title: string;
  language: string;
  total_questions: number;
  format: string;
  chapter_distribution: Array<{ chapter: string; question_count: number }>;
  questions: RawBankQuestion[];
}

export interface RawFundamentalOption {
  label: OptionKey;
  text: string;
}

export interface RawFundamentalQuestion {
  number: number;
  topic: string;
  question: string;
  options: RawFundamentalOption[];
  answer: OptionKey;
  answer_text: string;
  explanation: string;
  shortcut?: string;
  memory_tip?: string;
}

export interface RawFundamentalsFile {
  title: string;
  level: string;
  language: string;
  description: string;
  topics: string[];
  question_count: number;
  questions: RawFundamentalQuestion[];
}

export interface Question {
  id: string;
  chapter: string;
  topic: string;
  question: string;
  options: Record<OptionKey, string>;
  answer: OptionKey;
  answerText: string;
  explanation: string;
  shortcut?: string;
  memoryTip?: string;
  source: QuestionSource;
  normalizedQuestion: string;
  optionSetKey: string;
}

export interface ExamBlueprintEntry {
  chapter: string;
  count: number;
}

export interface ExamConfig {
  mode: ExamMode;
  title: string;
  totalQuestions: number;
  durationMinutes: number;
  positiveMark: number;
  negativeMark: number;
  selectedChapter?: string;
  selectedChapters?: string[];
}

export interface PaletteCounts {
  answered: number;
  notAnswered: number;
  markedForReview: number;
  answeredAndMarked: number;
  notVisited: number;
  total: number;
}

export interface ChapterStat {
  chapter: string;
  total: number;
  correct: number;
  wrong: number;
  unattempted: number;
  score: number;
  accuracy: number;
}

export interface ReviewedQuestion {
  index: number;
  question: Question;
  selectedOption: OptionKey | null;
  status: 'correct' | 'wrong' | 'unattempted';
  marksAwarded: number;
  isMarked: boolean;
}

export interface ExamResult {
  attemptId: string;
  completedAt: string;
  config: ExamConfig;
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  unattempted: number;
  positiveScore: number;
  negativePenalty: number;
  netScore: number;
  maxScore: number;
  percentage: number;
  accuracy: number;
  timeTakenSeconds: number;
  timeAllowedSeconds: number;
  autoSubmitted: boolean;
  chapterStats: ChapterStat[];
  items: ReviewedQuestion[];
}

export interface ExamAttemptSummary {
  attemptId: string;
  completedAt: string;
  title: string;
  mode: ExamMode;
  totalQuestions: number;
  correct: number;
  wrong: number;
  unattempted: number;
  netScore: number;
  maxScore: number;
  percentage: number;
  accuracy: number;
  timeTakenSeconds: number;
}

export interface PersistedExamSession {
  attemptId: string;
  config: ExamConfig;
  questionIds: string[];
  currentIndex: number;
  answers: Record<string, OptionKey | null>;
  markedIds: string[];
  visitedIds: string[];
  timeRemainingSeconds: number;
  startedAt: string;
  lastSavedAt: string;
}

export interface BankSummary {
  totalUnique: number;
  dedupBankCount: number;
  fundamentalsCount: number;
  uniqueOptionSets: number;
  chapters: Array<{ chapter: string; totalCount: number; uniqueConceptCount: number }>;
}
