import { Card } from "../game/card";
import { PlayerRole, DoublingChoice } from "../game/scoring";
import { scoreHand } from "./scoreHand";

export function chooseDoublingAction(cards: Card[], role: PlayerRole): DoublingChoice {
  const score = scoreHand(cards) + (role === "landlord" ? 2 : 0);
  if (score >= 28) return "super_double";
  if (score >= 20) return "double";
  return "none";
}
