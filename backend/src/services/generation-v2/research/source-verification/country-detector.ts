// @ts-nocheck
const TLD_COUNTRY: Record<string, string> = {
  ru: "RU",
  ua: "UA",
  by: "BY",
  kz: "KZ",
  de: "DE",
  uk: "GB",
  fr: "FR",
  cn: "CN",
};

export function detectCountry(input: {
  url?: string | null;
  publisher?: string | null;
  openAlexCountry?: string | null;
}): { country: string | null; explain: string[] } {
  if (input.openAlexCountry) {
    return { country: input.openAlexCountry, explain: [`Страна из OpenAlex: ${input.openAlexCountry}`] };
  }

  try {
    if (input.url) {
      const host = new URL(input.url).hostname;
      const tld = host.split(".").pop()?.toLowerCase();
      if (tld && TLD_COUNTRY[tld]) {
        return { country: TLD_COUNTRY[tld], explain: [`Страна по TLD .${tld}`] };
      }
    }
  } catch {
    /* ignore invalid url */
  }

  const pub = (input.publisher ?? "").toLowerCase();
  if (/россия|russian|москва|спб|санкт/i.test(pub)) {
    return { country: "RU", explain: ["Страна по названию издателя: RU"] };
  }

  return { country: null, explain: ["Страна не определена"] };
}
