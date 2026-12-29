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
 
  it('accepts unavailable pattern facts as null instead of requiring guesses', () => {
    const proposal = patternProposalContentSchema.parse({
      examName: 'Example Test',
      cycle: null,
      effectiveDate: null,
      questionCount: null,
      durationMinutes: null,
      weights: {},
      correctMarks: null,
      negativeMarking: null,
      unansweredPolicy: null,
      unansweredPenalty: null,
      confidence: 0.2,
      sourceNotes: 'The source does not state the scoring details.',
    });
    expect(proposal.questionCount).toBeNull();
    expect(proposal.durationMinutes).toBeNull();
    expect(proposal.negativeMarking).toBeNull();
  });
});
