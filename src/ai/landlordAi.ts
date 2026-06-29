import { Card } from "../game/card";
import { scoreHand } from "./scoreHand";

export type LandlordPhase = "initial_call" | "robbing";
export type LandlordAction = "call" | "pass" | "rob" | "no_rob";

export function chooseLandlordAction(cards: Card[], state: { phase: LandlordPhase; robCount: number }): LandlordAction {
  const score = scoreHand(cards);
  if (state.phase === "initial_call") {
    return score >= 18 ? "call" : "pass";
  }
  if (score >= 30 && state.robCount <= 2) return "rob";
  if (score >= 24 && state.robCount <= 1) return "rob";
  return "no_rob";
}
