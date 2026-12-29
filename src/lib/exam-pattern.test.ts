import { describe, expect, it } from 'vitest';
import { allocateWeightedCounts, scoreAnswers, selectMockQuestions, weightedAccuracy } from './exam-pattern';

const tesco = {
  questionCount: 100,
  durationMinutes: 120,
  negativeMarking: 0,
  weights: { a: 70, b: 10, c: 5, d: 5, e: 5, f: 5 },
  correctMarks: 1,
  unansweredPolicy: 'zero' as const,
  unansweredPenalty: 0,
};

describe('exam patterns', () => {
  it('allocates TESCO weights to an exact total', () => {
    expect(allocateWeightedCounts(tesco.weights, 100)).toEqual({ a: 70, b: 10, c: 5, d: 5, e: 5, f: 5 });
  });

  it('selects exact subject quotas and fails on insufficient content', () => {
    const pool = Object.entries({ a: 70, b: 10, c: 5, d: 5, e: 5, f: 5 }).flatMap(([subjectId, count]) =>
      Array.from({ length: count }, (_, index) => ({ id: `${subjectId}-${index}`, subjectId })));
    expect(selectMockQuestions(pool, tesco, () => 0.4)).toHaveLength(100);
    expect(() => selectMockQuestions(pool.slice(1), tesco)).toThrow(/Not enough questions/);
  });

  it('applies scoring and unanswered rules', () => {
    const questions = [
      { id: '1', options: ['a', 'b'], answerIndex: 0 },
      { id: '2', options: ['a', 'b'], answerIndex: 1 },
      { id: '3', options: ['a', 'b'], answerIndex: 0 },
    ];
    const result = scoreAnswers(questions, { '1': 0, '2': 0 }, { ...tesco, negativeMarking: 0.25, questionCount: 5 });
    expect(result).toMatchObject({ correct: 1, wrong: 1, blank: 1, score: 0.75, accuracy: 50 });
  });

  it('uses weighted accuracy instead of an average of percentages', () => {
    expect(weightedAccuracy([
      { correct: 1, wrong: 9 },
      { correct: 90, wrong: 10 },
    ])).toBe(83);
  });
});
