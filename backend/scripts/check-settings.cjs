/* Печатает ключевые настройки (секреты — только факт наличия). */
const { getSetting } = require("/app/dist/services/settings.service.js");

(async () => {
  const show = async (k) => (await getSetting(k)) || "(пусто)";
  const secret = async (k) => ((await getSetting(k)) ? "ЗАДАН" : "не задан");

  console.log("ai_provider          :", await show("ai_provider"));
  console.log("openrouter_model     :", await show("openrouter_model"));
  console.log("openrouter_api_key   :", await secret("openrouter_api_key"));
  console.log("target_uniqueness    :", await show("target_uniqueness"));
  console.log("rewrite_max_iterations:", await show("rewrite_max_iterations"));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
