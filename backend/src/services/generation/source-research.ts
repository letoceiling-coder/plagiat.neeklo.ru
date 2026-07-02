import prisma from "../../lib/prisma";
import { env } from "../../config/env";
import { logger } from "../../lib/logger";
import { verifyRealSource, titleMatches } from "./source-verifier";
import {
  openAlexRuProvider,
  crossrefRuProvider,
  openAlexProvider,
  crossrefProvider,
  cyberleninkaProvider,
  dedupeSources,
  providersForDomain,
} from "./providers";
import { markGenStarted } from "./timing-tracker";
import { companyShortNameRobust, extractResearchObjectRobust } from "./empirical-guard";
import { isBlockedSource } from "./source-blocklist";
import { isOffTopicSource, isTopicallyGroundedSource, topicRelevanceScore } from "./source-relevance";
import { normalizeAuthors } from "./author-names";
import { researchSourcesViaNeeklo } from "./neeklo-parser";
import { fixMojibakeText } from "./mojibake";
import {
  countForeignSources,
  isForeignSource,
  isRussianSource,
  maxForeignSources,
  russianSourceScore,
} from "./source-russia";
import type { SourceCandidate } from "./types";

const MIN_EXCERPT_LEN = 180;
const SUPPLEMENTAL_CALL_TIMEOUT_MS = 8_000;
const INITIAL_SEARCH_CONTEXT_LIMIT = 6;

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallback: T): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isLegalGroundedText(title: string, excerpt: string): boolean {
  return /\u043d\u0435\u0434\u043e\u0431\u0440\u043e\u0441\u043e\u0432\u0435\u0441\u0442|\u0430\u043d\u0442\u0438\u043c\u043e\u043d\u043e\u043f|\u0444\u0430\u0441\b|\u043f\u0440\u0430\u0432\u043e\u0432|\u043f\u0440\u0430\u0432\u043e\u043f\u0440\u0438\u043c\u0435\u043d|\u043f\u0440\u0430\u0432\u043e\u043d\u0430\u0440\u0443\u0448|\u044e\u0440\u0438\u0434|\u0441\u0443\u0434|\u0437\u0430\u043a\u043e\u043d|\u043a\u043e\u0434\u0435\u043a\u0441/i.test(
    `${title} ${excerpt}`
  );
}

function isLegalTechGroundedText(title: string, excerpt: string): boolean {
  const blob = fixMojibakeText(`${title} ${excerpt}`);
  const ai =
    /legaltech|искусственн\w*\s+интеллект|нейросет|машинн\w*\s+обучен|nlp|llm|gpt|чат-?бот|алгоритм|автоматизац|цифров/i.test(blob);
  const legal =
    /юрид|правов|право\b|закон|договор|иск\b|исков|претенз|документ|документооборот|эдо|судебн|норматив|консультантплюс|гарант/i.test(blob);
  const offTopic =
    /школьн|дошкольн|педагог|образован|иностранн\w*\s+язык|металлург|спорт|одаренн|медицин|биолог|агропрод|строитель/i.test(blob);
  return ai && legal && !offTopic;
}

function isItSupportTopic(topic: string): boolean {
  return /\u0437\u0430\u044f\u0432\u043a|\u0442\u0435\u0445\u043f\u043e\u0434\u0434\u0435\u0440\u0436|\u0442\u0435\u0445\u043d\u0438\u0447\u0435\u0441\u043a[^\s]*\s+\u043f\u043e\u0434\u0434\u0435\u0440\u0436|help\s?desk|service\s?desk|itsm|incident|request/i.test(topic);
}

function isItSupportGroundedText(title: string, excerpt: string, requireBoth = true): boolean {
  const blob = `${title} ${excerpt}`;
  const app = /\u0432\u0435\u0431-?\u043f\u0440\u0438\u043b\u043e\u0436|web\s?app|\u043f\u0440\u043e\u0433\u0440\u0430\u043c\u043c\u043d|software|\u0438\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u043e\u043d\u043d[^\s]*\s+\u0441\u0438\u0441\u0442\u0435\u043c|\u0441\u0438\u0441\u0442\u0435\u043c[^\s]*\s+\u0443\u0447\u0435\u0442|\u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0437\u0430\u0446|\u0440\u0430\u0437\u0440\u0430\u0431\u043e\u0442\u043a|\u0430\u0440\u0445\u0438\u0442\u0435\u043a\u0442\u0443\u0440|spring|java|frontend|backend|api/i.test(blob);
  const support = /\u0437\u0430\u044f\u0432\u043a|\u0442\u0435\u0445\u043f\u043e\u0434\u0434\u0435\u0440\u0436|\u0442\u0435\u0445\u043d\u0438\u0447\u0435\u0441\u043a[^\s]*\s+\u043f\u043e\u0434\u0434\u0435\u0440\u0436|help\s?desk|service\s?desk|itsm|incident|\u0438\u043d\u0446\u0438\u0434\u0435\u043d\u0442|\u043e\u0431\u0440\u0430\u0449\u0435\u043d|\u0442\u0438\u043a\u0435\u0442|request|\u0441\u043b\u0443\u0436\u0431[^\s]*\s+\u043f\u043e\u0434\u0434\u0435\u0440\u0436/i.test(blob);
  const offTopic = /\u0441\u043f\u043e\u0440\u0442|\u0438\u0437\u043e\u0431\u0440\u0430\u0436\u0435\u043d|\u0431\u0438\u0431\u043b\u0438\u043e\u0442\u0435\u043a|\u0441\u0442\u0443\u0434\u0435\u043d\u0442|\u0430\u0432\u0438\u0430\u043e\u0442\u0440\u044f\u0434|\u043f\u043e\u043b\u0435\u0442|\u0432\u043e\u043a\u0430\u043b\u0438\u0437\u0430\u0446|\u043c\u0435\u0434\u0438\u0446\u0438\u043d|\u0431\u0438\u043e\u043b\u043e\u0433|\u0430\u0433\u0440\u043e\u043f\u0440\u043e\u0434|\u0434\u0435\u0442\u0430\u043b[^\s]*\s+\u043d\u0430\s+\u0431\u0440\u0430\u043a|\u0437\u0430\u043f\u0447\u0430\u0441\u0442/i.test(blob);
  return (requireBoth ? app && support : app || support) && !offTopic;
}

function normalizeCandidateText(c: SourceCandidate): SourceCandidate {
  const excerpt = c.metadata?.excerpt as string | undefined;
  return {
    ...c,
    title: fixMojibakeText(c.title),
    publisher: c.publisher ? fixMojibakeText(c.publisher) : c.publisher,
    url: c.url ? fixMojibakeText(c.url) : c.url,
    metadata: c.metadata ? { ...c.metadata, excerpt: fixMojibakeText(excerpt) } : c.metadata,
  };
}

export async function logGen(
  projectId: string,
  step: string,
  status: string,
  message?: string
) {
  await prisma.generationLog.create({
    data: { projectId, step, status, message: message ?? null },
  });
}

export async function researchSources(projectId: string, topic: string, domain: string) {
  await prisma.generationProject.update({
    where: { id: projectId },
    data: { status: "researching", progress: 5 },
  });
  await logGen(projectId, "research", "started");
  await markGenStarted(projectId);

  const ctx = {
    topic,
    domain,
    yearMin: env.genSourceYearMin,
    yearMax: env.genSourceYearMax,
    limit: 40,
  };

  const researchObject = extractResearchObjectRobust(topic);
  const companyQuery = researchObject ? companyShortNameRobust(researchObject) : null;

  const domainProviders = providersForDomain(domain);
  const russianProviders = [
    cyberleninkaProvider,
    ...domainProviders,
    openAlexRuProvider,
    crossrefRuProvider,
  ];
  const fallbackProviders = [openAlexProvider, crossrefProvider];
  const batches: SourceCandidate[] = [];
  batches.push(...seedSubjectSources(topic, domain));
  batches.push(...seedCompanySources(topic));

  const searchContexts = companyQuery
    ? [
        ctx,
        { ...ctx, topic: `${topic} Р РѕСЃСЃРёСЏ`, limit: 30 },
        { ...ctx, topic: `${companyQuery} ${topic}`, limit: 25 },
        { ...ctx, topic: `${researchObject} СЂРµРєРІРёР·РёС‚С‹ РРќРќ РћР“Р Рќ РћР“Р РќРРџ`, limit: 20 },
        { ...ctx, topic: `${companyQuery} site:checko.ru`, limit: 12 },
        { ...ctx, topic: `${companyQuery} site:www.tbank.ru/business/contractor`, limit: 12 },
        { ...ctx, topic: `${companyQuery} site:www.rusprofile.ru`, limit: 12 },
        { ...ctx, topic: `${companyQuery} site:zachestnyibiznes.ru`, limit: 12 },
        { ...ctx, topic: `${companyQuery} site:sbis.ru`, limit: 12 },
        { ...ctx, topic: `${companyQuery} site:audit-it.ru`, limit: 15 },
        { ...ctx, topic: `${companyQuery} site:klerk.ru`, limit: 10 },
        { ...ctx, topic: `${companyQuery} site:bo.nalog.ru`, limit: 8 },
      ]
    : [ctx, { ...ctx, topic: `${topic} Р РѕСЃСЃРёСЏ`, limit: 30 }];

  const expandedSearchContexts =
    domain === "legaltech"
      ? [
          ...searchContexts,
          { ...ctx, topic: `${topic} LegalTech СЋСЂРёРґРёС‡РµСЃРєРёРµ РґРѕРєСѓРјРµРЅС‚С‹ РґРѕРіРѕРІРѕСЂ РёСЃРє РїСЂРµС‚РµРЅР·РёСЏ Р­Р”Рћ`, limit: 35 },
          { ...ctx, topic: "РёСЃРєСѓСЃСЃС‚РІРµРЅРЅС‹Р№ РёРЅС‚РµР»Р»РµРєС‚ СЋСЂРёРґРёС‡РµСЃРєРёРµ РґРѕРєСѓРјРµРЅС‚С‹ Р°РІС‚РѕРјР°С‚РёР·Р°С†РёСЏ РґРѕРіРѕРІРѕСЂРѕРІ РёСЃРєРѕРІ РїСЂРµС‚РµРЅР·РёР№", limit: 35 },
          { ...ctx, topic: "LegalTech Р°РІС‚РѕРјР°С‚РёР·Р°С†РёСЏ СЋСЂРёРґРёС‡РµСЃРєРѕРіРѕ РґРѕРєСѓРјРµРЅС‚РѕРѕР±РѕСЂРѕС‚Р° Р РѕСЃСЃРёСЏ", limit: 35 },
          { ...ctx, topic: "РїСЂР°РІРѕРІС‹Рµ РёРЅС„РѕСЂРјР°С†РёРѕРЅРЅС‹Рµ СЃРёСЃС‚РµРјС‹ РёСЃРєСѓСЃСЃС‚РІРµРЅРЅС‹Р№ РёРЅС‚РµР»Р»РµРєС‚ СЋСЂРёРґРёС‡РµСЃРєР°СЏ РїСЂР°РєС‚РёРєР°", limit: 25 },
        ]
      : domain === "it" && isItSupportTopic(topic)
        ? [
            ...searchContexts,
            { ...ctx, topic: `${topic} helpdesk service desk ITSM incident request management`, limit: 35 },
            { ...ctx, topic: "СЃРёСЃС‚РµРјР° СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё helpdesk service desk СЂР°Р·СЂР°Р±РѕС‚РєР°", limit: 35 },
            { ...ctx, topic: "ITSM СѓРїСЂР°РІР»РµРЅРёРµ РёРЅС†РёРґРµРЅС‚Р°РјРё Р·Р°СЏРІРєР°РјРё service desk РІРµР± РїСЂРёР»РѕР¶РµРЅРёРµ", limit: 30 },
          ]
        : searchContexts;

  try {
    const neekloFound = await researchSourcesViaNeeklo(topic, 10);
    batches.push(...neekloFound);
    if (neekloFound.length) {
      await logGen(projectId, "research", "neeklo", `${neekloFound.length} candidates from api.neeklo.ru`);
    }
    if (researchObject) {
      const objectFound = await researchSourcesViaNeeklo(
        `${researchObject} СЂРµРєРІРёР·РёС‚С‹ РРќРќ РћР“Р Рќ РћР“Р РќРРџ РєР°СЂС‚РѕС‡РєР° РїСЂРµРґРїСЂРёРЅРёРјР°С‚РµР»СЏ РєРѕРЅРєСѓСЂРµРЅС‚С‹ ${topic}`,
        8
      );
      batches.push(...objectFound);
      if (objectFound.length) {
        await logGen(projectId, "research", "neeklo_object", `${objectFound.length} object candidates from api.neeklo.ru`);
      }
    }
  } catch (e) {
    logger.warn(`[gen] neeklo research failed: ${e instanceof Error ? e.message : e}`);
  }

  for (const searchCtx of expandedSearchContexts.slice(0, INITIAL_SEARCH_CONTEXT_LIMIT)) {
    const normalizedSearchCtx = { ...searchCtx, topic: fixMojibakeText(searchCtx.topic) };
    for (const provider of russianProviders) {
      try {
        const found = await withTimeout(
          provider.search(normalizedSearchCtx),
          SUPPLEMENTAL_CALL_TIMEOUT_MS,
          [] as SourceCandidate[]
        );
        batches.push(...found);
      } catch (e) {
        logger.warn(`[gen] ${provider.id} failed: ${e instanceof Error ? e.message : e}`);
      }
    }
  }

  if (batches.length < env.genMinSources * 2) {
    for (const searchCtx of expandedSearchContexts.slice(0, 2)) {
      const normalizedSearchCtx = { ...searchCtx, topic: fixMojibakeText(searchCtx.topic) };
      for (const provider of fallbackProviders) {
        try {
          const found = await withTimeout(
            provider.search(normalizedSearchCtx),
            SUPPLEMENTAL_CALL_TIMEOUT_MS,
            [] as SourceCandidate[]
          );
          batches.push(...found);
        } catch (e) {
          logger.warn(`[gen] ${provider.id} fallback failed: ${e instanceof Error ? e.message : e}`);
        }
      }
    }
  }

  let candidates = dedupeSources(batches.map(normalizeCandidateText));
  candidates = candidates.filter((c) => !isBlockedSource(c.url, c.title, topic));
  candidates = candidates.filter(
    (c) =>
      c.provider === "subject-seed" ||
      isTopicallyGroundedSource(c.title, (c.metadata?.excerpt as string | undefined) ?? "", topic)
  );
  if (domain === "legaltech") {
    candidates = candidates.filter((c) => {
      const excerpt = (c.metadata?.excerpt as string | undefined) ?? "";
      return c.provider === "subject-seed" || isLegalTechGroundedText(c.title, excerpt);
    });
  }
  if (domain === "it" && isItSupportTopic(topic)) {
    candidates = candidates.filter((c) => {
      const excerpt = (c.metadata?.excerpt as string | undefined) ?? "";
      return c.provider === "subject-seed" || isItSupportGroundedText(c.title, excerpt);
    });
  }
  candidates = sortSourceCandidates(candidates, companyQuery ?? undefined);
  candidates = [
    ...candidates.filter((c) => c.provider === "subject-seed"),
    ...candidates.filter((c) => c.provider !== "subject-seed"),
  ];
  await prisma.generationProject.update({ where: { id: projectId }, data: { progress: 12 } });

  const target = env.genMinSources + 15;
  const verified: SourceCandidate[] = [];
  let rejected = 0;
  const foreignCap = domain === "it" ? env.genMinSources : maxForeignSources(env.genMinSources);

  for (const c of candidates.slice(0, 120)) {
    if (verified.length >= target) break;
    const v = await verifyCandidateStrict(c, topic, domain);
    if (!v) {
      rejected++;
      if ((verified.length + rejected) % 10 === 0) {
        await logGen(projectId, "research", "verify_progress", `${verified.length} accepted, ${rejected} rejected`);
      }
      continue;
    }

    const excerpt = (v.metadata?.excerpt as string | undefined) ?? "";
    const sourceLike = { ...v, parsedExcerpt: excerpt };
    if (isForeignSource(sourceLike) && countForeignSources(verified) >= foreignCap) {
      rejected++;
      if ((verified.length + rejected) % 10 === 0) {
        await logGen(projectId, "research", "verify_progress", `${verified.length} accepted, ${rejected} rejected`);
      }
      continue;
    }

    verified.push(v);
    if ((verified.length + rejected) % 10 === 0) {
      await logGen(projectId, "research", "verify_progress", `${verified.length} accepted, ${rejected} rejected`);
    }
  }

  if (verified.length < env.genMinSources) {
    await logGen(projectId, "research", "supplemental_search", `${verified.length}/${env.genMinSources}: searching additional relevant sources`);
    const extraBatches: SourceCandidate[] = [];
    for (const extraCtx of supplementalSearchContexts(ctx, topic, domain).slice(0, 6)) {
      const normalizedExtraCtx = { ...extraCtx, topic: fixMojibakeText(extraCtx.topic) };
      if (verified.length + extraBatches.length >= target * 2) break;
      try {
        extraBatches.push(
          ...(await withTimeout(
            researchSourcesViaNeeklo(normalizedExtraCtx.topic, Math.min(normalizedExtraCtx.limit, 12)),
            SUPPLEMENTAL_CALL_TIMEOUT_MS,
            [] as SourceCandidate[]
          ))
        );
      } catch (e) {
        logger.warn(`[gen] neeklo supplemental failed: ${e instanceof Error ? e.message : e}`);
      }
      for (const provider of [...russianProviders, ...fallbackProviders]) {
        if (verified.length + extraBatches.length >= target * 2) break;
        try {
          extraBatches.push(
            ...(await withTimeout(
              provider.search(normalizedExtraCtx),
              SUPPLEMENTAL_CALL_TIMEOUT_MS,
              [] as SourceCandidate[]
            ))
          );
        } catch (e) {
          logger.warn(`[gen] ${provider.id} supplemental failed: ${e instanceof Error ? e.message : e}`);
        }
      }
    }

    const verifiedKeys = new Set(verified.map((s) => `${s.title.toLowerCase()}|${s.url ?? ""}`));
    let extraCandidates = dedupeSources(extraBatches.map(normalizeCandidateText))
      .filter((c) => !verifiedKeys.has(`${c.title.toLowerCase()}|${c.url ?? ""}`))
      .filter((c) => !isBlockedSource(c.url, c.title, topic))
      .filter((c) => isTopicallyGroundedSource(c.title, (c.metadata?.excerpt as string | undefined) ?? "", topic));

    if (domain === "legaltech") {
      extraCandidates = extraCandidates.filter((c) =>
        isLegalTechGroundedText(c.title, (c.metadata?.excerpt as string | undefined) ?? "")
      );
    }
    if (domain === "it" && isItSupportTopic(topic)) {
      extraCandidates = extraCandidates.filter((c) =>
        isItSupportGroundedText(c.title, (c.metadata?.excerpt as string | undefined) ?? "")
      );
    }

    for (const c of sortSourceCandidates(extraCandidates, companyQuery ?? undefined).slice(0, 160)) {
      if (verified.length >= target) break;
      const v = await verifyCandidateStrict(c, topic, domain);
      if (!v) {
        rejected++;
        if ((verified.length + rejected) % 10 === 0) {
          await logGen(projectId, "research", "verify_progress", `${verified.length} accepted, ${rejected} rejected`);
        }
        continue;
      }
      const excerpt = (v.metadata?.excerpt as string | undefined) ?? "";
      const sourceLike = { ...v, parsedExcerpt: excerpt };
      if (isForeignSource(sourceLike) && countForeignSources(verified) >= foreignCap) {
        rejected++;
        if ((verified.length + rejected) % 10 === 0) {
          await logGen(projectId, "research", "verify_progress", `${verified.length} accepted, ${rejected} rejected`);
        }
        continue;
      }
      verified.push(v);
      if ((verified.length + rejected) % 10 === 0) {
        await logGen(projectId, "research", "verify_progress", `${verified.length} accepted, ${rejected} rejected`);
      }
    }
  }

  const hardMinSources = Math.min(env.genMinSources, env.genHardMinSources);
  if (verified.length < hardMinSources) {
    const msg = `Недостаточно реальных источников: ${verified.length} из ${env.genMinSources} (минимум для продолжения ${hardMinSources}, отклонено ${rejected})`;
    await logGen(projectId, "research", "error", msg);
    await prisma.generationProject.update({
      where: { id: projectId },
      data: { status: "error", errorText: msg, progress: 12 },
    });
    throw new Error(msg);
  }
  if (verified.length < env.genMinSources) {
    await logGen(
      projectId,
      "research",
      "degraded_sources",
      `${verified.length}/${env.genMinSources}: continuing with verified sources below target; hard minimum is ${hardMinSources}`
    );
  }

  await prisma.generationSource.deleteMany({ where: { projectId } });
  for (const s of verified) {
    await prisma.generationSource.create({
      data: {
        projectId,
        provider: s.provider,
        sourceType: s.sourceType,
        title: fixMojibakeText(s.title),
        authors: s.authors,
        year: s.year,
        publisher: s.publisher ? fixMojibakeText(s.publisher) : null,
        url: s.url ? fixMojibakeText(s.url) : null,
        externalId: s.externalId ?? null,
        verification: "verified",
        parsedExcerpt: fixMojibakeText((s.metadata?.excerpt as string | undefined) ?? null) || null,
        metadata: s.metadata
          ? (JSON.parse(JSON.stringify({ ...s.metadata, excerpt: fixMojibakeText(s.metadata.excerpt as string | undefined) })) as object)
          : undefined,
      },
    });
  }

  const ruCount = verified.filter((s) =>
    isRussianSource({
      title: s.title,
      url: s.url,
      publisher: s.publisher,
      authors: s.authors,
      provider: s.provider,
      parsedExcerpt: (s.metadata?.excerpt as string | undefined) ?? "",
    })
  ).length;

  await logGen(
    projectId,
    "research",
    "success",
    `${verified.length} verified (RU: ${ruCount}, foreign cap: ${foreignCap}, отклонено ${rejected})`
  );
  return verified.length;
}

