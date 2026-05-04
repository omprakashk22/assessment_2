export const PRICING = {
  inputPerThousand: 0.001,
  outputPerThousand: 0.002,
};

export function computeCost(inputTokens: number, outputTokens: number): number {
  const cost =
    (inputTokens / 1000) * PRICING.inputPerThousand +
    (outputTokens / 1000) * PRICING.outputPerThousand;
  // Round to 6 decimal places to avoid floating-point noise in API responses.
  return Math.round(cost * 1_000_000) / 1_000_000;
}
