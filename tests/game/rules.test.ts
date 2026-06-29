import { describe, expect, it } from "vitest";
import { createDeck, deal, parseCards } from "../../src/game/card";
import { analyzeHand } from "../../src/game/handTypes";
import { compareHands } from "../../src/game/compareHands";

describe("deck and dealing", () => {
  it("creates a 54 card deck with unique ids", () => {
    const deck = createDeck();
    expect(deck).toHaveLength(54);
    expect(new Set(deck.map((card) => card.id)).size).toBe(54);
  });

  it("deals three 17-card hands and a 3-card kitty", () => {
    const dealt = deal(createDeck());
    expect(dealt.hands).toHaveLength(3);
    expect(dealt.hands.every((hand) => hand.length === 17)).toBe(true);
    expect(dealt.kitty).toHaveLength(3);
  });
});

describe("hand analysis", () => {
  it("recognizes core hand types", () => {
    expect(analyzeHand(parseCards("3S"))?.kind).toBe("single");
    expect(analyzeHand(parseCards("3S 3H"))?.kind).toBe("pair");
    expect(analyzeHand(parseCards("3S 3H 3C"))?.kind).toBe("triple");
    expect(analyzeHand(parseCards("3S 3H 3C 4S"))?.kind).toBe("triple_with_single");
    expect(analyzeHand(parseCards("3S 3H 3C 4S 4H"))?.kind).toBe("triple_with_pair");
    expect(analyzeHand(parseCards("3S 4S 5S 6S 7S"))?.kind).toBe("straight");
    expect(analyzeHand(parseCards("3S 3H 4S 4H 5S 5H"))?.kind).toBe("pair_sequence");
    expect(analyzeHand(parseCards("3S 3H 3C 4S 4H 4C"))?.kind).toBe("airplane");
    expect(analyzeHand(parseCards("3S 3H 3C 3D"))?.kind).toBe("bomb");
    expect(analyzeHand(parseCards("BJ RJ"))?.kind).toBe("rocket");
  });

  it("rejects sequences containing 2 or jokers", () => {
    expect(analyzeHand(parseCards("10S JS QS KS AS 2S"))).toBeNull();
    expect(analyzeHand(parseCards("10S JS QS KS AS BJ"))).toBeNull();
  });
});

describe("hand comparison", () => {
  it("compares matching hand types by main rank", () => {
    expect(compareHands(parseCards("4S"), parseCards("3S"))).toBe("greater");
    expect(compareHands(parseCards("3S"), parseCards("4S"))).toBe("not_greater");
    expect(compareHands(parseCards("4S 4H"), parseCards("3S 3H"))).toBe("greater");
  });

  it("allows bombs and rockets to override regular hands", () => {
    expect(compareHands(parseCards("3S 3H 3C 3D"), parseCards("AS"))).toBe("greater");
    expect(compareHands(parseCards("BJ RJ"), parseCards("AS AH AC AD"))).toBe("greater");
    expect(compareHands(parseCards("AS AH AC AD"), parseCards("BJ RJ"))).toBe("not_greater");
  });
});
