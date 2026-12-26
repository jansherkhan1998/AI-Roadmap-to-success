import { z } from 'zod';

export const patternInputSchema = z.object({
  questionCount: z.number().int().min(5).max(200),
  durationMinutes: z.number().int().min(5).max(240),
  negativeMarking: z.number().min(0).max(10).default(0),
  weights: z.record(z.string(), z.number().min(0).max(100)).default({}),
  correctMarks: z.number().min(0.25).max(10).default(1),
  unansweredPolicy: z.enum(['zero', 'penalty']).default('zero'),
  unansweredPenalty: z.number().min(0).max(10).default(0),
}).superRefine((value, context) => {
  const total = Object.values(value.weights).reduce((sum, weight) => sum + weight, 0);
  if (total !== 0 && Math.abs(total - 100) > 0.001) {
    context.addIssue({ code: 'custom', path: ['weights'], message: 'Subject weights must total 100% or all be zero.' });
  }
});

export type PatternInput = z.infer<typeof patternInputSchema>;
export type PatternProvenance =
  | 'official-source-verified'
  | 'ai-extracted-pending-confirmation'
  | 'learner-confirmed-unverified'
  | 'manually-customized'
  | 'catalogue-default-unverified';

export type PatternSnapshot = PatternInput & {
  patternId: string;
  version: number;
  cycle: string;
  provenance: PatternProvenance;
  verificationStatus: 'verified' | 'provisional' | 'unverified';
};

export function parsePatternInput(input: unknown): PatternInput {
  return patternInputSchema.parse(input);
}

export function toPatternSnapshot(config: PatternInput, metadata: Partial<Omit<PatternSnapshot, keyof PatternInput>> = {}): PatternSnapshot {
  const parsed = parsePatternInput(config);
  return {
    ...parsed,
    weights: { ...parsed.weights },
    patternId: metadata.patternId || `custom-${Date.now()}`,
    version: metadata.version || 1,
    cycle: metadata.cycle || 'current',
    provenance: metadata.provenance || 'manually-customized',
    verificationStatus: metadata.verificationStatus || 'provisional',
  };
}

export function allocateWeightedCounts(weights: Record<string, number>, total: number): Record<string, number> {
  const entries = Object.entries(weights).filter(([, weight]) => weight > 0);
  const weightSum = entries.reduce((sum, [, weight]) => sum + weight, 0);
  if (weightSum === 0) return {};
  const exact = entries.map(([id, weight]) => ({ id, exact: (total * weight) / weightSum, base: 0 }));
  for (const item of exact) {
    item.base = Math.floor(item.exact);
  }
  let remaining = total - exact.reduce((sum, item) => sum + item.base, 0);
  const ordered = [...exact].sort((a, b) => (b.exact - b.base) - (a.exact - a.base));
  for (let index = 0; index < ordered.length && remaining > 0; index += 1) {
    ordered[index].base += 1;
    remaining -= 1;
  }
  return Object.fromEntries(exact.map((item) => [item.id, item.base]));
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

export function selectMockQuestions<T extends { id: string; subjectId: string }>(
  pool: T[],
  config: PatternInput,
  random: () => number = Math.random,
): T[] {
  const validPool = pool.filter((item) => typeof item.id === 'string' && typeof item.subjectId === 'string');
  const allocations = allocateWeightedCounts(config.weights, config.questionCount);
  const subjectIds = Object.keys(allocations);
  if (!subjectIds.length) {
    if (validPool.length < config.questionCount) {
      throw new Error(`Not enough questions for this pattern: need ${config.questionCount}, found ${validPool.length}.`);
    }
    return shuffle(validPool, random).slice(0, config.questionCount);
  }

  const selected: T[] = [];
  for (const [subjectId, required] of Object.entries(allocations)) {
    const group = shuffle(validPool.filter((question) => question.subjectId === subjectId), random);
    if (group.length < required) {
      throw new Error(`Not enough questions in subject ${subjectId}: need ${required}, found ${group.length}.`);
    }
    selected.push(...group.slice(0, required));
  }
  return shuffle(selected, random);
}

export function scoreAnswers(
  questions: Array<{ id: string; options: unknown[]; answerIndex: number; [key: string]: unknown }>,
  answers: Record<string, number>,
  config: PatternInput,
) {
  const rows = questions.map((question, index) => {
    const raw = answers[question.id];
    const selected = raw === undefined ? null : raw;
    if (selected !== null && (!Number.isInteger(selected) || selected < 0 || selected >= question.options.length)) {
      throw new Error('INVALID_ANSWER');
    }
    const correct = selected !== null && selected === question.answerIndex;
    return { question, index, id: question.id, selected, correct };
  });
  const correct = rows.filter((row) => row.correct).length;
  const wrong = rows.filter((row) => row.selected !== null && !row.correct).length;
  const blank = rows.length - correct - wrong;
  const answered = correct + wrong;
  const rawScore = correct * config.correctMarks - wrong * config.negativeMarking
    - (config.unansweredPolicy === 'penalty' ? blank * config.unansweredPenalty : 0);
  const maxScore = questions.length * config.correctMarks;
  return {
    correct,
    wrong,
    blank,
    answeredCount: answered,
    questionCount: questions.length,
    score: Math.round(rawScore * 100) / 100,
    maxScore: Math.round(maxScore * 100) / 100,
    accuracy: answered ? Math.round((correct / answered) * 100) : 0,
    results: rows.map(({ question, id, selected, correct: isCorrect }) => ({
      id,
      selected,
      correct: isCorrect,
      answerIndex: question.answerIndex,
      explanation: typeof question.explanation === 'string' ? question.explanation : '',
      prompt: question.prompt,
      options: question.options,
      subjectId: question.subjectId,
      subjectName: question.subjectName || '',
    })),
  };
}

export function weightedAccuracy(attempts: Array<{ correct?: number; wrong?: number; answeredCount?: number }>): number {
  let correct = 0;
  let answered = 0;
  for (const attempt of attempts) {
    correct += Number(attempt.correct) || 0;
    answered += Number(attempt.answeredCount) || ((Number(attempt.correct) || 0) + (Number(attempt.wrong) || 0));
  }
  return answered ? Math.round((correct / answered) * 100) : 0;
}

export function provenanceLabel(value: PatternProvenance) {
  const labels: Record<PatternProvenance, string> = {
    'official-source-verified': 'Official-source verified',
    'ai-extracted-pending-confirmation': 'AI-extracted · pending confirmation',
    'learner-confirmed-unverified': 'Learner-confirmed · unverified',
    'manually-customized': 'Manually customized',
    'catalogue-default-unverified': 'Catalogue default · unverified',
  };
  return labels[value] || value;
}
