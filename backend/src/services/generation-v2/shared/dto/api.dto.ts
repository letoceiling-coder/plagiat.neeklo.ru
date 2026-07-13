// @ts-nocheck
import { z } from "zod";

export const createProjectV2Schema = z.object({
  topic: z.string().min(5).max(2000),
  workType: z.enum(["vkr"]).default("vkr"),
  targetPages: z.number().int().min(30).max(120).optional(),
  domain: z.string().max(200).optional(),
});

export type CreateProjectV2Dto = z.infer<typeof createProjectV2Schema>;

export const pipelineRunSchema = z.object({
  topic: z.string().min(5).max(2000),
  workType: z.enum(["vkr"]).default("vkr"),
  targetPages: z.number().int().min(30).max(120).optional(),
  domain: z.string().max(200).optional(),
  resumeProjectId: z.string().uuid().optional(),
});

export type PipelineRunDto = z.infer<typeof pipelineRunSchema>;

export const projectIdParamSchema = z.object({
  id: z.string().uuid(),
});
