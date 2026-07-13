// @ts-nocheck
import type { ProviderId, CircuitState } from "../shared/types/llm-runtime.types";
import { CIRCUIT_FAILURE_THRESHOLD, CIRCUIT_RESET_MS } from "./llm-runtime.constants";

const circuits = new Map<ProviderId, CircuitState>();

function getCircuit(providerId: ProviderId): CircuitState {
  if (!circuits.has(providerId)) {
    circuits.set(providerId, { providerId, failures: 0, open: false, openedAt: null });
  }
  return circuits.get(providerId)!;
}

export function isCircuitOpen(providerId: ProviderId): boolean {
  const c = getCircuit(providerId);
  if (c.open && c.openedAt && Date.now() - new Date(c.openedAt).getTime() > CIRCUIT_RESET_MS) {
    c.open = false;
    c.failures = 0;
    c.openedAt = null;
  }
  return c.open;
}

export function recordFailure(providerId: ProviderId): CircuitState {
  const c = getCircuit(providerId);
  c.failures += 1;
  if (c.failures >= CIRCUIT_FAILURE_THRESHOLD) {
    c.open = true;
    c.openedAt = new Date().toISOString();
  }
  return c;
}

export function recordSuccess(providerId: ProviderId): void {
  const c = getCircuit(providerId);
  c.failures = 0;
  c.open = false;
  c.openedAt = null;
}

export function getCircuitStates(): CircuitState[] {
  const ids: ProviderId[] = ["stub-openai", "stub-claude", "stub-gemini", "stub-deepseek"];
  return ids.map((id) => getCircuit(id));
}
