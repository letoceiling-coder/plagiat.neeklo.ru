const { detectAiContent } = require("/app/dist/services/antiplagiat/ai-detection.js");

const ai =
  "В современном мире важно отметить, что цифровизация играет важную роль. Таким образом, можно сделать вывод о том, что система представляет собой комплексный подход. Кроме того, следует подчеркнуть, что данный механизм способствует повышению эффективности. Более того, в настоящее время это является одним из ключевых аспектов. Следовательно, важно отметить ключевую роль данного процесса. Таким образом, в заключение следует подчеркнуть значимость подхода.";

const human =
  "Магазин открылся в 2019-м — тогда о нём почти никто не знал. Выручка? Первые месяцы едва покрывали аренду. Но потом сработала сарафанка: соседи приводили знакомых, а те — своих. К 2023 году оборот вырос втрое, хотя штат остался прежним (пять человек!). Что изменилось? Во-первых, владелец перестал бояться скидок и начал слушать покупателей, а не учебники по маркетингу.";

const rAi = detectAiContent(ai.repeat(3));
const rHuman = detectAiContent(human.repeat(3));

console.log("AI-like aiScore:", rAi.aiScore, "verdict:", rAi.verdict, "flagged:", rAi.suspiciousSentences.length);
console.log("Human  aiScore:", rHuman.aiScore, "verdict:", rHuman.verdict, "flagged:", rHuman.suspiciousSentences.length);
console.log("AI signals:", rAi.signals.map((s) => `${s.key}=${s.score.toFixed(2)}`).join(" "));
