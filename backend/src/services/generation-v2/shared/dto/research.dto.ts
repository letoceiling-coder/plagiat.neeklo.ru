// @ts-nocheck
import { z } from "zod";

const researchCardPartialSchema = z.object({
  domain: z.string().optional(),
  subdomain: z.string().optional(),
  academicField: z.string().optional(),
  speciality: z.string().optional(),
  specialization: z.string().optional(),
  object: z.string().nullable().optional(),
  subject: z.string().optional(),
  goal: z.string().optional(),
  tasks: z.array(z.string()).optional(),
  methods: z.array(z.string()).optional(),
  researchType: z.enum(["theoretical", "empirical", "mixed", "engineering", "legal"]).optional(),
  researchQuestions: z.array(z.string()).optional(),
  hypothesis: z.string().nullable().optional(),
  novelty: z.string().optional(),
  practicalValue: z.string().optional(),
  limitations: z.array(z.string()).optional(),
  expectedResults: z.array(z.string()).optional(),
  practicalPart: z.string().optional(),
  experimentType: z
    .enum(["none", "survey", "case_study", "prototype", "ab_test", "expert_review", "mixed"])
    .optional(),
  keyConcepts: z.array(z.string()).optional(),
  keywords: z.array(z.string()).optional(),
  technologies: z.array(z.string()).optional(),
  requiredStandards: z.array(z.string()).optional(),
  requiredLaws: z.array(z.string()).optional(),
  legalBase: z.array(z.string()).optional(),
  expectedStructure: z.string().optional(),
});

export const updateResearchCardSchema = z.object({
  card: researchCardPartialSchema.optional(),
});

export type UpdateResearchCardDto = z.infer<typeof updateResearchCardSchema>;