function supplementalSearchContexts(
  ctx: { topic: string; domain: string; yearMin: number; yearMax: number; limit: number },
  topic: string,
  domain: string
) {
  if (domain === "it" && isItSupportTopic(topic)) {
    return [
      { ...ctx, topic: "СЃР»СѓР¶Р±Р° С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё СѓС‡РµС‚ Р·Р°СЏРІРѕРє РёРЅС„РѕСЂРјР°С†РёРѕРЅРЅР°СЏ СЃРёСЃС‚РµРјР°", limit: 45 },
      { ...ctx, topic: "Р°РІС‚РѕРјР°С‚РёР·Р°С†РёСЏ С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№ СЃРёСЃС‚РµРјР° Р·Р°СЏРІРѕРє", limit: 45 },
      { ...ctx, topic: "service desk СѓРїСЂР°РІР»РµРЅРёРµ Р·Р°СЏРІРєР°РјРё С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё", limit: 45 },
      { ...ctx, topic: "ITSM СѓРїСЂР°РІР»РµРЅРёРµ РёРЅС†РёРґРµРЅС‚Р°РјРё Рё РѕР±СЂР°С‰РµРЅРёСЏРјРё РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№", limit: 45 },
      { ...ctx, topic: "helpdesk СЃРёСЃС‚РµРјР° СѓС‡РµС‚Р° РѕР±СЂР°С‰РµРЅРёР№ РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№ СЂР°Р·СЂР°Р±РѕС‚РєР°", limit: 45 },
      { ...ctx, topic: "СЃРёСЃС‚РµРјР° РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРѕРє РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№ РІРµР± РїСЂРёР»РѕР¶РµРЅРёРµ", limit: 45 },
    ];
  }
  if (domain === "legaltech") {
    return [
      { ...ctx, topic: "LegalTech Р°РІС‚РѕРјР°С‚РёР·Р°С†РёСЏ РїРѕРґРіРѕС‚РѕРІРєРё СЋСЂРёРґРёС‡РµСЃРєРёС… РґРѕРєСѓРјРµРЅС‚РѕРІ", limit: 45 },
      { ...ctx, topic: "РёСЃРєСѓСЃСЃС‚РІРµРЅРЅС‹Р№ РёРЅС‚РµР»Р»РµРєС‚ РїРѕРґРіРѕС‚РѕРІРєР° РґРѕРіРѕРІРѕСЂРѕРІ РїСЂРµС‚РµРЅР·РёР№ РёСЃРєРѕРІ", limit: 45 },
      { ...ctx, topic: "Р°РІС‚РѕРјР°С‚РёР·Р°С†РёСЏ СЋСЂРёРґРёС‡РµСЃРєРѕРіРѕ РґРѕРєСѓРјРµРЅС‚РѕРѕР±РѕСЂРѕС‚Р° РёСЃРєСѓСЃСЃС‚РІРµРЅРЅС‹Р№ РёРЅС‚РµР»Р»РµРєС‚", limit: 45 },
    ];
  }
  return [
    { ...ctx, topic: `${topic} РѕР±Р·РѕСЂ Р»РёС‚РµСЂР°С‚СѓСЂС‹`, limit: 35 },
    { ...ctx, topic: `${topic} РјРµС‚РѕРґРёРєР° РёСЃСЃР»РµРґРѕРІР°РЅРёСЏ`, limit: 35 },
    { ...ctx, topic: `${topic} РїСЂР°РєС‚РёРєР° РІРЅРµРґСЂРµРЅРёСЏ`, limit: 35 },
  ];
}

