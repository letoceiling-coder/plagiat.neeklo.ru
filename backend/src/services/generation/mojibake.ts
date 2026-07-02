const CP1251_SPECIAL = new Map<string, number>([
  ["\u0402", 0x80],
  ["\u0403", 0x81],
  ["\u201a", 0x82],
  ["\u0453", 0x83],
  ["\u201e", 0x84],
  ["\u2026", 0x85],
  ["\u2020", 0x86],
  ["\u2021", 0x87],
  ["\u20ac", 0x88],
  ["\u2030", 0x89],
  ["\u0409", 0x8a],
  ["\u2039", 0x8b],
  ["\u040a", 0x8c],
  ["\u040c", 0x8d],
  ["\u040b", 0x8e],
  ["\u040f", 0x8f],
  ["\u0452", 0x90],
  ["\u2018", 0x91],
  ["\u2019", 0x92],
  ["\u201c", 0x93],
  ["\u201d", 0x94],
  ["\u2022", 0x95],
  ["\u2013", 0x96],
  ["\u2014", 0x97],
  ["\u2122", 0x99],
  ["\u0459", 0x9a],
  ["\u203a", 0x9b],
  ["\u045a", 0x9c],
  ["\u045c", 0x9d],
  ["\u045b", 0x9e],
  ["\u045f", 0x9f],
  ["\u00a0", 0xa0],
  ["\u040e", 0xa1],
  ["\u045e", 0xa2],
  ["\u0408", 0xa3],
  ["\u00a4", 0xa4],
  ["\u0490", 0xa5],
  ["\u00a6", 0xa6],
  ["\u00a7", 0xa7],
  ["\u0401", 0xa8],
  ["\u00a9", 0xa9],
  ["\u0404", 0xaa],
  ["\u00ab", 0xab],
  ["\u00ac", 0xac],
  ["\u00ad", 0xad],
  ["\u00ae", 0xae],
  ["\u0407", 0xaf],
  ["\u00b0", 0xb0],
  ["\u00b1", 0xb1],
  ["\u0406", 0xb2],
  ["\u0456", 0xb3],
  ["\u0491", 0xb4],
  ["\u00b5", 0xb5],
  ["\u00b6", 0xb6],
  ["\u00b7", 0xb7],
  ["\u0451", 0xb8],
  ["\u2116", 0xb9],
  ["\u0454", 0xba],
  ["\u00bb", 0xbb],
  ["\u0458", 0xbc],
  ["\u0405", 0xbd],
  ["\u0455", 0xbe],
  ["\u0457", 0xbf],
]);

const MOJIBAKE_TOKEN_RE =
  /(?:(?:[\u0420\u0421][\u0080-\u00bf\u0401-\u040f\u0451-\u045f\u2018-\u2026\u20ac\u2122])|(?:\u0412[\u00a0-\u00bf])|(?:\u0432[\u0401-\u040f\u0451-\u045f\u2018-\u2026\u20ac\u2122])|(?:\u0432\u201e\u2013)|(?:\u0432\u201e\u2014)|(?:\u0432\u201e\u2016))+/g;

const MOJIBAKE_RE =
  /(?:[\u0420\u0421][\u0080-\u00bf\u0401-\u040f\u0451-\u045f\u2018-\u2026\u20ac\u2122]|\u0412[\u00ab\u00bb]|\u0432\u0402|\u0432\u201e|\u0432\u20ac)/;

function cp1251Byte(ch: string): number | null {
  const code = ch.codePointAt(0);
  if (code == null) return null;
  if (code <= 0x7f) return code;
  if (code >= 0x80 && code <= 0x9f) return code;
  if (code >= 0x0410 && code <= 0x044f) return code - 0x0410 + 0xc0;
  return CP1251_SPECIAL.get(ch) ?? null;
}

function decodeMojibakeToken(token: string): string {
  const bytes: number[] = [];
  for (const ch of token) {
    const b = cp1251Byte(ch);
    if (b == null) return token;
    bytes.push(b);
  }

  const decoded = Buffer.from(bytes).toString("utf8");
  if (!decoded || decoded.includes("\uFFFD")) return token;
  return decoded;
}

export function containsMojibakeText(text: string | null | undefined): boolean {
  return Boolean(text && MOJIBAKE_RE.test(text));
}

export function fixMojibakeText(text: string | null | undefined): string {
  if (!text || !containsMojibakeText(text)) return text ?? "";

  let fixed = text;
  for (let i = 0; i < 3 && containsMojibakeText(fixed); i++) {
    fixed = fixed.replace(MOJIBAKE_TOKEN_RE, (token) => decodeMojibakeToken(token));
  }
  return fixed;
}
