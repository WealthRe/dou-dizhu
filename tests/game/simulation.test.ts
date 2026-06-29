import { describe, expect, it } from "vitest";
import { simulateGame } from "../../src/sim/simulate";

describe("simulateGame", () => {
  it("finishes deterministic games without illegal plays", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const result = simulateGame(seed);
      expect(result.turns).toBeGreaterThan(0);
      expect(result.turns).toBeLessThanOrEqual(500);
    }
  });
});