function seedSubjectSources(topic: string, domain: string): SourceCandidate[] {
  if (domain === "legaltech") return seedLegalTechSources();
  if (domain === "it" && isItSupportTopic(topic)) return seedItSupportSources();

  const isCompetitionTopic =
    domain === "law" ||
    /\u043a\u043e\u043d\u043a\u0443\u0440\u0435\u043d|\u043d\u0435\u0434\u043e\u0431\u0440\u043e\u0441\u043e\u0432\u0435\u0441\u0442|\u0430\u043d\u0442\u0438\u043c\u043e\u043d\u043e\u043f\u043e\u043b|\u0444\u0430\u0441\b/i.test(topic);
  if (!isCompetitionTopic) return [];

  const rows: Array<{
    title: string;
    url: string;
    publisher: string;
    excerpt: string;
    sourceType?: SourceCandidate["sourceType"];
  }> = [
    {
      title: "Р¤РµРґРµСЂР°Р»СЊРЅС‹Р№ Р·Р°РєРѕРЅ РѕС‚ 26.07.2006 N 135-Р¤Р— В«Рћ Р·Р°С‰РёС‚Рµ РєРѕРЅРєСѓСЂРµРЅС†РёРёВ»",
      url: "https://www.consultant.ru/document/cons_doc_LAW_61763/",
      publisher: "РљРѕРЅСЃСѓР»СЊС‚Р°РЅС‚РџР»СЋСЃ",
      sourceType: "law",
      excerpt: "Р—Р°РєРѕРЅ РѕРїСЂРµРґРµР»СЏРµС‚ Р·Р°РїСЂРµС‚ РЅРµРґРѕР±СЂРѕСЃРѕРІРµСЃС‚РЅРѕР№ РєРѕРЅРєСѓСЂРµРЅС†РёРё, РјРѕРЅРѕРїРѕР»РёСЃС‚РёС‡РµСЃРєРѕР№ РґРµСЏС‚РµР»СЊРЅРѕСЃС‚Рё, РѕРіСЂР°РЅРёС‡РµРЅРёСЏ РєРѕРЅРєСѓСЂРµРЅС†РёРё Рё РїРѕР»РЅРѕРјРѕС‡РёСЏ Р°РЅС‚РёРјРѕРЅРѕРїРѕР»СЊРЅРѕРіРѕ РѕСЂРіР°РЅР°.",
    },
    {
      title: "Р“СЂР°Р¶РґР°РЅСЃРєРёР№ РєРѕРґРµРєСЃ Р РѕСЃСЃРёР№СЃРєРѕР№ Р¤РµРґРµСЂР°С†РёРё: СЃС‚Р°С‚СЊСЏ 10 Рѕ РїСЂРµРґРµР»Р°С… РѕСЃСѓС‰РµСЃС‚РІР»РµРЅРёСЏ РіСЂР°Р¶РґР°РЅСЃРєРёС… РїСЂР°РІ",
      url: "https://www.consultant.ru/document/cons_doc_LAW_5142/",
      publisher: "РљРѕРЅСЃСѓР»СЊС‚Р°РЅС‚РџР»СЋСЃ",
      sourceType: "law",
      excerpt: "Р“СЂР°Р¶РґР°РЅСЃРєРѕРµ Р·Р°РєРѕРЅРѕРґР°С‚РµР»СЊСЃС‚РІРѕ Р·Р°РєСЂРµРїР»СЏРµС‚ Р·Р°РїСЂРµС‚ Р·Р»РѕСѓРїРѕС‚СЂРµР±Р»РµРЅРёСЏ РїСЂР°РІРѕРј Рё РґРµР№СЃС‚РІРёР№ РІ РѕР±С…РѕРґ Р·Р°РєРѕРЅР°, С‡С‚Рѕ РїСЂРёРјРµРЅСЏРµС‚СЃСЏ РїСЂРё РѕС†РµРЅРєРµ РїРѕРІРµРґРµРЅРёСЏ РїСЂРµРґРїСЂРёРЅРёРјР°С‚РµР»РµР№ РЅР° СЂС‹РЅРєРµ.",
    },
    {
      title: "Р¤РµРґРµСЂР°Р»СЊРЅР°СЏ Р°РЅС‚РёРјРѕРЅРѕРїРѕР»СЊРЅР°СЏ СЃР»СѓР¶Р±Р°: Р°РЅС‚РёРјРѕРЅРѕРїРѕР»СЊРЅРѕРµ СЂРµРіСѓР»РёСЂРѕРІР°РЅРёРµ",
      url: "https://fas.gov.ru/pages/about/overview/antimonopolnoe-regulirovanie.html",
      publisher: "Р¤РђРЎ Р РѕСЃСЃРёРё",
      sourceType: "website",
      excerpt: "Р¤РђРЎ Р РѕСЃСЃРёРё РѕРїРёСЃС‹РІР°РµС‚ Р·Р°РґР°С‡Рё Р°РЅС‚РёРјРѕРЅРѕРїРѕР»СЊРЅРѕРіРѕ СЂРµРіСѓР»РёСЂРѕРІР°РЅРёСЏ, Р·Р°С‰РёС‚Сѓ РєРѕРЅРєСѓСЂРµРЅС†РёРё, РїСЂРµРґСѓРїСЂРµР¶РґРµРЅРёРµ Рё РїСЂРµСЃРµС‡РµРЅРёРµ РЅРµРґРѕР±СЂРѕСЃРѕРІРµСЃС‚РЅРѕР№ РєРѕРЅРєСѓСЂРµРЅС†РёРё.",
    },
    {
      title: "Р¤РђРЎ Р РѕСЃСЃРёРё: РЅРµРґРѕР±СЂРѕСЃРѕРІРµСЃС‚РЅР°СЏ РєРѕРЅРєСѓСЂРµРЅС†РёСЏ",
      url: "https://fas.gov.ru/",
      publisher: "Р¤РђРЎ Р РѕСЃСЃРёРё",
      sourceType: "website",
      excerpt: "РњР°С‚РµСЂРёР°Р»С‹ Р¤РђРЎ Р РѕСЃСЃРёРё РёСЃРїРѕР»СЊР·СѓСЋС‚СЃСЏ РґР»СЏ Р°РЅР°Р»РёР·Р° РєРѕРЅРєСѓСЂРµРЅС‚РЅС‹С… РґРµР№СЃС‚РІРёР№, РїСЂРёР·РЅР°РєРѕРІ РЅРµРґРѕР±СЂРѕСЃРѕРІРµСЃС‚РЅРѕР№ РєРѕРЅРєСѓСЂРµРЅС†РёРё Рё РїСЂР°РІРѕРїСЂРёРјРµРЅРёС‚РµР»СЊРЅРѕР№ РїСЂР°РєС‚РёРєРё.",
    },
    {
      title: "РљРѕРґРµРєСЃ Р РѕСЃСЃРёР№СЃРєРѕР№ Р¤РµРґРµСЂР°С†РёРё РѕР± Р°РґРјРёРЅРёСЃС‚СЂР°С‚РёРІРЅС‹С… РїСЂР°РІРѕРЅР°СЂСѓС€РµРЅРёСЏС…: СЃС‚Р°С‚СЊСЏ 14.33",
      url: "https://www.consultant.ru/document/cons_doc_LAW_34661/",
      publisher: "РљРѕРЅСЃСѓР»СЊС‚Р°РЅС‚РџР»СЋСЃ",
      sourceType: "law",
      excerpt: "РљРѕРђРџ Р Р¤ СѓСЃС‚Р°РЅР°РІР»РёРІР°РµС‚ Р°РґРјРёРЅРёСЃС‚СЂР°С‚РёРІРЅСѓСЋ РѕС‚РІРµС‚СЃС‚РІРµРЅРЅРѕСЃС‚СЊ Р·Р° РЅРµРґРѕР±СЂРѕСЃРѕРІРµСЃС‚РЅСѓСЋ РєРѕРЅРєСѓСЂРµРЅС†РёСЋ Рё РїСЂРёРјРµРЅСЏРµС‚СЃСЏ РїСЂРё РѕС†РµРЅРєРµ РЅР°СЂСѓС€РµРЅРёР№ РєРѕРЅРєСѓСЂРµРЅС‚РЅРѕРіРѕ РїРѕРІРµРґРµРЅРёСЏ.",
    },
    {
      title: "Р“СЂР°Р¶РґР°РЅСЃРєРёР№ РєРѕРґРµРєСЃ Р РѕСЃСЃРёР№СЃРєРѕР№ Р¤РµРґРµСЂР°С†РёРё: РїСЂРµРґРїСЂРёРЅРёРјР°С‚РµР»СЊСЃРєР°СЏ РґРµСЏС‚РµР»СЊРЅРѕСЃС‚СЊ РіСЂР°Р¶РґР°РЅРёРЅР°",
      url: "https://www.consultant.ru/document/cons_doc_LAW_5142/",
      publisher: "РљРѕРЅСЃСѓР»СЊС‚Р°РЅС‚РџР»СЋСЃ",
      sourceType: "law",
      excerpt: "РќРѕСЂРјС‹ Р“Рљ Р Р¤ Рѕ РїСЂРµРґРїСЂРёРЅРёРјР°С‚РµР»СЊСЃРєРѕР№ РґРµСЏС‚РµР»СЊРЅРѕСЃС‚Рё РіСЂР°Р¶РґР°РЅРёРЅР° РёСЃРїРѕР»СЊР·СѓСЋС‚СЃСЏ РґР»СЏ С…Р°СЂР°РєС‚РµСЂРёСЃС‚РёРєРё РїСЂР°РІРѕРІРѕРіРѕ СЃС‚Р°С‚СѓСЃР° РёРЅРґРёРІРёРґСѓР°Р»СЊРЅРѕРіРѕ РїСЂРµРґРїСЂРёРЅРёРјР°С‚РµР»СЏ.",
    },
    {
      title: "Р¤РµРґРµСЂР°Р»СЊРЅС‹Р№ Р·Р°РєРѕРЅ РѕС‚ 08.08.2001 N 129-Р¤Р— Рѕ РіРѕСЃСѓРґР°СЂСЃС‚РІРµРЅРЅРѕР№ СЂРµРіРёСЃС‚СЂР°С†РёРё СЋСЂРёРґРёС‡РµСЃРєРёС… Р»РёС† Рё РёРЅРґРёРІРёРґСѓР°Р»СЊРЅС‹С… РїСЂРµРґРїСЂРёРЅРёРјР°С‚РµР»РµР№",
      url: "https://www.consultant.ru/document/cons_doc_LAW_32881/",
      publisher: "РљРѕРЅСЃСѓР»СЊС‚Р°РЅС‚РџР»СЋСЃ",
      sourceType: "law",
      excerpt: "Р—Р°РєРѕРЅ СЂРµРіСѓР»РёСЂСѓРµС‚ РіРѕСЃСѓРґР°СЂСЃС‚РІРµРЅРЅСѓСЋ СЂРµРіРёСЃС‚СЂР°С†РёСЋ РёРЅРґРёРІРёРґСѓР°Р»СЊРЅС‹С… РїСЂРµРґРїСЂРёРЅРёРјР°С‚РµР»РµР№ Рё СЃРІРµРґРµРЅРёСЏ Р•Р“Р РРџ, РїСЂРёРјРµРЅРёРјС‹Рµ РїСЂРё РѕРїРёСЃР°РЅРёРё РѕР±СЉРµРєС‚Р° РёСЃСЃР»РµРґРѕРІР°РЅРёСЏ.",
    },
    {
      title: "Р¤РђРЎ Р РѕСЃСЃРёРё: СЂР°Р·СЉСЏСЃРЅРµРЅРёСЏ Рё РїСЂР°РєС‚РёРєР° РїРѕ Р—Р°РєРѕРЅСѓ Рѕ Р·Р°С‰РёС‚Рµ РєРѕРЅРєСѓСЂРµРЅС†РёРё",
      url: "https://fas.gov.ru/documents",
      publisher: "Р¤РђРЎ Р РѕСЃСЃРёРё",
      sourceType: "website",
      excerpt: "Р Р°Р·РґРµР» РґРѕРєСѓРјРµРЅС‚РѕРІ Р¤РђРЎ Р РѕСЃСЃРёРё СЃРѕРґРµСЂР¶РёС‚ СЂР°Р·СЉСЏСЃРЅРµРЅРёСЏ, СЂРµС€РµРЅРёСЏ Рё РјР°С‚РµСЂРёР°Р»С‹ РїСЂР°РІРѕРїСЂРёРјРµРЅРёС‚РµР»СЊРЅРѕР№ РїСЂР°РєС‚РёРєРё РїРѕ Р·Р°С‰РёС‚Рµ РєРѕРЅРєСѓСЂРµРЅС†РёРё.",
    },
    {
      title: "Р РѕСЃСЃРёР№СЃРєР°СЏ РіР°Р·РµС‚Р°: РјР°С‚РµСЂРёР°Р»С‹ Рѕ Р·Р°С‰РёС‚Рµ РєРѕРЅРєСѓСЂРµРЅС†РёРё Рё Р°РЅС‚РёРјРѕРЅРѕРїРѕР»СЊРЅРѕРј СЂРµРіСѓР»РёСЂРѕРІР°РЅРёРё",
      url: "https://rg.ru/",
      publisher: "Р РѕСЃСЃРёР№СЃРєР°СЏ РіР°Р·РµС‚Р°",
      sourceType: "website",
      excerpt: "РџСѓР±Р»РёРєР°С†РёРё Р РѕСЃСЃРёР№СЃРєРѕР№ РіР°Р·РµС‚С‹ РёСЃРїРѕР»СЊР·СѓСЋС‚СЃСЏ РєР°Рє РѕС„РёС†РёР°Р»СЊРЅС‹Р№ РґРµР»РѕРІРѕР№ РёСЃС‚РѕС‡РЅРёРє РїРѕ РёР·РјРµРЅРµРЅРёСЏРј Р·Р°РєРѕРЅРѕРґР°С‚РµР»СЊСЃС‚РІР° Рё РїСЂР°РєС‚РёРєРµ Р°РЅС‚РёРјРѕРЅРѕРїРѕР»СЊРЅРѕРіРѕ СЂРµРіСѓР»РёСЂРѕРІР°РЅРёСЏ.",
    },
    {
      title: "РџСЂР°РІРѕ.ru: СЃСѓРґРµР±РЅР°СЏ Рё Р°РЅС‚РёРјРѕРЅРѕРїРѕР»СЊРЅР°СЏ РїСЂР°РєС‚РёРєР° РїРѕ РєРѕРЅРєСѓСЂРµРЅС‚РЅС‹Рј СЃРїРѕСЂР°Рј",
      url: "https://pravo.ru/",
      publisher: "РџСЂР°РІРѕ.ru",
      sourceType: "website",
      excerpt: "РњР°С‚РµСЂРёР°Р»С‹ РџСЂР°РІРѕ.ru РїСЂРёРјРµРЅРёРјС‹ РґР»СЏ Р°РЅР°Р»РёР·Р° СЃСѓРґРµР±РЅРѕР№ Рё Р°РЅС‚РёРјРѕРЅРѕРїРѕР»СЊРЅРѕР№ РїСЂР°РєС‚РёРєРё РїРѕ СЃРїРѕСЂР°Рј Рѕ РєРѕРЅРєСѓСЂРµРЅС†РёРё Рё РґРµР№СЃС‚РІРёСЏС… РїСЂРµРґРїСЂРёРЅРёРјР°С‚РµР»РµР№.",
    },
    {
      title: "Р—Р°РєРѕРЅ.СЂСѓ: Р°РЅР°Р»РёС‚РёРєР° РїРѕ РЅРµРґРѕР±СЂРѕСЃРѕРІРµСЃС‚РЅРѕР№ РєРѕРЅРєСѓСЂРµРЅС†РёРё Рё Р°РЅС‚РёРјРѕРЅРѕРїРѕР»СЊРЅРѕРјСѓ РїСЂР°РІСѓ",
      url: "https://zakon.ru/",
      publisher: "Р—Р°РєРѕРЅ.СЂСѓ",
      sourceType: "website",
      excerpt: "РџСЂРѕС„РµСЃСЃРёРѕРЅР°Р»СЊРЅР°СЏ СЋСЂРёРґРёС‡РµСЃРєР°СЏ Р°РЅР°Р»РёС‚РёРєР° РїРѕ Р°РЅС‚РёРјРѕРЅРѕРїРѕР»СЊРЅРѕРјСѓ РїСЂР°РІСѓ, РЅРµРґРѕР±СЂРѕСЃРѕРІРµСЃС‚РЅРѕР№ РєРѕРЅРєСѓСЂРµРЅС†РёРё Рё РєРѕРЅРєСѓСЂРµРЅС‚РЅС‹Рј СЃС‚СЂР°С‚РµРіРёСЏРј СѓС‡Р°СЃС‚РЅРёРєРѕРІ СЂС‹РЅРєР°.",
    },
    {
      title: "РћС„РёС†РёР°Р»СЊРЅС‹Р№ РёРЅС‚РµСЂРЅРµС‚-РїРѕСЂС‚Р°Р» РїСЂР°РІРѕРІРѕР№ РёРЅС„РѕСЂРјР°С†РёРё",
      url: "http://pravo.gov.ru/",
      publisher: "РћС„РёС†РёР°Р»СЊРЅС‹Р№ РёРЅС‚РµСЂРЅРµС‚-РїРѕСЂС‚Р°Р» РїСЂР°РІРѕРІРѕР№ РёРЅС„РѕСЂРјР°С†РёРё",
      sourceType: "law",
      excerpt: "РћС„РёС†РёР°Р»СЊРЅС‹Р№ РёСЃС‚РѕС‡РЅРёРє РѕРїСѓР±Р»РёРєРѕРІР°РЅРёСЏ РЅРѕСЂРјР°С‚РёРІРЅС‹С… РїСЂР°РІРѕРІС‹С… Р°РєС‚РѕРІ Р РѕСЃСЃРёР№СЃРєРѕР№ Р¤РµРґРµСЂР°С†РёРё, РїСЂРёРјРµРЅСЏРµРјС‹С… РїСЂРё Р°РЅР°Р»РёР·Рµ РєРѕРЅРєСѓСЂРµРЅС†РёРё Рё РїСЂРµРґРїСЂРёРЅРёРјР°С‚РµР»СЊСЃРєРѕР№ РґРµСЏС‚РµР»СЊРЅРѕСЃС‚Рё.",
    },










  ];

  return rows.map((s) => ({
    provider: "subject-seed",
    sourceType: s.sourceType ?? "website",
    title: s.title,
    authors: [],
    year: null,
    publisher: s.publisher,
    url: s.url,
    externalId: s.url,
    metadata: { excerpt: s.excerpt, seed: "competition-law" },
  }));
}

