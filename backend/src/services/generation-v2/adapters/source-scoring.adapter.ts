// @ts-nocheck
/** V1 relevance & RU scoring — единственная точка импорта в V2. */
export {
  topicRelevanceScore,
  isTopicallyGroundedSource,
  isOffTopicSource,
} from "../../generation/source-relevance";
export { russianSourceScore, isRussianSource } from "../../generation/source-russia";
export { providersForDomain } from "../../generation/providers";
