import { describe, expect, it } from "vitest";
import { calculateSettlement } from "../../src/game/scoring";

describe("calculateSettlement", () => {
  it("scores ordinary landlord and farmer outcomes", () => {
    expect(
      calculateSettlement({
        userRole: "landlord",
        result: "win",
        robCount: 0,
        doubling: { human: "none", leftAi: "none", rightAi: "none" },
        bombCount: 0,
        rocketCount: 0,
        springType: "none",
        balanceBefore: 10000
      }).actualDelta
    ).toBe(200);

    expect(
      calculateSettlement({
        userRole: "farmer",
        result: "win",
        robCount: 0,
        doubling: { human: "none", leftAi: "none", rightAi: "none" },
        bombCount: 0,
        rocketCount: 0,
        springType: "none",
        balanceBefore: 10000
      }).actualDelta
    ).toBe(100);
  });

  it("applies rob, doubling, bomb, spring, and cap multipliers", () => {
    const settlement = calculateSettlement({
      userRole: "landlord",
      result: "lose",
      robCount: 1,
      doubling: { human: "super_double", leftAi: "super_double", rightAi: "super_double" },
      bombCount: 3,
      rocketCount: 0,
      springType: "spring",
      balanceBefore: 5000
    });

    expect(settlement.rawMultiplier).toBe(2048);
    expect(settlement.cappedMultiplier).toBe(1024);
    expect(settlement.theoreticalDelta).toBe(-204800);
    expect(settlement.actualDelta).toBe(-5000);
    expect(settlement.balanceAfter).toBe(0);
  });
});