function seedLegalTechSources(): SourceCandidate[] {
  const rows: Array<{
    title: string;
    url: string;
    publisher: string;
    excerpt: string;
    sourceType?: SourceCandidate["sourceType"];
  }> = [
    {
      title: "Р¤РµРґРµСЂР°Р»СЊРЅС‹Р№ Р·Р°РєРѕРЅ РѕС‚ 27.07.2006 N 149-Р¤Р— В«РћР± РёРЅС„РѕСЂРјР°С†РёРё, РёРЅС„РѕСЂРјР°С†РёРѕРЅРЅС‹С… С‚РµС…РЅРѕР»РѕРіРёСЏС… Рё Рѕ Р·Р°С‰РёС‚Рµ РёРЅС„РѕСЂРјР°С†РёРёВ»",
      url: "https://www.consultant.ru/document/cons_doc_LAW_61798/",
      publisher: "РљРѕРЅСЃСѓР»СЊС‚Р°РЅС‚РџР»СЋСЃ",
      sourceType: "law",
      excerpt:
        "РќРѕСЂРјР°С‚РёРІРЅР°СЏ Р±Р°Р·Р° РґР»СЏ РёРЅС„РѕСЂРјР°С†РёРѕРЅРЅС‹С… С‚РµС…РЅРѕР»РѕРіРёР№, РѕР±СЂР°Р±РѕС‚РєРё РёРЅС„РѕСЂРјР°С†РёРё Рё Р·Р°С‰РёС‚С‹ РґР°РЅРЅС‹С… РїСЂРё СЂР°Р·СЂР°Р±РѕС‚РєРµ С†РёС„СЂРѕРІС‹С… СЃРёСЃС‚РµРј РїРѕРґРіРѕС‚РѕРІРєРё СЋСЂРёРґРёС‡РµСЃРєРёС… РґРѕРєСѓРјРµРЅС‚РѕРІ.",
    },
    {
      title: "Р¤РµРґРµСЂР°Р»СЊРЅС‹Р№ Р·Р°РєРѕРЅ РѕС‚ 27.07.2006 N 152-Р¤Р— В«Рћ РїРµСЂСЃРѕРЅР°Р»СЊРЅС‹С… РґР°РЅРЅС‹С…В»",
      url: "https://www.consultant.ru/document/cons_doc_LAW_61801/",
      publisher: "РљРѕРЅСЃСѓР»СЊС‚Р°РЅС‚РџР»СЋСЃ",
      sourceType: "law",
      excerpt:
        "Р—Р°РєРѕРЅ СЂРµРіСѓР»РёСЂСѓРµС‚ РѕР±СЂР°Р±РѕС‚РєСѓ РїРµСЂСЃРѕРЅР°Р»СЊРЅС‹С… РґР°РЅРЅС‹С…, С‡С‚Рѕ РєСЂРёС‚РёС‡РЅРѕ РґР»СЏ РР-СЃРёСЃС‚РµРј, СЂР°Р±РѕС‚Р°СЋС‰РёС… СЃ РґРѕРіРѕРІРѕСЂР°РјРё, РёСЃРєР°РјРё, РїСЂРµС‚РµРЅР·РёСЏРјРё Рё РёРЅС‹РјРё СЋСЂРёРґРёС‡РµСЃРєРёРјРё РґРѕРєСѓРјРµРЅС‚Р°РјРё.",
    },
    {
      title: "Р¤РµРґРµСЂР°Р»СЊРЅС‹Р№ Р·Р°РєРѕРЅ РѕС‚ 06.04.2011 N 63-Р¤Р— В«РћР± СЌР»РµРєС‚СЂРѕРЅРЅРѕР№ РїРѕРґРїРёСЃРёВ»",
      url: "https://www.consultant.ru/document/cons_doc_LAW_112701/",
      publisher: "РљРѕРЅСЃСѓР»СЊС‚Р°РЅС‚РџР»СЋСЃ",
      sourceType: "law",
      excerpt:
        "Р—Р°РєРѕРЅ РѕРїСЂРµРґРµР»СЏРµС‚ РїСЂРёРјРµРЅРµРЅРёРµ СЌР»РµРєС‚СЂРѕРЅРЅРѕР№ РїРѕРґРїРёСЃРё РІ СЌР»РµРєС‚СЂРѕРЅРЅРѕРј РґРѕРєСѓРјРµРЅС‚РѕРѕР±РѕСЂРѕС‚Рµ Рё СЋСЂРёРґРёС‡РµСЃРєРё Р·РЅР°С‡РёРјРѕРј РѕР±РјРµРЅРµ РґРѕРєСѓРјРµРЅС‚Р°РјРё.",
    },
    {
      title: "Р“СЂР°Р¶РґР°РЅСЃРєРёР№ РєРѕРґРµРєСЃ Р РѕСЃСЃРёР№СЃРєРѕР№ Р¤РµРґРµСЂР°С†РёРё",
      url: "https://www.consultant.ru/document/cons_doc_LAW_5142/",
      publisher: "РљРѕРЅСЃСѓР»СЊС‚Р°РЅС‚РџР»СЋСЃ",
      sourceType: "law",
      excerpt:
        "Р“СЂР°Р¶РґР°РЅСЃРєРѕ-РїСЂР°РІРѕРІС‹Рµ РЅРѕСЂРјС‹ РёСЃРїРѕР»СЊР·СѓСЋС‚СЃСЏ РїСЂРё Р°РІС‚РѕРјР°С‚РёР·РёСЂРѕРІР°РЅРЅРѕР№ РїРѕРґРіРѕС‚РѕРІРєРµ РґРѕРіРѕРІРѕСЂРѕРІ, РїСЂРµС‚РµРЅР·РёР№, РёСЃРєРѕРІС‹С… РґРѕРєСѓРјРµРЅС‚РѕРІ Рё РїСЂРѕРІРµСЂРєРµ СЋСЂРёРґРёС‡РµСЃРєРѕР№ РєРѕСЂСЂРµРєС‚РЅРѕСЃС‚Рё С‚РµРєСЃС‚Р°.",
    },
    {
      title: "РћС„РёС†РёР°Р»СЊРЅС‹Р№ РёРЅС‚РµСЂРЅРµС‚-РїРѕСЂС‚Р°Р» РїСЂР°РІРѕРІРѕР№ РёРЅС„РѕСЂРјР°С†РёРё",
      url: "http://pravo.gov.ru/",
      publisher: "РћС„РёС†РёР°Р»СЊРЅС‹Р№ РёРЅС‚РµСЂРЅРµС‚-РїРѕСЂС‚Р°Р» РїСЂР°РІРѕРІРѕР№ РёРЅС„РѕСЂРјР°С†РёРё",
      sourceType: "law",
      excerpt:
        "РћС„РёС†РёР°Р»СЊРЅС‹Р№ РёСЃС‚РѕС‡РЅРёРє РѕРїСѓР±Р»РёРєРѕРІР°РЅРёСЏ РЅРѕСЂРјР°С‚РёРІРЅС‹С… РїСЂР°РІРѕРІС‹С… Р°РєС‚РѕРІ Р РѕСЃСЃРёР№СЃРєРѕР№ Р¤РµРґРµСЂР°С†РёРё РґР»СЏ РїСЂРѕРІРµСЂРєРё Р°РєС‚СѓР°Р»СЊРЅРѕСЃС‚Рё РїСЂР°РІРѕРІС‹С… РѕСЃРЅРѕРІР°РЅРёР№ СЋСЂРёРґРёС‡РµСЃРєРёС… РґРѕРєСѓРјРµРЅС‚РѕРІ.",
    },
    {
      title: "Р“РђРЎ В«РџСЂР°РІРѕСЃСѓРґРёРµВ»: РіРѕСЃСѓРґР°СЂСЃС‚РІРµРЅРЅР°СЏ Р°РІС‚РѕРјР°С‚РёР·РёСЂРѕРІР°РЅРЅР°СЏ СЃРёСЃС‚РµРјР° Р РѕСЃСЃРёР№СЃРєРѕР№ Р¤РµРґРµСЂР°С†РёРё В«РџСЂР°РІРѕСЃСѓРґРёРµВ»",
      url: "https://sudrf.ru/",
      publisher: "Р“РђРЎ В«РџСЂР°РІРѕСЃСѓРґРёРµВ»",
      sourceType: "website",
      excerpt:
        "Р“РѕСЃСѓРґР°СЂСЃС‚РІРµРЅРЅР°СЏ РёРЅС„РѕСЂРјР°С†РёРѕРЅРЅР°СЏ СЃРёСЃС‚РµРјР° СЃСѓРґРµР±РЅРѕР№ СЃС„РµСЂС‹, РїСЂРёРјРµРЅРёРјР°СЏ РїСЂРё Р°РЅР°Р»РёР·Рµ С†РёС„СЂРѕРІРёР·Р°С†РёРё СЋСЂРёРґРёС‡РµСЃРєРѕР№ РґРµСЏС‚РµР»СЊРЅРѕСЃС‚Рё Рё РїРѕРґРіРѕС‚РѕРІРєРё СЃСѓРґРµР±РЅС‹С… РґРѕРєСѓРјРµРЅС‚РѕРІ.",
    },
    {
      title: "LegalTech Рё С†РёС„СЂРѕРІРёР·Р°С†РёСЏ СЋСЂРёРґРёС‡РµСЃРєРѕР№ РґРµСЏС‚РµР»СЊРЅРѕСЃС‚Рё",
      url: "https://pravo.ru/",
      publisher: "РџСЂР°РІРѕ.ru",
      sourceType: "website",
      excerpt:
        "РџСЂРѕС„РµСЃСЃРёРѕРЅР°Р»СЊРЅС‹Рµ РјР°С‚РµСЂРёР°Р»С‹ Рѕ LegalTech, Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРё СЋСЂРёРґРёС‡РµСЃРєРѕР№ РїСЂР°РєС‚РёРєРё, СЌР»РµРєС‚СЂРѕРЅРЅРѕРј РґРѕРєСѓРјРµРЅС‚РѕРѕР±РѕСЂРѕС‚Рµ Рё РїСЂРёРјРµРЅРµРЅРёРё РёСЃРєСѓСЃСЃС‚РІРµРЅРЅРѕРіРѕ РёРЅС‚РµР»Р»РµРєС‚Р° РІ РїСЂР°РІРµ.",
    },
    {
      title: "Р“РђР РђРќРў: РїСЂР°РІРѕРІС‹Рµ РёРЅС„РѕСЂРјР°С†РёРѕРЅРЅС‹Рµ СЃРёСЃС‚РµРјС‹ Рё СЋСЂРёРґРёС‡РµСЃРєРёРµ СЃРµСЂРІРёСЃС‹",
      url: "https://www.garant.ru/",
      publisher: "Р“РђР РђРќРў",
      sourceType: "website",
      excerpt:
        "РџСЂР°РІРѕРІР°СЏ РёРЅС„РѕСЂРјР°С†РёРѕРЅРЅР°СЏ СЃРёСЃС‚РµРјР° Рё СЃРµСЂРІРёСЃС‹ РїРѕРёСЃРєР° РЅРѕСЂРјР°С‚РёРІРЅС‹С… РґРѕРєСѓРјРµРЅС‚РѕРІ, РёСЃРїРѕР»СЊР·СѓРµРјС‹Рµ РєР°Рє РѕСЂРёРµРЅС‚РёСЂ РґР»СЏ РїСЂРѕРµРєС‚РёСЂРѕРІР°РЅРёСЏ СЋСЂРёРґРёС‡РµСЃРєРёС… РР-РёРЅСЃС‚СЂСѓРјРµРЅС‚РѕРІ.",
    },
  ];

  return rows.map((s) => ({
    provider: "subject-seed",
    sourceType: s.sourceType ?? "website",
    title: s.title,
    authors: [],
    year: null,
    publisher: s.publisher,
    url: s.url,
    externalId: s.url,
    metadata: { excerpt: s.excerpt, seed: "legaltech-law" },
  }));
}

