import { z } from 'zod';

export const mcqItemSchema = z.object({
  subjectId: z.string().min(1).optional(),
  prompt: z.string().trim().min(5).max(4000),
  options: z.array(z.string().trim().min(1).max(1000)).length(4),
  answerIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(1).max(4000),
}).superRefine((question, context) => {
  if (new Set(question.options.map((option) => option.toLowerCase())).size !== 4) {
    context.addIssue({ code: 'custom', path: ['options'], message: 'Options must be distinct.' });
  }
});

export const mcqResponseSchema = z.object({
  questions: z.array(mcqItemSchema).min(1).max(50),
});

export const roadmapPlanSchema = z.object({
  title: z.string().min(3).max(200),
  summary: z.string().min(10).max(2000),
  stages: z.array(z.object({
    title: z.string().min(2).max(200),
    objectives: z.array(z.string().min(2).max(500)).min(1).max(8),
    weeklySchedule: z.string().min(5).max(3000),
    milestones: z.array(z.string().min(2).max(500)).min(1).max(8),
  })).length(5),
});

export const patternProposalContentSchema = z.object({
  examName: z.string().min(2).max(200),
  cycle: z.string().min(1).max(80).nullable(),
  effectiveDate: z.string().max(80).nullable(),
  questionCount: z.number().int().min(1).max(300).nullable(),
  durationMinutes: z.number().min(1).max(600).nullable(),
  weights: z.record(z.string(), z.number().min(0).max(100)),
  correctMarks: z.number().min(0.1).max(20).nullable(),
  negativeMarking: z.number().min(0).max(10).nullable(),
  unansweredPolicy: z.enum(['zero', 'penalty']).nullable(),
  unansweredPenalty: z.number().min(0).max(10).nullable(),
  sourceNotes: z.string().max(2000).default(''),
  confidence: z.number().min(0).max(1),
});

export type RoadmapPlan = z.infer<typeof roadmapPlanSchema>;
