// @ts-nocheck
/** V1 relevance for verification scoring. */
export {
  topicRelevanceScore,
  isTopicallyGroundedSource,
  isOffTopicSource,
} from "./source-scoring.adapter";
export { filterBlockedCandidates, isBlockedSource } from "./blocklist.adapter";
export { normalizeAuthors } from "../../generation/author-names";