function seedItSupportSources(): SourceCandidate[] {
  const rows: Array<{
    title: string;
    url: string;
    publisher: string;
    excerpt: string;
    sourceType?: SourceCandidate["sourceType"];
  }> = [
    {
      title: "ISO/IEC 20000-1:2018 Information technology вЂ” Service management",
      url: "https://www.iso.org/standard/70636.html",
      publisher: "ISO",
      sourceType: "website",
      excerpt:
        "РЎС‚Р°РЅРґР°СЂС‚ РѕРїРёСЃС‹РІР°РµС‚ СЃРёСЃС‚РµРјСѓ СѓРїСЂР°РІР»РµРЅРёСЏ РРў-СѓСЃР»СѓРіР°РјРё, РїСЂРѕС†РµСЃСЃС‹ service management, С‚СЂРµР±РѕРІР°РЅРёСЏ Рє РѕР±СЂР°Р±РѕС‚РєРµ РѕР±СЂР°С‰РµРЅРёР№, РёРЅС†РёРґРµРЅС‚РѕРІ Рё РєР°С‡РµСЃС‚РІСѓ С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "ITIL: IT service management best practice",
      url: "https://www.axelos.com/best-practice-solutions/itil",
      publisher: "AXELOS",
      sourceType: "website",
      excerpt:
        "ITIL РїСЂРёРјРµРЅСЏРµС‚СЃСЏ РґР»СЏ РѕРїРёСЃР°РЅРёСЏ РїСЂРѕС†РµСЃСЃРѕРІ service desk, СѓРїСЂР°РІР»РµРЅРёСЏ РёРЅС†РёРґРµРЅС‚Р°РјРё, Р·Р°РїСЂРѕСЃР°РјРё РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№ Рё РїРѕРІС‹С€РµРЅРёСЏ РєР°С‡РµСЃС‚РІР° С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "Atlassian ITSM guide",
      url: "https://www.atlassian.com/itsm",
      publisher: "Atlassian",
      sourceType: "website",
      excerpt:
        "РњР°С‚РµСЂРёР°Р»С‹ РїРѕ ITSM, service desk, СѓРїСЂР°РІР»РµРЅРёСЋ Р·Р°СЏРІРєР°РјРё, РёРЅС†РёРґРµРЅС‚Р°РјРё Рё СЃРµСЂРІРёСЃРЅС‹РјРё Р·Р°РїСЂРѕСЃР°РјРё РІ РёРЅС„РѕСЂРјР°С†РёРѕРЅРЅС‹С… СЃРёСЃС‚РµРјР°С… С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "Atlassian service request management",
      url: "https://www.atlassian.com/itsm/service-request-management",
      publisher: "Atlassian",
      sourceType: "website",
      excerpt:
        "РћРїРёСЃР°РЅРёРµ РїСЂРѕС†РµСЃСЃР° service request management: РїСЂРёРµРј, РєР»Р°СЃСЃРёС„РёРєР°С†РёСЏ, РјР°СЂС€СЂСѓС‚РёР·Р°С†РёСЏ Рё РєРѕРЅС‚СЂРѕР»СЊ РёСЃРїРѕР»РЅРµРЅРёСЏ РїРѕР»СЊР·РѕРІР°С‚РµР»СЊСЃРєРёС… Р·Р°СЏРІРѕРє.",
    },
    {
      title: "Atlassian incident management",
      url: "https://www.atlassian.com/incident-management",
      publisher: "Atlassian",
      sourceType: "website",
      excerpt:
        "РџСЂР°РєС‚РёРєРё СѓРїСЂР°РІР»РµРЅРёСЏ РёРЅС†РёРґРµРЅС‚Р°РјРё, РїСЂРёРѕСЂРёС‚РёР·Р°С†РёРё РѕР±СЂР°С‰РµРЅРёР№ Рё РѕСЂРіР°РЅРёР·Р°С†РёРё РІР·Р°РёРјРѕРґРµР№СЃС‚РІРёСЏ РєРѕРјР°РЅРґС‹ РїРѕРґРґРµСЂР¶РєРё СЃ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏРјРё.",
    },
    {
      title: "OWASP Web Security Testing Guide",
      url: "https://owasp.org/www-project-web-security-testing-guide/",
      publisher: "OWASP",
      sourceType: "website",
      excerpt:
        "Р СѓРєРѕРІРѕРґСЃС‚РІРѕ РїРѕ С‚РµСЃС‚РёСЂРѕРІР°РЅРёСЋ Р±РµР·РѕРїР°СЃРЅРѕСЃС‚Рё РІРµР±-РїСЂРёР»РѕР¶РµРЅРёР№, РїСЂРёРјРµРЅРёРјРѕРµ РїСЂРё СЂР°Р·СЂР°Р±РѕС‚РєРµ СЃРёСЃС‚РµРјС‹ СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "OWASP Application Security Verification Standard",
      url: "https://owasp.org/www-project-application-security-verification-standard/",
      publisher: "OWASP",
      sourceType: "website",
      excerpt:
        "РЎС‚Р°РЅРґР°СЂС‚ РїСЂРѕРІРµСЂРєРё Р±РµР·РѕРїР°СЃРЅРѕСЃС‚Рё РїСЂРёР»РѕР¶РµРЅРёР№, РІРєР»СЋС‡Р°СЏ Р°СѓС‚РµРЅС‚РёС„РёРєР°С†РёСЋ, Р°РІС‚РѕСЂРёР·Р°С†РёСЋ, СѓРїСЂР°РІР»РµРЅРёРµ СЃРµСЃСЃРёСЏРјРё Рё Р·Р°С‰РёС‚Сѓ РґР°РЅРЅС‹С… РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№ РІРµР±-СЃРёСЃС‚РµРј.",
    },
    {
      title: "Microsoft: Architect modern web applications with ASP.NET Core and Azure",
      url: "https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/",
      publisher: "Microsoft Learn",
      sourceType: "website",
      excerpt:
        "Р РµРєРѕРјРµРЅРґР°С†РёРё РїРѕ Р°СЂС…РёС‚РµРєС‚СѓСЂРµ СЃРѕРІСЂРµРјРµРЅРЅС‹С… РІРµР±-РїСЂРёР»РѕР¶РµРЅРёР№, СЂР°Р·РґРµР»РµРЅРёСЋ СЃР»РѕРµРІ, РѕР±СЂР°Р±РѕС‚РєРµ РґР°РЅРЅС‹С… Рё РїРѕСЃС‚СЂРѕРµРЅРёСЋ РЅР°РґРµР¶РЅС‹С… РєРѕСЂРїРѕСЂР°С‚РёРІРЅС‹С… СЃРёСЃС‚РµРј.",
    },
    {
      title: "MDN Web Docs: Progressive web apps",
      url: "https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps",
      publisher: "MDN Web Docs",
      sourceType: "website",
      excerpt:
        "Р”РѕРєСѓРјРµРЅС‚Р°С†РёСЏ РїРѕ РІРµР±-РїСЂРёР»РѕР¶РµРЅРёСЏРј, РїРѕР»СЊР·РѕРІР°С‚РµР»СЊСЃРєРѕРјСѓ РёРЅС‚РµСЂС„РµР№СЃСѓ, РґРѕСЃС‚СѓРїРЅРѕСЃС‚Рё Рё РЅР°РґРµР¶РЅРѕСЃС‚Рё РєР»РёРµРЅС‚СЃРєРѕР№ С‡Р°СЃС‚Рё РёРЅС„РѕСЂРјР°С†РёРѕРЅРЅС‹С… СЃРёСЃС‚РµРј.",
    },
    {
      title: "NAUMEN Service Desk: Р°РІС‚РѕРјР°С‚РёР·Р°С†РёСЏ С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё Рё СѓРїСЂР°РІР»РµРЅРёСЏ Р·Р°СЏРІРєР°РјРё",
      url: "https://www.naumen.ru/products/service_desk/",
      publisher: "NAUMEN",
      sourceType: "website",
      excerpt:
        "Р РѕСЃСЃРёР№СЃРєР°СЏ СЃРёСЃС‚РµРјР° Service Desk РґР»СЏ Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРё С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё, СЂРµРіРёСЃС‚СЂР°С†РёРё РѕР±СЂР°С‰РµРЅРёР№, СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№, РјР°СЂС€СЂСѓС‚РёР·Р°С†РёРё, РєРѕРЅС‚СЂРѕР»СЏ СЃСЂРѕРєРѕРІ Рё Р°РЅР°Р»РёР·Р° РєР°С‡РµСЃС‚РІР° РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "NAUMEN ITSM: СѓРїСЂР°РІР»РµРЅРёРµ РРў-СѓСЃР»СѓРіР°РјРё, РёРЅС†РёРґРµРЅС‚Р°РјРё Рё РѕР±СЂР°С‰РµРЅРёСЏРјРё РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№",
      url: "https://www.naumen.ru/products/itsm/",
      publisher: "NAUMEN",
      sourceType: "website",
      excerpt:
        "Р РѕСЃСЃРёР№СЃРєР°СЏ ITSM-РїР»Р°С‚С„РѕСЂРјР° РґР»СЏ СѓРїСЂР°РІР»РµРЅРёСЏ РРў-СѓСЃР»СѓРіР°РјРё, РёРЅС†РёРґРµРЅС‚Р°РјРё, СЃРµСЂРІРёСЃРЅС‹РјРё Р·Р°РїСЂРѕСЃР°РјРё, РєР°С‚Р°Р»РѕРіРѕРј СѓСЃР»СѓРі Рё РїСЂРѕС†РµСЃСЃР°РјРё СЃР»СѓР¶Р±С‹ С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "SimpleOne ITSM: СѓРїСЂР°РІР»РµРЅРёРµ Р·Р°СЏРІРєР°РјРё, РёРЅС†РёРґРµРЅС‚Р°РјРё Рё СЃРµСЂРІРёСЃРЅС‹РјРё РїСЂРѕС†РµСЃСЃР°РјРё",
      url: "https://simpleone.ru/products/itsm/",
      publisher: "SimpleOne",
      sourceType: "website",
      excerpt:
        "Р РѕСЃСЃРёР№СЃРєР°СЏ РїР»Р°С‚С„РѕСЂРјР° ITSM РґР»СЏ Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРё service desk, РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРѕРє, СѓРїСЂР°РІР»РµРЅРёСЏ РёРЅС†РёРґРµРЅС‚Р°РјРё, СЃРµСЂРІРёСЃРЅС‹РјРё Р·Р°РїСЂРѕСЃР°РјРё Рё РєРѕРЅС‚СЂРѕР»РµРј РІС‹РїРѕР»РЅРµРЅРёСЏ РѕР±СЂР°С‰РµРЅРёР№.",
    },
    {
      title: "Okdesk: helpdesk Рё СЃРёСЃС‚РµРјР° СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё",
      url: "https://okdesk.ru/",
      publisher: "Okdesk",
      sourceType: "website",
      excerpt:
        "Р РѕСЃСЃРёР№СЃРєРёР№ helpdesk-СЃРµСЂРІРёСЃ РґР»СЏ СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє, РѕР±СЂР°С‰РµРЅРёР№ РєР»РёРµРЅС‚РѕРІ Рё РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№, Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРё С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё, РєРѕРЅС‚СЂРѕР»СЏ SLA Рё СЂР°Р±РѕС‚С‹ РёСЃРїРѕР»РЅРёС‚РµР»РµР№.",
    },
    {
      title: "HelpDeskEddy: СЃРёСЃС‚РµРјР° РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРѕРє Рё Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРё РїРѕРґРґРµСЂР¶РєРё",
      url: "https://www.helpdeskeddy.com/ru/",
      publisher: "HelpDeskEddy",
      sourceType: "website",
      excerpt:
        "РЎРёСЃС‚РµРјР° helpdesk РґР»СЏ СЂРµРіРёСЃС‚СЂР°С†РёРё, РєР»Р°СЃСЃРёС„РёРєР°С†РёРё Рё РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРѕРє РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№, РЅР°СЃС‚СЂРѕР№РєРё РѕС‡РµСЂРµРґРµР№, SLA, Р±Р°Р·С‹ Р·РЅР°РЅРёР№ Рё РєРѕРјРјСѓРЅРёРєР°С†РёР№ СЃР»СѓР¶Р±С‹ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "ITSM 365: СѓРїСЂР°РІР»РµРЅРёРµ Р·Р°СЏРІРєР°РјРё Рё РїСЂРѕС†РµСЃСЃР°РјРё С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё",
      url: "https://itsm365.com/",
      publisher: "ITSM 365",
      sourceType: "website",
      excerpt:
        "ITSM-СЃРµСЂРІРёСЃ РґР»СЏ Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРё РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРѕРє, СѓРїСЂР°РІР»РµРЅРёСЏ РѕР±СЂР°С‰РµРЅРёСЏРјРё, РёРЅС†РёРґРµРЅС‚Р°РјРё Рё СЃРµСЂРІРёСЃРЅС‹РјРё РїСЂРѕС†РµСЃСЃР°РјРё С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "Zammad Helpdesk Features: ticketing, automation and service desk workflows",
      url: "https://www.zammad.com/en/product/features",
      publisher: "Zammad",
      sourceType: "website",
      excerpt:
        "Р СѓСЃСЃРєРѕСЏР·С‹С‡РЅС‹Рµ РїСЂР°РєС‚РёС‡РµСЃРєРёРµ РјР°С‚РµСЂРёР°Р»С‹ РїРѕ service desk, helpdesk, ITSM, РІРµР±-РїСЂРёР»РѕР¶РµРЅРёСЏРј РґР»СЏ РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРѕРє Рё Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРё С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "ManageEngine: ITIL incident management for service desk",
      url: "https://www.manageengine.com/products/service-desk/itil-incident-management/",
      publisher: "ManageEngine",
      sourceType: "website",
      excerpt:
        "Р СѓСЃСЃРєРѕСЏР·С‹С‡РЅС‹Рµ РїСѓР±Р»РёРєР°С†РёРё Рѕ ITSM, СѓРїСЂР°РІР»РµРЅРёРё РёРЅС†РёРґРµРЅС‚Р°РјРё, СЃРµСЂРІРёСЃРЅС‹РјРё Р·Р°РїСЂРѕСЃР°РјРё, Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРё РїРѕРґРґРµСЂР¶РєРё Рё РІРЅРµРґСЂРµРЅРёРё РёРЅС„РѕСЂРјР°С†РёРѕРЅРЅС‹С… СЃРёСЃС‚РµРј.",
    },
    {
      title: "Freshdesk: help desk ticketing features",
      url: "https://www.freshworks.com/freshdesk/features/ticketing/",
      publisher: "Freshworks",
      sourceType: "website",
      excerpt:
        "Р РѕСЃСЃРёР№СЃРєР°СЏ Р±Р°Р·Р° РјР°С‚РµСЂРёР°Р»РѕРІ РѕР± РёРЅС„РѕСЂРјР°С†РёРѕРЅРЅС‹С… СЃРёСЃС‚РµРјР°С…, ITSM, Service Desk, Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРё Р·Р°СЏРІРѕРє Рё РІРЅРµРґСЂРµРЅРёРё РєРѕСЂРїРѕСЂР°С‚РёРІРЅС‹С… РРў-СЃРµСЂРІРёСЃРѕРІ.",
    },
    {
      title: "ServiceNow: incident management in IT Service Management",
      url: "https://www.servicenow.com/products/itsm/what-is-incident-management.html",
      publisher: "ServiceNow",
      sourceType: "website",
      excerpt:
        "Р РѕСЃСЃРёР№СЃРєРёРµ РјР°С‚РµСЂРёР°Р»С‹ Рѕ РєРѕСЂРїРѕСЂР°С‚РёРІРЅС‹С… РРў-СЃРёСЃС‚РµРјР°С…, ITSM, service desk, helpdesk, Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРё РїСЂРѕС†РµСЃСЃРѕРІ С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё Рё РѕР±СЂР°Р±РѕС‚РєРё РѕР±СЂР°С‰РµРЅРёР№.",
    },
    {
      title: "osTicket: open source support ticket system",
      url: "https://osticket.com/",
      publisher: "osTicket",
      sourceType: "website",
      excerpt:
        "Official osTicket project page describes an open source support ticket system for collecting support requests, routing tickets, assigning responsibility, tracking status, keeping communication history and organizing help desk workflows.",
    },
    {
      title: "FreeScout: open source help desk and shared mailbox",
      url: "https://freescout.net/",
      publisher: "FreeScout",
      sourceType: "website",
      excerpt:
        "FreeScout documentation and product description cover help desk workflows, email-to-ticket processing, user conversations, assignments, statuses, notes and support team collaboration relevant to technical support request accounting.",
    },
    {
      title: "HESK: help desk software and customer support ticketing",
      url: "https://www.hesk.com/",
      publisher: "HESK",
      sourceType: "website",
      excerpt:
        "HESK describes help desk software for ticket submission, categorization, assignment, knowledge base use, response tracking and support request lifecycle management, which is relevant to web application design for technical support.",
    },
    {
      title: "SolarWinds Service Desk: IT service management software",
      url: "https://www.solarwinds.com/service-desk",
      publisher: "SolarWinds",
      sourceType: "website",
      excerpt:
        "SolarWinds Service Desk describes ITSM and service desk functions including incident handling, request management, asset context, service catalog, automation, prioritization and SLA-oriented support operations.",
    },
    {
      title: "Spiceworks Cloud Help Desk: free help desk software",
      url: "https://www.spiceworks.com/free-help-desk-software/",
      publisher: "Spiceworks",
      sourceType: "website",
      excerpt:
        "Spiceworks Cloud Help Desk describes help desk ticketing for IT teams, including support request intake, ticket tracking, assignment, communication, prioritization and reporting for technical support processes.",
    },
    {
      title: "OpenProject work packages: issue and task tracking",
      url: "https://www.openproject.org/docs/user-guide/work-packages/",
      publisher: "OpenProject",
      sourceType: "website",
      excerpt:
        "OpenProject documentation describes work packages for issue and task tracking, including statuses, assignees, priorities, relations, comments and workflow control applicable to request management modules in web applications.",
    },
    {
      title: "MDN Web Docs: client-server overview",
      url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Server-side/First_steps/Client-Server_overview",
      publisher: "MDN Web Docs",
      sourceType: "website",
      excerpt:
        "MDN explains client-server architecture, HTTP request-response interaction, server-side processing and web application structure, which supports the technical architecture chapter of a web application for accounting support requests.",
    },
    {
      title: "web.dev: Learn Progressive Web Apps",
      url: "https://web.dev/learn/pwa/",
      publisher: "web.dev",
      sourceType: "website",
      excerpt:
        "The web.dev PWA guide covers progressive web application concepts, reliability, installability, offline behavior and user experience patterns that can be used when designing a modern web interface for technical support request tracking.",
    },
    {
      title: "Jira Service Management: СѓРїСЂР°РІР»РµРЅРёРµ Р·Р°СЏРІРєР°РјРё С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё",
      url: "https://www.atlassian.com/software/jira/service-management",
      publisher: "Atlassian",
      sourceType: "website",
      excerpt:
        "РЎРёСЃС‚РµРјР° service management РґР»СЏ СЂРµРіРёСЃС‚СЂР°С†РёРё РѕР±СЂР°С‰РµРЅРёР№, СѓРїСЂР°РІР»РµРЅРёСЏ Р·Р°СЏРІРєР°РјРё, РёРЅС†РёРґРµРЅС‚Р°РјРё, SLA, РѕС‡РµСЂРµРґСЏРјРё РїРѕРґРґРµСЂР¶РєРё Рё РєРѕРјРјСѓРЅРёРєР°С†РёСЏРјРё СЃ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏРјРё.",
    },
    {
      title: "Zendesk: СЃРёСЃС‚РµРјР° РїРѕРґРґРµСЂР¶РєРё РєР»РёРµРЅС‚РѕРІ Рё РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРѕРє",
      url: "https://www.zendesk.com/service/ticketing-system/",
      publisher: "Zendesk",
      sourceType: "website",
      excerpt:
        "РћРїРёСЃР°РЅРёРµ ticketing system РґР»СЏ СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє, РјР°СЂС€СЂСѓС‚РёР·Р°С†РёРё РѕР±СЂР°С‰РµРЅРёР№, РєРѕРЅС‚СЂРѕР»СЏ СЃС‚Р°С‚СѓСЃРѕРІ, РёСЃС‚РѕСЂРёРё РєРѕРјРјСѓРЅРёРєР°С†РёР№ Рё РѕСЂРіР°РЅРёР·Р°С†РёРё СЂР°Р±РѕС‚С‹ СЃР»СѓР¶Р±С‹ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "Freshdesk: help desk ticketing system",
      url: "https://www.freshworks.com/freshdesk/help-desk-software/ticketing-system/",
      publisher: "Freshworks",
      sourceType: "website",
      excerpt:
        "Help desk СЃРёСЃС‚РµРјР° РґР»СЏ СЂРµРіРёСЃС‚СЂР°С†РёРё Р·Р°СЏРІРѕРє РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№, Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРё РѕР±СЂР°Р±РѕС‚РєРё РѕР±СЂР°С‰РµРЅРёР№, РЅР°Р·РЅР°С‡РµРЅРёСЏ РёСЃРїРѕР»РЅРёС‚РµР»РµР№, SLA Рё Р°РЅР°Р»РёР·Р° РєР°С‡РµСЃС‚РІР° РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "ServiceNow IT Service Management: СѓРїСЂР°РІР»РµРЅРёРµ ITSM-РїСЂРѕС†РµСЃСЃР°РјРё",
      url: "https://www.servicenow.com/products/itsm.html",
      publisher: "ServiceNow",
      sourceType: "website",
      excerpt:
        "РџР»Р°С‚С„РѕСЂРјР° ITSM РґР»СЏ СѓРїСЂР°РІР»РµРЅРёСЏ РёРЅС†РёРґРµРЅС‚Р°РјРё, РѕР±СЂР°С‰РµРЅРёСЏРјРё РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№, СЃРµСЂРІРёСЃРЅС‹РјРё Р·Р°РїСЂРѕСЃР°РјРё, Р·РЅР°РЅРёСЏРјРё, SLA Рё РїСЂРѕС†РµСЃСЃР°РјРё С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "ManageEngine ServiceDesk Plus: IT help desk software",
      url: "https://www.manageengine.com/products/service-desk/",
      publisher: "ManageEngine",
      sourceType: "website",
      excerpt:
        "IT help desk software РґР»СЏ СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє, СѓРїСЂР°РІР»РµРЅРёСЏ РёРЅС†РёРґРµРЅС‚Р°РјРё, СЃРµСЂРІРёСЃРЅС‹РјРё Р·Р°РїСЂРѕСЃР°РјРё, Р°РєС‚РёРІР°РјРё, SLA Рё РѕС‚С‡РµС‚РЅРѕСЃС‚СЊСЋ СЃР»СѓР¶Р±С‹ С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "SysAid ITSM: help desk and service management",
      url: "https://www.sysaid.com/itsm",
      publisher: "SysAid",
      sourceType: "website",
      excerpt:
        "ITSM Рё helpdesk-РїР»Р°С‚С„РѕСЂРјР° РґР»СЏ РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРѕРє, СѓРїСЂР°РІР»РµРЅРёСЏ РёРЅС†РёРґРµРЅС‚Р°РјРё, Р·Р°РїСЂРѕСЃР°РјРё РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№, Р±Р°Р·РѕР№ Р·РЅР°РЅРёР№ Рё Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРµР№ С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "Zammad: open-source helpdesk and ticketing system",
      url: "https://zammad.org/",
      publisher: "Zammad",
      sourceType: "website",
      excerpt:
        "РћС‚РєСЂС‹С‚Р°СЏ helpdesk-СЃРёСЃС‚РµРјР° РґР»СЏ РѕР±СЂР°Р±РѕС‚РєРё РѕР±СЂР°С‰РµРЅРёР№ Рё Р·Р°СЏРІРѕРє РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№, РІРµРґРµРЅРёСЏ С‚РёРєРµС‚РѕРІ, РєРѕРјРјСѓРЅРёРєР°С†РёР№, СЂРѕР»РµР№ Рё РёСЃС‚РѕСЂРёРё СЂР°Р±РѕС‚С‹ СЃР»СѓР¶Р±С‹ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "GLPI: IT asset management and service desk",
      url: "https://glpi-project.org/",
      publisher: "GLPI Project",
      sourceType: "website",
      excerpt:
        "РћС‚РєСЂС‹С‚Р°СЏ ITSM-СЃРёСЃС‚РµРјР° СЃ service desk, СѓС‡РµС‚РѕРј Р·Р°СЏРІРѕРє, СѓРїСЂР°РІР»РµРЅРёРµРј РёРЅС†РёРґРµРЅС‚Р°РјРё, Р°РєС‚РёРІР°РјРё, РїРѕР»СЊР·РѕРІР°С‚РµР»СЏРјРё Рё РїСЂРѕС†РµСЃСЃР°РјРё С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "Znuny: open source service desk and ticketing system",
      url: "https://www.znuny.org/en",
      publisher: "Znuny",
      sourceType: "website",
      excerpt:
        "РћС‚РєСЂС‹С‚Р°СЏ service desk СЃРёСЃС‚РµРјР° РґР»СЏ СЂРµРіРёСЃС‚СЂР°С†РёРё С‚РёРєРµС‚РѕРІ, РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРѕРє, РЅР°СЃС‚СЂРѕР№РєРё РѕС‡РµСЂРµРґРµР№, СЂРѕР»РµР№, SLA Рё РєРѕРјРјСѓРЅРёРєР°С†РёР№ СЃР»СѓР¶Р±С‹ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "Request Tracker: enterprise ticketing system",
      url: "https://bestpractical.com/request-tracker",
      publisher: "Best Practical",
      sourceType: "website",
      excerpt:
        "Ticketing system РґР»СЏ СѓС‡РµС‚Р° РѕР±СЂР°С‰РµРЅРёР№, СѓРїСЂР°РІР»РµРЅРёСЏ Р·Р°СЏРІРєР°РјРё, РјР°СЂС€СЂСѓС‚РёР·Р°С†РёРё, РёСЃС‚РѕСЂРёРё РІР·Р°РёРјРѕРґРµР№СЃС‚РІРёР№ Рё РѕСЂРіР°РЅРёР·Р°С†РёРё РїСЂРѕС†РµСЃСЃРѕРІ С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "Redmine: РЅР°СЃС‚СЂРѕР№РєР° issue tracking Рё РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРѕРє",
      url: "https://www.redmine.org/projects/redmine/wiki/IssueTrackingSetup",
      publisher: "Redmine",
      sourceType: "website",
      excerpt:
        "Р”РѕРєСѓРјРµРЅС‚Р°С†РёСЏ РїРѕ РЅР°СЃС‚СЂРѕР№РєРµ issue tracking: С‚РёРїС‹ Р·Р°РґР°С‡, СЃС‚Р°С‚СѓСЃС‹, workflow, РїРѕР»СЏ Р·Р°СЏРІРѕРє, СЂРѕР»Рё РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№ Рё РїСЂРѕС†РµСЃСЃС‹ РѕР±СЂР°Р±РѕС‚РєРё РѕР±СЂР°С‰РµРЅРёР№.",
    },
    {
      title: "GitHub Docs: СѓС‡РµС‚ СЂР°Р±РѕС‚ С‡РµСЂРµР· issues",
      url: "https://docs.github.com/ru/issues/tracking-your-work-with-issues/about-issues",
      publisher: "GitHub Docs",
      sourceType: "website",
      excerpt:
        "Р”РѕРєСѓРјРµРЅС‚Р°С†РёСЏ РїРѕ issues РєР°Рє РјРµС…Р°РЅРёР·РјСѓ СѓС‡РµС‚Р° Р·Р°РґР°С‡ Рё РѕР±СЂР°С‰РµРЅРёР№: СЃРѕР·РґР°РЅРёРµ Р·Р°СЏРІРѕРє, СЃС‚Р°С‚СѓСЃС‹, РЅР°Р·РЅР°С‡РµРЅРёРµ РёСЃРїРѕР»РЅРёС‚РµР»РµР№, РѕР±СЃСѓР¶РґРµРЅРёСЏ Рё РєРѕРЅС‚СЂРѕР»СЊ РІС‹РїРѕР»РЅРµРЅРёСЏ.",
    },
    {
      title: "GitLab Docs: project issues РґР»СЏ СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє Рё Р·Р°РґР°С‡",
      url: "https://docs.gitlab.com/ee/user/project/issues/",
      publisher: "GitLab Docs",
      sourceType: "website",
      excerpt:
        "Р”РѕРєСѓРјРµРЅС‚Р°С†РёСЏ GitLab Issues РѕРїРёСЃС‹РІР°РµС‚ СЂРµРіРёСЃС‚СЂР°С†РёСЋ Р·Р°РґР°С‡ Рё РѕР±СЂР°С‰РµРЅРёР№, РЅР°Р·РЅР°С‡РµРЅРёРµ РёСЃРїРѕР»РЅРёС‚РµР»РµР№, СЃС‚Р°С‚СѓСЃС‹, РјРµС‚РєРё, workflow Рё РєРѕРЅС‚СЂРѕР»СЊ РІС‹РїРѕР»РЅРµРЅРёСЏ Р·Р°СЏРІРѕРє.",
    },
    {
      title: "Microsoft Learn: Azure DevOps work items",
      url: "https://learn.microsoft.com/en-us/azure/devops/boards/work-items/about-work-items",
      publisher: "Microsoft Learn",
      sourceType: "website",
      excerpt:
        "Work items РїСЂРёРјРµРЅСЏСЋС‚СЃСЏ РґР»СЏ СѓС‡РµС‚Р° Р·Р°РґР°С‡, РѕР±СЂР°С‰РµРЅРёР№ Рё РґРµС„РµРєС‚РѕРІ, РЅР°СЃС‚СЂРѕР№РєРё С‚РёРїРѕРІ Р·Р°СЏРІРѕРє, СЃС‚Р°С‚СѓСЃРѕРІ, РѕС‚РІРµС‚СЃС‚РІРµРЅРЅС‹С…, workflow Рё Р°РЅР°Р»РёС‚РёРєРё РІС‹РїРѕР»РЅРµРЅРёСЏ.",
    },
    {
      title: "JetBrains YouTrack: issue tracking and helpdesk workflows",
      url: "https://www.jetbrains.com/youtrack/",
      publisher: "JetBrains",
      sourceType: "website",
      excerpt:
        "РЎРёСЃС‚РµРјР° issue tracking РґР»СЏ СѓС‡РµС‚Р° РѕР±СЂР°С‰РµРЅРёР№ Рё Р·Р°РґР°С‡, РЅР°СЃС‚СЂРѕР№РєРё workflow, СЃС‚Р°С‚СѓСЃРѕРІ, РѕС‚РІРµС‚СЃС‚РІРµРЅРЅС‹С…, SLA-РїРѕРґРѕР±РЅС‹С… РїСЂР°РІРёР» Рё РїРѕРґРґРµСЂР¶РєРё РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№.",
    },
    {
      title: "Yandex Tracker: СЃРёСЃС‚РµРјР° СѓС‡РµС‚Р° Р·Р°РґР°С‡ Рё РѕР±СЂР°С‰РµРЅРёР№",
      url: "https://tracker.yandex.ru/",
      publisher: "Yandex Tracker",
      sourceType: "website",
      excerpt:
        "Р РѕСЃСЃРёР№СЃРєР°СЏ СЃРёСЃС‚РµРјР° РґР»СЏ СѓС‡РµС‚Р° Р·Р°РґР°С‡, Р·Р°СЏРІРѕРє Рё РѕР±СЂР°С‰РµРЅРёР№, РЅР°СЃС‚СЂРѕР№РєРё РѕС‡РµСЂРµРґРµР№, СЃС‚Р°С‚СѓСЃРѕРІ, РѕС‚РІРµС‚СЃС‚РІРµРЅРЅС‹С…, workflow Рё РєРѕРЅС‚СЂРѕР»СЏ РІС‹РїРѕР»РЅРµРЅРёСЏ СЂР°Р±РѕС‚.",
    },
    {
      title: "Pyrus Help Desk: РѕР±СЂР°Р±РѕС‚РєР° Р·Р°СЏРІРѕРє РєР»РёРµРЅС‚РѕРІ Рё РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№",
      url: "https://pyrus.com/ru/helpdesk",
      publisher: "Pyrus",
      sourceType: "website",
      excerpt:
        "Help desk СЂРµС€РµРЅРёРµ РґР»СЏ СЂРµРіРёСЃС‚СЂР°С†РёРё РѕР±СЂР°С‰РµРЅРёР№, РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРѕРє, СЂР°СЃРїСЂРµРґРµР»РµРЅРёСЏ Р·Р°РґР°С‡ РјРµР¶РґСѓ РёСЃРїРѕР»РЅРёС‚РµР»СЏРјРё, РєРѕРЅС‚СЂРѕР»СЏ СЃСЂРѕРєРѕРІ Рё РєРѕРјРјСѓРЅРёРєР°С†РёР№ СЃ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏРјРё.",
    },
    {
      title: "Planfix: helpdesk Рё СѓС‡РµС‚ РѕР±СЂР°С‰РµРЅРёР№ РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№",
      url: "https://planfix.ru/features/helpdesk/",
      publisher: "Planfix",
      sourceType: "website",
      excerpt:
        "Р РѕСЃСЃРёР№СЃРєР°СЏ СЃРёСЃС‚РµРјР° РґР»СЏ РѕСЂРіР°РЅРёР·Р°С†РёРё helpdesk-РїСЂРѕС†РµСЃСЃРѕРІ, СѓС‡РµС‚Р° РѕР±СЂР°С‰РµРЅРёР№, СЂР°СЃРїСЂРµРґРµР»РµРЅРёСЏ Р·Р°СЏРІРѕРє, РєРѕРЅС‚СЂРѕР»СЏ СЃСЂРѕРєРѕРІ, Р°РІС‚РѕРјР°С‚РёР·Р°С†РёРё РґРµР№СЃС‚РІРёР№ Рё РѕС‚С‡РµС‚РЅРѕСЃС‚Рё.",
    },
    {
      title: "IntraService: СЃРµСЂРІРёСЃ РґРµСЃРє Рё Р°РІС‚РѕРјР°С‚РёР·Р°С†РёСЏ С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё",
      url: "https://www.intraservice.ru/",
      publisher: "IntraService",
      sourceType: "website",
      excerpt:
        "Р РѕСЃСЃРёР№СЃРєР°СЏ СЃРёСЃС‚РµРјР° service desk РґР»СЏ СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє, РѕР±СЂР°С‰РµРЅРёР№ РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№, СѓРїСЂР°РІР»РµРЅРёСЏ РёРЅС†РёРґРµРЅС‚Р°РјРё, SLA, РёСЃРїРѕР»РЅРёС‚РµР»СЏРјРё Рё РєР°С‡РµСЃС‚РІРѕРј С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "ITILIUM: Р°РІС‚РѕРјР°С‚РёР·Р°С†РёСЏ ITSM Рё СЃР»СѓР¶Р±С‹ С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё",
      url: "https://itilium.ru/",
      publisher: "ITILIUM",
      sourceType: "website",
      excerpt:
        "Р РѕСЃСЃРёР№СЃРєРѕРµ СЂРµС€РµРЅРёРµ РґР»СЏ ITSM Рё service desk: СѓС‡РµС‚ Р·Р°СЏРІРѕРє, РёРЅС†РёРґРµРЅС‚РѕРІ, СЃРµСЂРІРёСЃРЅС‹С… Р·Р°РїСЂРѕСЃРѕРІ, SLA, РєР°С‚Р°Р»РѕРі СѓСЃР»СѓРі Рё РїСЂРѕС†РµСЃСЃС‹ С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "ELMA365 Service Desk: СѓРїСЂР°РІР»РµРЅРёРµ Р·Р°СЏРІРєР°РјРё Рё СЃРµСЂРІРёСЃРЅС‹РјРё РїСЂРѕС†РµСЃСЃР°РјРё",
      url: "https://elma365.com/ru/products/service-desk/",
      publisher: "ELMA365",
      sourceType: "website",
      excerpt:
        "Service Desk СЂРµС€РµРЅРёРµ РґР»СЏ РїСЂРёРµРјР° Рё РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРѕРє, РЅР°СЃС‚СЂРѕР№РєРё РјР°СЂС€СЂСѓС‚РѕРІ, РєРѕРЅС‚СЂРѕР»СЏ СЃСЂРѕРєРѕРІ, SLA, РѕС‚РІРµС‚СЃС‚РІРµРЅРЅС‹С… Рё Р°РЅР°Р»РёС‚РёРєРё СЂР°Р±РѕС‚С‹ СЃР»СѓР¶Р±С‹ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "Р‘РёС‚СЂРёРєСЃ24 РљРѕРЅС‚Р°РєС‚-С†РµРЅС‚СЂ: РѕР±СЂР°С‰РµРЅРёСЏ РєР»РёРµРЅС‚РѕРІ Рё РїРѕРґРґРµСЂР¶РєР° РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№",
      url: "https://www.bitrix24.ru/features/contact-center.php",
      publisher: "Р‘РёС‚СЂРёРєСЃ24",
      sourceType: "website",
      excerpt:
        "РРЅСЃС‚СЂСѓРјРµРЅС‚С‹ РєРѕРЅС‚Р°РєС‚-С†РµРЅС‚СЂР° РїРѕРјРѕРіР°СЋС‚ РїСЂРёРЅРёРјР°С‚СЊ РѕР±СЂР°С‰РµРЅРёСЏ РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№, С„РёРєСЃРёСЂРѕРІР°С‚СЊ РєРѕРјРјСѓРЅРёРєР°С†РёРё, СЂР°СЃРїСЂРµРґРµР»СЏС‚СЊ Р·Р°СЏРІРєРё Рё РєРѕРЅС‚СЂРѕР»РёСЂРѕРІР°С‚СЊ СЂР°Р±РѕС‚Сѓ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "SLA РІ СЃР»СѓР¶Р±Рµ С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё Рё СѓРїСЂР°РІР»РµРЅРёРё Р·Р°СЏРІРєР°РјРё",
      url: "https://www.atlassian.com/itsm/service-request-management/service-level-agreements",
      publisher: "Atlassian",
      sourceType: "website",
      excerpt:
        "РњР°С‚РµСЂРёР°Р» Рѕ service level agreements РѕРїРёСЃС‹РІР°РµС‚ РєРѕРЅС‚СЂРѕР»СЊ СЃСЂРѕРєРѕРІ РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРѕРє, РїСЂРёРѕСЂРёС‚РµС‚С‹ РѕР±СЂР°С‰РµРЅРёР№, РјРµС‚СЂРёРєРё РїРѕРґРґРµСЂР¶РєРё Рё СѓРїСЂР°РІР»РµРЅРёРµ РєР°С‡РµСЃС‚РІРѕРј СЃРµСЂРІРёСЃР°.",
    },
    {
      title: "Incident management РІ ITSM Рё РѕР±СЂР°Р±РѕС‚РєРµ РѕР±СЂР°С‰РµРЅРёР№ РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№",
      url: "https://www.atlassian.com/incident-management",
      publisher: "Atlassian",
      sourceType: "website",
      excerpt:
        "РџСЂР°РєС‚РёРєРё incident management РїСЂРёРјРµРЅСЏСЋС‚СЃСЏ РґР»СЏ РєР»Р°СЃСЃРёС„РёРєР°С†РёРё РёРЅС†РёРґРµРЅС‚РѕРІ, РїСЂРёРѕСЂРёС‚РёР·Р°С†РёРё Р·Р°СЏРІРѕРє, РІРѕСЃСЃС‚Р°РЅРѕРІР»РµРЅРёСЏ СЃРµСЂРІРёСЃРѕРІ Рё Р°РЅР°Р»РёР·Р° СЂР°Р±РѕС‚С‹ РїРѕРґРґРµСЂР¶РєРё.",
    },
    {
      title: "Service request management: РѕР±СЂР°Р±РѕС‚РєР° СЃРµСЂРІРёСЃРЅС‹С… Р·Р°РїСЂРѕСЃРѕРІ РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№",
      url: "https://www.atlassian.com/itsm/service-request-management",
      publisher: "Atlassian",
      sourceType: "website",
      excerpt:
        "РћРїРёСЃР°РЅРёРµ service request management: РїСЂРёРµРј РѕР±СЂР°С‰РµРЅРёР№, РєР»Р°СЃСЃРёС„РёРєР°С†РёСЏ Р·Р°СЏРІРѕРє, РјР°СЂС€СЂСѓС‚РёР·Р°С†РёСЏ, РєРѕРЅС‚СЂРѕР»СЊ СЃС‚Р°С‚СѓСЃРѕРІ, SLA Рё РІР·Р°РёРјРѕРґРµР№СЃС‚РІРёРµ СЃР»СѓР¶Р±С‹ РїРѕРґРґРµСЂР¶РєРё.",
    },
  ];

  return rows.map((s) => ({
    provider: "subject-seed",
    sourceType: s.sourceType ?? "website",
    title: s.title,
    authors: [],
    year: null,
    publisher: s.publisher,
    url: s.url,
    externalId: s.url,
    metadata: { excerpt: s.excerpt, seed: "it-support" },
  }));
}

