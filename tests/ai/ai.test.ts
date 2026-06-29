import { describe, expect, it } from "vitest";
import { parseCards } from "../../src/game/card";
import { analyzeHand } from "../../src/game/handTypes";
import { chooseDoublingAction } from "../../src/ai/doublingAi";
import { chooseLandlordAction } from "../../src/ai/landlordAi";
import { choosePlay } from "../../src/ai/playAi";

describe("AI decisions", () => {
  it("calls or robs landlord with strong hands", () => {
    const strong = parseCards("RJ BJ 2S 2H AS AH AC AD KS KH KC");
    expect(chooseLandlordAction(strong, { phase: "initial_call", robCount: 0 })).toBe("call");
    expect(chooseLandlordAction(strong, { phase: "robbing", robCount: 1 })).toBe("rob");
  });

  it("chooses stronger doubling for strong hands", () => {
    const strong = parseCards("RJ BJ 2S 2H AS AH AC AD KS KH KC");
    expect(chooseDoublingAction(strong, "landlord")).toBe("super_double");
  });

  it("only returns legal plays", () => {
    const hand = parseCards("3S 4S 5S 6S 7S 8S 9S 10S JS QS KS AS 2S 2H BJ RJ 3H");
    const play = choosePlay(hand, parseCards("7H"), false);
    expect(play.kind).toBe("play");
    if (play.kind === "play") {
      expect(analyzeHand(play.cards)).not.toBeNull();
    }
  });
});
