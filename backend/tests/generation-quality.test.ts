import { describe, expect, it } from "vitest";
import {
  filterSourcesForTopic,
  isTopicallyGroundedSource,
  topicRelevanceScore,
} from "../src/services/generation/source-relevance";

describe("generation source relevance", () => {
  const topic = "Маркетинг взаимоотношений с клиентами на примере ООО КУПИШУЗ";

  it("keeps sources grounded in the thesis topic", () => {
    const title = "Маркетинг взаимоотношений с клиентами в розничной торговле";
    const excerpt = "В статье рассматриваются CRM, удержание покупателей и клиентская лояльность.";

    expect(isTopicallyGroundedSource(title, excerpt, topic)).toBe(true);
    expect(topicRelevanceScore(topic, "management", title, excerpt)).toBeGreaterThanOrEqual(4);
  });

  it("rejects real but off-topic sources", () => {
    const title = "Структурные превращения никелида титана при мартенситном переходе";
    const excerpt = "Исследуются композиты, наноструктуры и свойства материалов.";

    expect(isTopicallyGroundedSource(title, excerpt, topic)).toBe(false);
    expect(topicRelevanceScore(topic, "management", title, excerpt)).toBe(0);
  });

  it("does not fall back to unrelated sources when filtering", () => {
    const sources = [
      {
        title: "Структурные превращения никелида титана",
        parsedExcerpt: "Материаловедение и композиты.",
      },
      {
        title: "Маркетинг взаимоотношений с клиентами в розничной торговле",
        parsedExcerpt: "CRM, лояльность и удержание покупателей.",
      },
    ];

    expect(filterSourcesForTopic(sources, topic, "management")).toEqual([sources[1]]);
  });

  it("rejects historical crossref sources that only share generic words", () => {
    const title =
      "\u041f\u0440\u0435\u0434\u044b\u0441\u0442\u043e\u0440\u0438\u044f \u041f\u0435\u0440\u0432\u043e\u0439 \u041c\u0438\u0440\u043e\u0432\u043e\u0439 \u0432\u043e\u0439\u043d\u044b \u0432 \u043a\u043e\u043d\u0442\u0435\u043a\u0441\u0442\u0435 \u0432\u0437\u0430\u0438\u043c\u043e\u043e\u0442\u043d\u043e\u0448\u0435\u043d\u0438\u0439";
    const excerpt =
      "\u0412 \u0441\u0442\u0430\u0442\u044c\u0435 \u0440\u0430\u0441\u0441\u043c\u0430\u0442\u0440\u0438\u0432\u0430\u044e\u0442\u0441\u044f \u0430\u043a\u0442\u043e\u0440\u044b \u043f\u0440\u043e\u0446\u0435\u0441\u0441\u0430, \u0433\u043b\u043e\u0431\u0430\u043b\u044c\u043d\u044b\u0435 \u043f\u0440\u043e\u0435\u043a\u0442\u044b, \u0433\u0435\u043e\u043f\u043e\u043b\u0438\u0442\u0438\u043a\u0430 \u0438 \u043a\u043e\u043d\u043a\u0443\u0440\u0435\u043d\u0446\u0438\u044f \u0438\u043c\u043f\u0435\u0440\u0438\u0439.";

    expect(topicRelevanceScore(topic, "management", title, excerpt)).toBe(0);
  });
});
