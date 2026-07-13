// @ts-nocheck
import { z } from "zod";

export const patchSourceFlagsSchema = z.object({
  userExcluded: z.boolean().optional(),
  userPinned: z.boolean().optional(),
  userMandatory: z.boolean().optional(),
});

export const sourceIdParamSchema = z.object({
  id: z.string().uuid(),
  sourceId: z.string().uuid(),
});
