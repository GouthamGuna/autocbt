import { describe, expect, it } from 'vitest';
import { Question } from '../models/exam.models';
import {
  computeDeduplicationKey,
  computeOptionSetKey,
  formatDuration,
  normalizeQuestionText,
  pickUniqueQuestions,
  roundMarks,
} from './question-normalizer';

function makeQuestion(id: string, question: string, opts: [string, string, string, string]): Question {
  const options = { A: opts[0], B: opts[1], C: opts[2], D: opts[3] };
  return {
    id,
    chapter: 'IC Engines',
    topic: 'Test',
    question,
    options,
    answer: 'A',
    answerText: opts[0],
    explanation: 'Exp',
    source: 'bank_4000_dedup',
    normalizedQuestion: normalizeQuestionText(question),
    optionSetKey: computeOptionSetKey(options),
  };
}

describe('question-normalizer', () => {
  it('normalizes case, extra whitespace, and trailing punctuation', () => {
    expect(normalizeQuestionText('  What is   TDC??!!  ')).toBe('what is tdc');
    expect(normalizeQuestionText('A petrol engine is a:')).toBe('a petrol engine is a');
    expect(normalizeQuestionText('A  petrol\tengine\nis a...')).toBe('a petrol engine is a');
  });

  it('produces order-independent option set keys', () => {
    const a = { A: 'One', B: 'Two', C: 'Three', D: 'Four' };
    const b = { A: 'Four', B: 'One', C: 'Two', D: 'Three' };
    expect(computeOptionSetKey(a)).toBe(computeOptionSetKey(b));
    expect(computeDeduplicationKey('Q?', a)).toBe(computeDeduplicationKey('q', b));
  });

  it('picks strictly unique normalized questions and prefers distinct option sets', () => {
    const q1 = makeQuestion('1', 'Question A?', ['1', '2', '3', '4']);
    const q2 = makeQuestion('2', 'Question B?', ['1', '2', '3', '4']); // same option set
    const q3 = makeQuestion('3', 'Question C?', ['5', '6', '7', '8']); // distinct option set
    const q4 = makeQuestion('4', 'question a', ['1', '2', '3', '4']); // duplicate normalized text

    const picked = pickUniqueQuestions([q1, q2, q3, q4], 3, new Set(), new Set(), new Set(), () => 0.1);
    expect(picked.length).toBe(3);
    const normSet = new Set(picked.map((q) => q.normalizedQuestion));
    expect(normSet.size).toBe(3);
  });

  it('rounds negative marking scores without floating point drift', () => {
    const score = roundMarks(50 * 1 - 10 * 0.33);
    expect(score).toBe(46.7);
    expect(roundMarks(10 * 0.33)).toBe(3.3);
    expect(roundMarks(3 * 0.33)).toBe(0.99);
  });

  it('formats countdown duration accurately', () => {
    expect(formatDuration(5400)).toBe('01:30:00');
    expect(formatDuration(65)).toBe('00:01:05');
    expect(formatDuration(0)).toBe('00:00:00');
    expect(formatDuration(-5)).toBe('00:00:00');
  });
});