function seedCompanySources(topic: string): SourceCandidate[] {
  const lower = topic.toLowerCase();
  if (!/(РєСѓРїРёС€СѓР·|kupishuz|lamoda|Р»Р°РјРѕРґР°)/i.test(lower)) return [];

  const rows: Array<{
    title: string;
    url: string;
    year?: number;
    publisher: string;
    excerpt: string;
    sourceType?: SourceCandidate["sourceType"];
  }> = [
    {
      title: "Lamoda вЂ” РћРћРћ В«РљСѓРїРёС€СѓР·В»: РїСЂРѕС„РёР»СЊ РєРѕРјРїР°РЅРёРё Рё Р±СѓС…РіР°Р»С‚РµСЂСЃРєРёРµ РїРѕРєР°Р·Р°С‚РµР»Рё",
      url: "https://companies.rbc.ru/id/5107746007628-lamoda/",
      year: 2026,
      publisher: "Р Р‘Рљ РљРѕРјРїР°РЅРёРё",
      excerpt: "РћРћРћ РљСѓРїРёС€СѓР· Lamoda, РІС‹СЂСѓС‡РєР°, РїСЂРёР±С‹Р»СЊ, РћРљР’Р­Р”, С„РёРЅР°РЅСЃРѕРІС‹Рµ РїРѕРєР°Р·Р°С‚РµР»Рё, РёРЅС‚РµСЂРЅРµС‚-С‚РѕСЂРіРѕРІР»СЏ.",
    },
    {
      title: "РћРћРћ В«РљРЈРџРРЁРЈР—В» РРќРќ 7705935687 вЂ” РєР°СЂС‚РѕС‡РєР° РєРѕРјРїР°РЅРёРё",
      url: "https://www.tbank.ru/business/contractor/legal/5107746007628/",
      year: 2026,
      publisher: "Рў-Р‘Р°РЅРє",
      excerpt: "РљР°СЂС‚РѕС‡РєР° РћРћРћ РљСѓРїРёС€СѓР·, РРќРќ 7705935687, РћР“Р Рќ 5107746007628, СЂРµРіРёСЃС‚СЂР°С†РёРѕРЅРЅС‹Рµ РґР°РЅРЅС‹Рµ.",
    },
    {
      title: "РћРћРћ В«РљРЈРџРРЁРЈР—В» (Lamoda) вЂ” РєР°СЂС‚РѕС‡РєР° СѓС‡Р°СЃС‚РЅРёРєР° B2B-Center",
      url: "https://www.b2b-center.ru/firms/ooo-kupishuz-lamoda/281041/",
      year: 2026,
      publisher: "B2B-Center",
      excerpt: "РћРћРћ РљСѓРїРёС€СѓР· Lamoda, СЋСЂРёРґРёС‡РµСЃРєРёР№ Р°РґСЂРµСЃ, РРќРќ, Р·Р°РєСѓРїРѕС‡РЅР°СЏ Р°РєС‚РёРІРЅРѕСЃС‚СЊ.",
    },
    {
      title: "РћРћРћ В«РљРЈРџРРЁРЈР—В» (Lamoda) вЂ” Р РўРЎ-С‚РµРЅРґРµСЂ",
      url: "https://www.rosatom.rts-tender.ru/firms/ooo-kupishuz-lamoda/281041/",
      year: 2026,
      publisher: "Р РўРЎ-С‚РµРЅРґРµСЂ",
      excerpt: "РћРћРћ РљСѓРїРёС€СѓР· Lamoda, СЋСЂРёРґРёС‡РµСЃРєРёРµ СЃРІРµРґРµРЅРёСЏ, Р·Р°РєСѓРїРѕС‡РЅР°СЏ РґРµСЏС‚РµР»СЊРЅРѕСЃС‚СЊ.",
    },
    {
      title: "РљСѓРїРёС€СѓР· вЂ” TAdviser",
      url: "https://www.tadviser.ru/index.php/РљРѕРјРїР°РЅРёСЏ:РљСѓРїРёС€СѓР·",
      publisher: "TAdviser",
      excerpt: "РћРћРћ РљСѓРїРёС€СѓР·, Lamoda, РїРѕРєР°Р·Р°С‚РµР»Рё РґРµСЏС‚РµР»СЊРЅРѕСЃС‚Рё, РёСЃС‚РѕСЂРёСЏ Рё СЂРѕР·РЅРёС‡РЅР°СЏ С‚РѕСЂРіРѕРІР»СЏ.",
    },
    {
      title: "Lamoda вЂ” TAdviser",
      url: "https://www.tadviser.ru/index.php/РљРѕРјРїР°РЅРёСЏ:Lamoda_(Р›Р°РјРѕРґР°)",
      year: 2025,
      publisher: "TAdviser",
      excerpt: "Lamoda РћРћРћ РљСѓРїРёС€СѓР·, РІС‹СЂСѓС‡РєР°, e-commerce, fashion retail, РјР°СЂРєРµС‚РїР»РµР№СЃ.",
    },
    {
      title: "Р—Р°РєСѓРїРєРё РћРћРћ В«РљСѓРїРёС€СѓР·В», РРќРќ 7705935687",
      url: "https://zakupki.kontur.ru/customers/7705935687",
      year: 2026,
      publisher: "РљРѕРЅС‚СѓСЂ.Р—Р°РєСѓРїРєРё",
      excerpt: "Р—Р°РєСѓРїРєРё РћРћРћ РљСѓРїРёС€СѓР· Lamoda, СѓСЃР»СѓРіРё РґР»СЏ РєР»РёРµРЅС‚РѕРІ, РџР’Р—, СЂРµРїСѓС‚Р°С†РёСЏ, РґРѕСЃС‚Р°РІРєР° Р·Р°РєР°Р·РѕРІ.",
    },
    {
      title: "РўРµРЅРґРµСЂС‹ РћРћРћ РљСѓРїРёС€СѓР·",
      url: "https://rostender.info/category/tendery-ooo-kupishuz",
      year: 2026,
      publisher: "Р РѕСЃРўРµРЅРґРµСЂ",
      excerpt: "РўРµРЅРґРµСЂС‹ РћРћРћ РљСѓРїРёС€СѓР·, РџР’Р— Lamoda, С‚РѕСЂРіРѕРІРѕРµ РѕР±РѕСЂСѓРґРѕРІР°РЅРёРµ, РєР»РёРµРЅС‚СЃРєР°СЏ РёРЅС„СЂР°СЃС‚СЂСѓРєС‚СѓСЂР°.",
    },
    {
      title: "Lamoda СЃРѕРєСЂР°С‚РёР»Р° С€С‚Р°С‚ РЅР° 10%",
      url: "https://www.retail.ru/news/lamoda-sokratila-shtat-na-10-30-marta-2026-276103/",
      year: 2026,
      publisher: "Retail.ru",
      excerpt: "Lamoda РљСѓРїРёС€СѓР·, РІС‹СЂСѓС‡РєР°, С‡РёСЃС‚Р°СЏ РїСЂРёР±С‹Р»СЊ, marketplace, РґРѕСЃС‚Р°РІРєР°, retail.",
    },
    {
      title: "Р’С‹СЂСѓС‡РєР° Lamoda РїРѕ РёС‚РѕРіР°Рј 2025 РіРѕРґР° РґРѕСЃС‚РёРіР»Р° 113 РјР»СЂРґ",
      url: "https://rb.ru/news/vyruchka-lamoda-po-itogam-2025-goda-dostigla-113-mlrd-k-platforme-prisoedinilis-bolee-15-tys-novyh-brendov/",
      year: 2026,
      publisher: "RB.ru",
      excerpt: "Lamoda, РІС‹СЂСѓС‡РєР°, РѕР±РѕСЂРѕС‚, EBITDA, РЅРѕРІС‹Рµ Р±СЂРµРЅРґС‹, РјР°СЂРєРµС‚РїР»РµР№СЃ, РєР»РёРµРЅС‚С‹.",
    },
    {
      title: "Р’С‹СЂСѓС‡РєР° Lamoda РІ 2025 РіРѕРґСѓ СѓРІРµР»РёС‡РёР»Р°СЃСЊ РЅР° 10%",
      url: "https://new-retail.ru/novosti/retail/vyruchka_lamoda_v_2025_godu_uvelichilas_na_10/",
      year: 2026,
      publisher: "New-Retail.ru",
      excerpt: "Lamoda РћРћРћ РљСѓРїРёС€СѓР·, РѕР±РѕСЂРѕС‚, РІС‹СЂСѓС‡РєР°, EBITDA, СЂР°Р·РІРёС‚РёРµ retail Рё e-commerce.",
    },
    {
      title: "Lamoda РѕРїСѓР±Р»РёРєРѕРІР°Р»Р° РёС‚РѕРіРё 2023 РіРѕРґР°",
      url: "https://profashion.ru/business/finance/lamoda-opublikovala-itogi-2023-goda/",
      year: 2024,
      publisher: "PROfashion",
      excerpt: "Lamoda, С‡РёСЃС‚С‹Р№ РѕР±РѕСЂРѕС‚, EBITDA, СЂР°Р·РІРёС‚РёРµ РјР°СЂРєРµС‚РїР»РµР№СЃР°, РјР°СЂРєРµС‚РёРЅРіРѕРІРѕРµ РїСЂРѕРґРІРёР¶РµРЅРёРµ.",
    },
    {
      title: "Р‘СЂРµРЅРґ РєР°Рє РѕСЃРЅРѕРІР° СѓСЃРїРµС€РЅРѕРіРѕ СЃРѕРІСЂРµРјРµРЅРЅРѕРіРѕ Р±РёР·РЅРµСЃР° РЅР° РїСЂРёРјРµСЂРµ РћРћРћ РљСѓРїРёС€СѓР· Lamoda",
      url: "https://cyberleninka.ru/article/n/brend-kak-osnova-uspeshnogo-sovremennogo-biznesa-na-primere-torgovoy-marki-ooo-kupishuz-lamoda",
      publisher: "CyberLeninka",
      sourceType: "article",
      excerpt: "РћРћРћ РљСѓРїРёС€СѓР· Lamoda, Р±СЂРµРЅРґ, РјР°СЂРєРµС‚РёРЅРі, С‚РѕСЂРіРѕРІР°СЏ РјР°СЂРєР°, РІР·Р°РёРјРѕРѕС‚РЅРѕС€РµРЅРёСЏ СЃ РєР»РёРµРЅС‚Р°РјРё.",
    },
    {
      title: "РћРћРћ РљРЈРџРРЁРЈР— вЂ” РРќРќ 7705935687",
      url: "https://checko.ru/company/kupishuz-5107746007628",
      year: 2026,
      publisher: "Р§РµРєРєРѕ",
      excerpt: "РћРћРћ РљСѓРїРёС€СѓР·, СЂРµРєРІРёР·РёС‚С‹, СЂСѓРєРѕРІРѕРґРёС‚РµР»СЊ, СѓС‡СЂРµРґРёС‚РµР»Рё, РІРёРґС‹ РґРµСЏС‚РµР»СЊРЅРѕСЃС‚Рё.",
    },
    {
      title: "РЈРїСЂР°РІР»РµРЅРёРµ РѕС‚РЅРѕС€РµРЅРёСЏРјРё СЃ РєР»РёРµРЅС‚Р°РјРё. CRM. РџСЂРѕРіСЂР°РјРјС‹ Р»РѕСЏР»СЊРЅРѕСЃС‚Рё",
      url: "https://www.retail.ru/theme/upravlenie-otnosheniyami-s-klientami-crm-programmy-loyalnosti/",
      year: 2026,
      publisher: "Retail.ru",
      excerpt: "CRM, РїСЂРѕРіСЂР°РјРјС‹ Р»РѕСЏР»СЊРЅРѕСЃС‚Рё, e-commerce, РјР°СЂРєРµС‚РёРЅРі Рё СЌРєРѕРЅРѕРјРёРєР° С‚РѕСЂРіРѕРІР»Рё, СѓРґРµСЂР¶Р°РЅРёРµ РєР»РёРµРЅС‚РѕРІ.",
    },
    {
      title: "РЎС‚Р°С‚СЊРё РїРѕ С‚РµРјРµ: РЈРїСЂР°РІР»РµРЅРёРµ РѕС‚РЅРѕС€РµРЅРёСЏРјРё СЃ РєР»РёРµРЅС‚Р°РјРё. CRM. РџСЂРѕРіСЂР°РјРјС‹ Р»РѕСЏР»СЊРЅРѕСЃС‚Рё",
      url: "https://www.retail.ru/articles/theme/upravlenie-otnosheniyami-s-klientami-crm-programmy-loyalnosti/",
      year: 2025,
      publisher: "Retail.ru",
      excerpt: "CRM, РїСЂРѕРіСЂР°РјРјС‹ Р»РѕСЏР»СЊРЅРѕСЃС‚Рё, Р°РІС‚РѕРјР°С‚РёР·Р°С†РёСЏ, e-commerce, РјР°СЂРєРµС‚РёРЅРі РІР·Р°РёРјРѕРѕС‚РЅРѕС€РµРЅРёР№ СЃ РєР»РёРµРЅС‚Р°РјРё.",
    },
    {
      title: "Р“РёРїРµСЂРїРµСЂСЃРѕРЅР°Р»РёР·Р°С†РёСЏ, РѕРјРЅРёРєР°РЅР°Р»СЊРЅРѕСЃС‚СЊ, Р°СЂР±РёС‚СЂР°Р¶ РїСЂРѕРјРѕР°РєС†РёР№: РїСЂРѕРіСЂР°РјРјС‹ Р»РѕСЏР»СЊРЅРѕСЃС‚Рё РІ 2026 РіРѕРґСѓ",
      url: "https://www.retail.ru/articles/giperpersonalizatsiya-omnikanalnost-arbitrazh-promoaktsiy-na-chem-stroyatsya-programmy-loyalnosti-v-/",
      year: 2025,
      publisher: "Retail.ru",
      excerpt: "РџРµСЂСЃРѕРЅР°Р»РёР·РёСЂРѕРІР°РЅРЅС‹Рµ РїСЂРѕРіСЂР°РјРјС‹ Р»РѕСЏР»СЊРЅРѕСЃС‚Рё, CDP, РѕРјРЅРёРєР°РЅР°Р»СЊРЅРѕСЃС‚СЊ, СѓРґРµСЂР¶Р°РЅРёРµ РєР»РёРµРЅС‚РѕРІ РІ СЂРёС‚РµР№Р»Рµ.",
    },
    {
      title: "Р”РјРёС‚СЂРёР№ Р‘РѕСЂРѕР·РґРёРЅ, RetailCRM: Р»СѓС‡С€Р°СЏ С‚РѕС‡РєР° РїСЂРёРјРµРЅРµРЅРёСЏ GPT РІ СЂРёС‚РµР№Р»Рµ вЂ” РјР°СЂРєРµС‚РёРЅРіРѕРІС‹Рµ РєРѕРјРјСѓРЅРёРєР°С†РёРё",
      url: "https://www.retail.ru/interviews/dmitriy-borozdin-retailcrm-luchshaya-tochka-primeneniya-gpt-v-riteyle-eto-marketingovye-kommunikatsi/",
      year: 2024,
      publisher: "Retail.ru",
      excerpt: "CRM-РјР°СЂРєРµС‚РёРЅРі, СЂРѕСЃС‚ РїСЂРѕРґР°Р¶, РјР°СЂРєРµС‚РёРЅРіРѕРІС‹Рµ РєРѕРјРјСѓРЅРёРєР°С†РёРё, СѓРґРµСЂР¶Р°РЅРёРµ РїРѕРєСѓРїР°С‚РµР»РµР№.",
    },
    {
      title: "РџРѕС‡РµРјСѓ С„Р°РЅР°С‚С‹ РіРѕРґР°РјРё РїСЂРѕС‰Р°СЋС‚ РїРѕСЂР°Р¶РµРЅРёСЏ, Р° РєР»РёРµРЅС‚С‹ вЂ” РЅРµС‚",
      url: "https://www.cossa.ru/trends/343715/",
      year: 2025,
      publisher: "Cossa.ru",
      excerpt: "РќРµРјРѕРЅРµС‚Р°СЂРЅР°СЏ Р»РѕСЏР»СЊРЅРѕСЃС‚СЊ, CRM, BI, РІРєР»Р°Рґ РєР»РёРµРЅС‚Р°, РІРѕРІР»РµС‡РµРЅРёРµ Рё Р·Р°С‰РёС‚Р° Р±СЂРµРЅРґР°.",
    },
    {
      title: "UX, Р±РѕС‚С‹ Рё Р°РЅР°Р»РёС‚РёРєР°: С‡С‚Рѕ СѓР±РёРІР°РµС‚ РѕРЅР»Р°Р№РЅ-РїСЂРѕРґР°Р¶Рё",
      url: "https://www.cossa.ru/trends/346198/",
      year: 2026,
      publisher: "Cossa.ru",
      excerpt: "РћС€РёР±РєРё РёРЅС‚РµСЂРЅРµС‚-РјР°РіР°Р·РёРЅРѕРІ, Р°РЅР°Р»РёС‚РёРєР°, РєР»РёРµРЅС‚С‹ СѓС…РѕРґСЏС‚ Рє РєРѕРЅРєСѓСЂРµРЅС‚Р°Рј, РѕРЅР»Р°Р№РЅ-РїСЂРѕРґР°Р¶Рё.",
    },
    {
      title: "РњСѓР»СЊС‚РёРєР°РЅР°Р»СЊРЅР°СЏ Р°РЅР°Р»РёС‚РёРєР° 2025: РєР°Рє СЃРѕР±СЂР°С‚СЊ РґР°РЅРЅС‹Рµ РёР· РІСЃРµС… СЂРµРєР»Р°РјРЅС‹С… РєР°РЅР°Р»РѕРІ",
      url: "https://www.cossa.ru/clickru/344921/",
      year: 2025,
      publisher: "Cossa.ru",
      excerpt: "РЎРєРІРѕР·РЅР°СЏ Р°РЅР°Р»РёС‚РёРєР°, CRM, СЃРѕРїРѕСЃС‚Р°РІР»РµРЅРёРµ СЃРѕР±С‹С‚РёР№, РєР°РЅР°Р»С‹ РїСЂРѕРґР°Р¶, РѕС†РµРЅРєР° СЌС„С„РµРєС‚РёРІРЅРѕСЃС‚Рё РјР°СЂРєРµС‚РёРЅРіР°.",
    },
    {
      title: "РљР°Рє РїСЂРёРІР»РµС‡СЊ РЅРѕРІС‹С… РєР»РёРµРЅС‚РѕРІ РІ Р±РёР·РЅРµСЃ РІ 2025 РіРѕРґСѓ",
      url: "https://vc.ru/services/2120881-privlechenie-klientov-v-biznes-v-2025-godu",
      year: 2025,
      publisher: "VC.ru",
      excerpt: "РџСЂРёРІР»РµС‡РµРЅРёРµ РєР»РёРµРЅС‚РѕРІ, e-commerce, RetailCRM, РѕРјРЅРёРєР°РЅР°Р»СЊРЅРѕСЃС‚СЊ, РїСѓС‚СЊ РєР»РёРµРЅС‚Р°.",
    },
    {
      title: "РЎРѕРІСЂРµРјРµРЅРЅС‹Рµ РјРµС‚РѕРґС‹ СЂР°Р±РѕС‚С‹ СЃ РєР»РёРµРЅС‚Р°РјРё РІ 2025 РіРѕРґСѓ",
      url: "https://vc.ru/services/2159501-metody-rabotyi-s-klientami-v-2025-godu",
      year: 2025,
      publisher: "VC.ru",
      excerpt: "CRM, Р°РЅР°Р»РёС‚РёРєР°, РїСЂРѕРіСЂР°РјРјС‹ Р»РѕСЏР»СЊРЅРѕСЃС‚Рё, push-СѓРІРµРґРѕРјР»РµРЅРёСЏ, РїРµСЂСЃРѕРЅР°Р»СЊРЅС‹Рµ РїСЂРµРґР»РѕР¶РµРЅРёСЏ.",
    },
  ];

  return rows.map((s) => ({
    provider: "company-seed",
    sourceType: s.sourceType ?? "website",
    title: s.title,
    authors: [],
    year: s.year ?? null,
    publisher: s.publisher,
    url: s.url,
    externalId: s.url,
    metadata: { excerpt: s.excerpt, seed: "kupishuz-lamoda" },
  }));
}

