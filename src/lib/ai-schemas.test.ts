import { describe, expect, it } from 'vitest';
import { mcqResponseSchema, patternProposalContentSchema, roadmapPlanSchema } from './ai-schemas';

describe('AI output schemas', () => {
  it('rejects duplicate or incomplete MCQs', () => {
    expect(() => mcqResponseSchema.parse({ questions: [{ prompt: 'Question prompt', options: ['a', 'a', 'b', 'c'], answerIndex: 0, explanation: 'Because' }] })).toThrow();
  });

  it('requires five roadmap stages', () => {
    const stage = { title: 'Stage', objectives: ['Learn'], weeklySchedule: 'Five focused days per week', milestones: ['Complete review'] };
    expect(roadmapPlanSchema.parse({ title: 'Plan', summary: 'A practical preparation plan.', stages: [stage, stage, stage, stage, stage] }).stages).toHaveLength(5);
    expect(() => roadmapPlanSchema.parse({ title: 'Plan', summary: 'A practical preparation plan.', stages: [stage] })).toThrow();
  });
});
