import { TestBed } from '@angular/core/testing';
import { OFFICIAL_EXAM_BLUEPRINT, OFFICIAL_EXAM_CONFIG } from '../constants/exam-blueprint';
import { Question } from '../models/exam.models';
import { computeOptionSetKey, normalizeQuestionText } from '../utils/question-normalizer';
import { ExamSessionService } from './exam-session.service';
import { QuestionBankService } from './question-bank.service';

function buildMockPool(): Question[] {
  const pool: Question[] = [];
  let seq = 1;
  for (const entry of OFFICIAL_EXAM_BLUEPRINT) {
    for (let i = 0; i < entry.count + 2; i++) {
      const id = `MOCK${String(seq++).padStart(4, '0')}`;
      const question = `${entry.chapter} question ${i + 1}?`;
      const options = {
        A: `${entry.chapter} opt A-${i}`,
        B: `${entry.chapter} opt B-${i}`,
        C: `${entry.chapter} opt C-${i}`,
        D: `${entry.chapter} opt D-${i}`,
      };
      pool.push({
        id,
        chapter: entry.chapter,
        topic: `Topic ${i + 1}`,
        question,
        options,
        answer: 'A',
        answerText: options.A,
        explanation: 'Mock explanation',
        source: 'bank_4000_dedup',
        normalizedQuestion: normalizeQuestionText(question),
        optionSetKey: computeOptionSetKey(options),
      });
    }
  }
  return pool;
}

describe('ExamSessionService', () => {
  let service: ExamSessionService;

  beforeEach(() => {
    localStorage.clear();
    const mockPool = buildMockPool();

    const bankStub = {
      ensureLoaded: async () => mockPool,
      generateExamQuestions: () => mockPool.slice(0, 80),
      getQuestionsByIds: (ids: readonly string[]) =>
        ids.map((id) => mockPool.find((q) => q.id === id)).filter((q): q is Question => !!q),
      recordRecentIds: () => {},
    };

    TestBed.configureTestingModule({
      providers: [
        ExamSessionService,
        { provide: QuestionBankService, useValue: bankStub },
      ],
    });
    service = TestBed.inject(ExamSessionService);
  });

  afterEach(() => {
    service.ngOnDestroy();
    localStorage.clear();
  });

  it('starts an 80-question, 90-minute exam and tracks statuses accurately', async () => {
    await service.startNewExam(OFFICIAL_EXAM_CONFIG);
    expect(service.questions().length).toBe(80);
    expect(service.timeRemainingSeconds()).toBe(5400);
    expect(service.paletteCounts().notAnswered).toBe(1);
    expect(service.paletteCounts().notVisited).toBe(79);

    service.selectOption('A');
    expect(service.paletteCounts().answered).toBe(1);

    service.saveAndNext();
    expect(service.currentIndex()).toBe(1);
    service.markAndNext();
    expect(service.paletteCounts().markedForReview).toBe(1);

    service.selectOption('B'); // wrong answer on Q3
    service.toggleMarkForReview();
    expect(service.paletteCounts().answeredAndMarked).toBe(1);
  });

  it('calculates +1.00 / -0.33 / 0.00 negative marking cleanly on submit', async () => {
    await service.startNewExam(OFFICIAL_EXAM_CONFIG);

    // Answer 5 correctly, 3 wrongly, leave 72 unattempted
    for (let i = 0; i < 5; i++) {
      service.goToQuestion(i);
      service.selectOption('A');
    }
    for (let i = 5; i < 8; i++) {
      service.goToQuestion(i);
      service.selectOption('B');
    }

    const result = service.submitExam(false);
    expect(result.correct).toBe(5);
    expect(result.wrong).toBe(3);
    expect(result.unattempted).toBe(72);
    expect(result.positiveScore).toBe(5);
    expect(result.negativePenalty).toBe(0.99);
    expect(result.netScore).toBe(4.01);
    expect(result.maxScore).toBe(80);
    expect(result.accuracy).toBe(62.5);
  });
});
