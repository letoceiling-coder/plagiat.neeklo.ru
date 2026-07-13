// @ts-nocheck
import fs from "fs";
import path from "path";
import type { ValidatorResult } from "../../shared/types/production-validation.types";

const REQUIRED_PACKAGES = [
  "@prisma/client",
  "express",
  "ioredis",
  "bullmq",
  "docx",
];

export async function checkDependencies(): Promise<ValidatorResult> {
  const started = Date.now();
  const root = process.cwd();
  const pkgPath = path.join(root, "package.json");
  const missing: string[] = [];
  const present: string[] = [];

  let pkg: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> } = {};
  try {
    pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  } catch {
    return {
      id: "dependency",
      name: "Dependency Checker",
      status: "fail",
      message: "package.json not readable",
      durationMs: Date.now() - started,
    };
  }

  const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const name of REQUIRED_PACKAGES) {
    if (allDeps[name]) present.push(name);
    else missing.push(name);
  }

  const nodeMajor = Number(process.version.slice(1).split(".")[0]);
  const nodeOk = nodeMajor >= 18;

  return {
    id: "dependency",
    name: "Dependency Checker",
    status: missing.length === 0 && nodeOk ? "pass" : missing.length ? "fail" : "warn",
    message:
      missing.length === 0
        ? `All required packages present (Node ${process.version})`
        : `Missing: ${missing.join(", ")}`,
    durationMs: Date.now() - started,
    details: { present, missing, nodeOk, nodeVersion: process.version },
  };
}
