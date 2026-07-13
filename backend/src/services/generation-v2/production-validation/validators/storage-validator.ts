// @ts-nocheck
import fs from "fs";
import path from "path";
import { env } from "../../../../config/env";
import { storage } from "../../../storage";
import type { ValidatorResult } from "../../shared/types/production-validation.types";

export async function validateStorage(): Promise<ValidatorResult> {
  const started = Date.now();
  const root = path.resolve(env.storageDir);

  try {
    fs.mkdirSync(root, { recursive: true });
    const probeKey = `validation/.probe-${Date.now()}.txt`;
    const probe = Buffer.from("production-validation-probe");
    await storage.save(probe, probeKey);
    const exists = await storage.exists(probeKey);
    const read = await storage.read(probeKey);
    await storage.remove(probeKey);

    const ok = exists && read.toString() === probe.toString();
    return {
      id: "storage",
      name: "Storage Validator",
      status: ok ? "pass" : "fail",
      message: ok ? `Local storage writable at ${root}` : "Storage probe failed",
      durationMs: Date.now() - started,
      details: { root, writable: ok },
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Storage check failed";
    return {
      id: "storage",
      name: "Storage Validator",
      status: "fail",
      message: msg,
      durationMs: Date.now() - started,
      details: { root },
    };
  }
}
