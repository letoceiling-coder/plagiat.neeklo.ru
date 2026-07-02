import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireAdmin } from "../auth/middleware";
import { listPublicSettings, setSetting } from "../services/settings.service";

const router = Router();

router.use(requireAuth, requireAdmin);

/* GET /api/settings — список настроек (секреты замаскированы). */
router.get("/", async (_req, res) => {
  const settings = await listPublicSettings();
  return res.json({ settings });
});

const updateSchema = z.object({
  settings: z.record(z.string(), z.string()),
});

/* PUT /api/settings — массовое обновление. */
router.put("/", async (req, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message });
  }
  for (const [key, value] of Object.entries(parsed.data.settings)) {
    await setSetting(key, value);
  }
  const settings = await listPublicSettings();
  return res.json({ settings });
});

export default router;
