import { Card, groupByRank } from "../game/card";

export function scoreHand(cards: Card[]): number {
  const grouped = groupByRank(cards);
  let score = 0;
  if (grouped.has("RJ")) score += 8;
  if (grouped.has("BJ")) score += 6;
  score += (grouped.get("2")?.length ?? 0) * 3;
  for (const [rank, sameRank] of grouped.entries()) {
    if (sameRank.length === 4) score += 10;
    if ((rank === "A" || rank === "K" || rank === "Q") && sameRank.length >= 3) score += 4;
  }
  const singleCount = [...grouped.values()].filter((sameRank) => sameRank.length === 1).length;
  score -= Math.max(0, singleCount - 3);
  return score;
}
