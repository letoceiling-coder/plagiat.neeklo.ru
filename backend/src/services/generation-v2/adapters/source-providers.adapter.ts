// @ts-nocheck
import type { SourceCandidate } from "../../generation/types";
import { openAlexProvider, openAlexRuProvider } from "./openalex.adapter";
import { crossrefProvider, crossrefRuProvider } from "./crossref.adapter";
import { cyberleninkaProvider } from "./cyberleninka.adapter";
import { researchSourcesViaNeeklo } from "./parser.adapter";
import { providersForDomain } from "./source-scoring.adapter";

export type V2SearchContext = {
  topic: string;
  domain: string;
  yearMin: number;
  yearMax: number;
  limit: number;
};

export type V2SourceProvider = {
  id: string;
  search: (ctx: V2SearchContext) => Promise<SourceCandidate[]>;
};

const neekloProvider: V2SourceProvider = {
  id: "neeklo",
  async search(ctx) {
    return researchSourcesViaNeeklo(ctx.topic, Math.min(ctx.limit, 12));
  },
};

const CORE: V2SourceProvider[] = [
  cyberleninkaProvider,
  openAlexRuProvider,
  crossrefRuProvider,
  openAlexProvider,
  crossrefProvider,
  neekloProvider,
];

const BY_ID = new Map<string, V2SourceProvider>();
for (const p of CORE) BY_ID.set(p.id, p);

export function getProviderById(id: string): V2SourceProvider | undefined {
  return BY_ID.get(id);
}

/** Default provider sets per SearchPlan pass id (Architecture Freeze PIPELINE_V2). */
export function defaultProvidersForPass(passId: string, domain: string): V2SourceProvider[] {
  const domainExtra = providersForDomain(domain).filter((p) => !BY_ID.has(p.id));
  for (const p of domainExtra) BY_ID.set(p.id, p);

  switch (passId) {
    case "pass_keywords":
      return [cyberleninkaProvider, openAlexRuProvider, crossrefRuProvider, neekloProvider];
    case "pass_concepts":
      return [openAlexRuProvider, cyberleninkaProvider, crossrefRuProvider];
    case "pass_subtopics":
      return [openAlexProvider, cyberleninkaProvider, neekloProvider];
    case "pass_technologies":
      return [openAlexRuProvider, crossrefRuProvider];
    case "pass_company":
    case "pass_object":
      return [...domainExtra.slice(0, 4), neekloProvider, cyberleninkaProvider];
    default:
      return [cyberleninkaProvider, openAlexRuProvider, crossrefRuProvider];
  }
}

export function resolveProvidersForPass(
  passId: string,
  domain: string,
  providerIds?: string[]
): V2SourceProvider[] {
  if (providerIds?.length) {
    const resolved = providerIds.map((id) => getProviderById(id)).filter(Boolean) as V2SourceProvider[];
    if (resolved.length) return resolved;
  }
  return defaultProvidersForPass(passId, domain);
}

export { CORE as ALL_V2_DISCOVERY_PROVIDERS };