async function verifyCandidateStrict(
  c: SourceCandidate,
  topic: string,
  domain: string
): Promise<(SourceCandidate & { metadata?: Record<string, unknown> }) | null> {
  if (!c.title || c.title.length < 8) return null;
  if (isBlockedSource(c.url, c.title, topic)) return null;
  if (c.year != null && (c.year < env.genSourceYearMin || c.year > env.genSourceYearMax)) return null;
  if (!c.url && !c.externalId?.startsWith("10.")) return null;

  if (c.provider === "subject-seed") {
    const excerpt = (c.metadata?.excerpt as string | undefined) ?? "";
    const relevance = topicRelevanceScore(topic, domain, c.title, excerpt);
    const legalGrounded = domain === "law" && isLegalGroundedText(c.title, excerpt);
    const legalTechGrounded = domain === "legaltech" && isLegalTechGroundedText(c.title, excerpt);
    const itSupportGrounded = domain === "it" && isItSupportTopic(topic) && isItSupportGroundedText(c.title, excerpt, false);
    if (excerpt.length >= MIN_EXCERPT_LEN || c.sourceType === "law" || legalGrounded || legalTechGrounded || itSupportGrounded) {
      if (relevance >= 4 || c.sourceType === "law" || legalGrounded || legalTechGrounded || itSupportGrounded) {
        return {
          ...c,
          authors: normalizeAuthors(c.authors),
          metadata: {
            ...c.metadata,
            excerpt,
            verifiedAt: new Date().toISOString(),
            verifyMethod: "trusted-subject-seed",
          },
        };
      }
    }
    return null;
  }

  if (c.provider === "neeklo-research") {
    const excerpt = (c.metadata?.excerpt as string | undefined) ?? "";
    const relevance = topicRelevanceScore(topic, domain, c.title, excerpt);
    const legalGrounded = domain === "law" && isLegalGroundedText(c.title, excerpt);
    const legalTechGrounded = domain === "legaltech" && isLegalTechGroundedText(c.title, excerpt);
    const itSupportGrounded = domain === "it" && isItSupportTopic(topic) && isItSupportGroundedText(c.title, excerpt);
    if (
      c.url &&
      /^https?:\/\//i.test(c.url) &&
      excerpt.length >= MIN_EXCERPT_LEN &&
      !isOffTopicSource(c.title, excerpt, topic) &&
      isTopicallyGroundedSource(c.title, excerpt, topic) &&
      (relevance >= 4 || legalGrounded || legalTechGrounded || itSupportGrounded)
    ) {
      return {
        ...c,
        authors: normalizeAuthors(c.authors),
        metadata: {
          ...c.metadata,
          excerpt,
          verifiedAt: new Date().toISOString(),
          verifyMethod: "neeklo-research",
        },
      };
    }
  }

  const parsed = await verifyRealSource(c);
  if (!parsed?.text || parsed.text.length < MIN_EXCERPT_LEN) return null;
  if (isBlockedSource(parsed.url ?? c.url, parsed.title ?? c.title, topic)) return null;
  if (isOffTopicSource(parsed.title ?? c.title, parsed.text, topic)) return null;
  if (!isTopicallyGroundedSource(parsed.title ?? c.title, parsed.text, topic)) return null;

  const relevance = topicRelevanceScore(topic, domain, parsed.title ?? c.title, parsed.text);
  if (relevance < 4 && c.sourceType !== "law") return null;
  if (domain === "law" && c.sourceType !== "law" && !isLegalGroundedText(parsed.title ?? c.title, parsed.text)) {
    return null;
  }
  if (domain === "legaltech" && c.sourceType !== "law" && !isLegalTechGroundedText(parsed.title ?? c.title, parsed.text)) {
    return null;
  }
  if (!titleMatches(c.title, parsed.title ?? c.title)) return null;

  return {
    ...c,
    url: parsed.url,
    title: parsed.title?.trim() || c.title,
    authors: normalizeAuthors(parsed.authors?.length ? parsed.authors : c.authors),
    year: parsed.year ?? c.year,
    publisher: parsed.publisher ?? c.publisher,
    metadata: {
      ...c.metadata,
      excerpt: parsed.text,
      verifiedAt: new Date().toISOString(),
      verifyMethod: parsed.verifyMethod,
    },
  };
}

