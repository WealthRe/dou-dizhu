import { Card, rankValue } from "./card";
import { analyzeHand } from "./handTypes";

export type CompareResult = "greater" | "not_greater" | "invalid";

export function compareHands(candidate: Card[], previous: Card[]): CompareResult {
  const candidateType = analyzeHand(candidate);
  if (!candidateType) return "invalid";
  const previousType = previous.length === 0 ? null : analyzeHand(previous);
  if (!previousType) return previous.length === 0 ? "greater" : "invalid";
  if (candidateType.kind === "rocket") return previousType.kind === "rocket" ? "not_greater" : "greater";
  if (previousType.kind === "rocket") return "not_greater";
  if (candidateType.kind === "bomb" && previousType.kind !== "bomb") return "greater";
  if (candidateType.kind !== "bomb" && previousType.kind === "bomb") return "not_greater";
  if (candidateType.kind !== previousType.kind || candidateType.length !== previousType.length) return "not_greater";
  return rankValue.get(candidateType.mainRank)! > rankValue.get(previousType.mainRank)! ? "greater" : "not_greater";
}
