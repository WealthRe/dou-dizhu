import { Card, groupByRank, sortCards } from "../game/card";
import { compareHands } from "../game/compareHands";
import { analyzeHand } from "../game/handTypes";

export type AiPlay = { kind: "pass" } | { kind: "play"; cards: Card[] };

export function choosePlay(hand: Card[], previous: Card[], isLeader: boolean): AiPlay {
  const candidates = generateCandidates(hand);
  const legal = candidates
    .filter((cards) => (isLeader ? analyzeHand(cards) : compareHands(cards, previous) === "greater"))
    .sort((left, right) => playCost(left) - playCost(right));
  if (legal.length === 0) return { kind: "pass" };
  return { kind: "play", cards: legal[0] };
}

export function generateCandidates(hand: Card[]): Card[][] {
  const sorted = sortCards(hand);
  const grouped = [...groupByRank(sorted).values()];
  const candidates: Card[][] = [];
  candidates.push(...sorted.map((card) => [card]));
  candidates.push(...grouped.filter((cards) => cards.length >= 2).map((cards) => cards.slice(0, 2)));
  candidates.push(...grouped.filter((cards) => cards.length >= 3).map((cards) => cards.slice(0, 3)));
  candidates.push(...grouped.filter((cards) => cards.length === 4).map((cards) => cards.slice(0, 4)));
  const bj = sorted.find((card) => card.rank === "BJ");
  const rj = sorted.find((card) => card.rank === "RJ");
  if (bj && rj) candidates.push([bj, rj]);
  const straight = sorted
    .filter((card, index, all) => card.order <= 11 && all.findIndex((item) => item.rank === card.rank) === index)
    .sort((left, right) => left.order - right.order);
  for (let start = 0; start < straight.length; start += 1) {
    const run: Card[] = [straight[start]];
    for (let index = start + 1; index < straight.length; index += 1) {
      if (straight[index].order === run.at(-1)!.order + 1) run.push(straight[index]);
      else break;
      if (run.length >= 5) candidates.push([...run]);
    }
  }
  return uniqueCandidates(candidates);
}

function playCost(cards: Card[]): number {
  const type = analyzeHand(cards);
  const highPenalty = cards.reduce((sum, card) => sum + card.order, 0);
  const bombPenalty = type?.kind === "bomb" || type?.kind === "rocket" ? 1000 : 0;
  return bombPenalty + highPenalty - cards.length * 8;
}

function uniqueCandidates(candidates: Card[][]): Card[][] {
  const seen = new Set<string>();
  const unique: Card[][] = [];
  for (const cards of candidates) {
    const key = cards.map((card) => card.id).sort().join(",");
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(cards);
    }
  }
  return unique;
}
