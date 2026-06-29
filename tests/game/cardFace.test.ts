import { describe, expect, test } from "vitest";
import { cardFace } from "../../src/ui/CardView";

describe("card face labels", () => {
  test("uses player-facing joker labels instead of implementation abbreviations", () => {
    expect(cardFace({ id: "rj", suit: "JOKER", rank: "RJ", order: 17 })).toMatchObject({ rankLabel: "大王", suitLabel: "★", red: true });
    expect(cardFace({ id: "bj", suit: "JOKER", rank: "BJ", order: 16 })).toMatchObject({ rankLabel: "小王", suitLabel: "★", red: false });
  });

  test("uses familiar suit symbols", () => {
    expect(cardFace({ id: "h", suit: "H", rank: "A", order: 12 })).toMatchObject({ rankLabel: "A", suitLabel: "♥", red: true });
    expect(cardFace({ id: "s", suit: "S", rank: "K", order: 11 })).toMatchObject({ rankLabel: "K", suitLabel: "♠", red: false });
  });
});
