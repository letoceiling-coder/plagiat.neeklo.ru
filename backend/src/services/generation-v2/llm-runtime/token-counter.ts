// @ts-nocheck
export function countTokensStub(textRef: string): number {
  return Math.max(1, Math.ceil(textRef.length / 4));
}

export function estimateTokens(inputRefs: string[], outputCap: number): { input: number; output: number; total: number } {
  const input = inputRefs.reduce((s, r) => s + countTokensStub(r), 0);
  const output = Math.min(outputCap, 512);
  return { input, output, total: input + output };
}