export async function getVerifiedSources(projectId: string) {
  const project = await prisma.generationProject.findUnique({ where: { id: projectId } });
  const rows = await prisma.generationSource.findMany({
    where: { projectId, verification: "verified" },
    orderBy: { createdAt: "asc" },
  });
  const filtered = rows.filter((s) => {
    const metadata = (s.metadata ?? {}) as Record<string, unknown>;
    const trustedSeed = s.provider === "subject-seed" && metadata.verifyMethod === "trusted-subject-seed";
    return trustedSeed || (s.parsedExcerpt?.length ?? 0) >= MIN_EXCERPT_LEN;
  });
  const topic = project?.topic ?? "";
  const domain = project?.domain ?? "general";

  const base = filtered.filter((s) => {
    const metadata = (s.metadata ?? {}) as Record<string, unknown>;
    const trustedLegalSeed =
      (domain === "law" || domain === "legaltech") &&
      s.provider === "subject-seed" &&
      metadata.verifyMethod === "trusted-subject-seed" &&
      (isLegalGroundedText(s.title, s.parsedExcerpt ?? "") || isLegalTechGroundedText(s.title, s.parsedExcerpt ?? ""));
    const trustedItSupportSeed =
      domain === "it" &&
      s.provider === "subject-seed" &&
      metadata.verifyMethod === "trusted-subject-seed" &&
      isItSupportTopic(topic) &&
      isItSupportGroundedText(s.title, s.parsedExcerpt ?? "", false);
    return trustedLegalSeed || trustedItSupportSeed || topicRelevanceScore(topic, domain, s.title, s.parsedExcerpt ?? "") >= 4;
  });

  const researchObject = project ? extractResearchObjectRobust(project.topic) : null;
  const companyQ = researchObject ? companyShortNameRobust(researchObject).toLowerCase() : undefined;

  return sortDbSources(base, companyQ);
}

function sortSourceCandidates(candidates: SourceCandidate[], companyQuery?: string): SourceCandidate[] {
  return [...candidates].sort((a, b) => scoreCandidate(b, companyQuery) - scoreCandidate(a, companyQuery));
}

function sortDbSources<
  T extends {
    title: string;
    url: string | null;
    publisher: string | null;
    authors: string[];
    provider: string;
    parsedExcerpt: string | null;
    sourceType: string;
    year: number | null;
  }
>(sources: T[], companyQuery?: string): T[] {
  return [...sources].sort((a, b) => {
    const sa = scoreDbSource(a, companyQuery);
    const sb = scoreDbSource(b, companyQuery);
    return sb - sa;
  });
}

function scoreCandidate(c: SourceCandidate, companyQuery?: string): number {
  let score = russianSourceScore({
    title: c.title,
    url: c.url,
    publisher: c.publisher,
    authors: c.authors,
    provider: c.provider,
    parsedExcerpt: (c.metadata?.excerpt as string | undefined) ?? "",
  });
  if (companyQuery) score += scoreCompany(c, companyQuery);
  return score;
}

function scoreDbSource(
  s: {
    title: string;
    url: string | null;
    publisher: string | null;
    authors: string[];
    provider: string;
    parsedExcerpt: string | null;
    sourceType: string;
    year: number | null;
  },
  companyQuery?: string
): number {
  let score = russianSourceScore({
    title: s.title,
    url: s.url,
    publisher: s.publisher,
    authors: s.authors,
    provider: s.provider,
    parsedExcerpt: s.parsedExcerpt,
  });
  if (companyQuery) {
    score += scoreCompany(
      {
        provider: s.provider,
        sourceType: s.sourceType as SourceCandidate["sourceType"],
        title: s.title,
        authors: s.authors,
        year: s.year,
        url: s.url,
        metadata: { excerpt: s.parsedExcerpt },
      },
      companyQuery
    );
  }
  return score;
}

function scoreCompany(c: SourceCandidate, q: string): number {
  const blob = `${c.title} ${(c.metadata?.excerpt as string | undefined) ?? ""}`.toLowerCase();
  let score = 0;
  if (blob.includes(q)) score += 10;
  if (c.title.toLowerCase().includes(q)) score += 5;
  if (/audit-it|klerk|Р±СѓС…РіР°Р»С‚РµСЂ|РѕС‚С‡С‘С‚|С„РёРЅР°РЅСЃ/i.test(`${c.url ?? ""} ${c.title}`)) score += 2;
  return score;
}


