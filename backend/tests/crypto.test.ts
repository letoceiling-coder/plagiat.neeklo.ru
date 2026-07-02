import { describe, it, expect } from "vitest";
import { encrypt, decrypt, safeDecrypt } from "../src/services/crypto";

describe("crypto (AES-256-GCM)", () => {
  it("шифрует и расшифровывает строку (roundtrip)", () => {
    const secret = "interun-пароль-2026!";
    const enc = encrypt(secret);
    expect(enc).not.toBe(secret);
    expect(enc.split(":")).toHaveLength(3);
    expect(decrypt(enc)).toBe(secret);
  });

  it("разные вызовы дают разный шифртекст (случайный IV)", () => {
    expect(encrypt("x")).not.toBe(encrypt("x"));
  });

  it("safeDecrypt возвращает пустую строку на мусоре", () => {
    expect(safeDecrypt("not-valid")).toBe("");
    expect(safeDecrypt(null)).toBe("");
  });
});
