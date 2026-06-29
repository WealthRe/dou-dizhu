import { Card, Rank, groupByRank, hasDuplicateIds, isSequenceRank, rankValue } from "./card";

export type HandType =
  | { kind: "single"; mainRank: Rank; length: 1 }
  | { kind: "pair"; mainRank: Rank; length: 2 }
  | { kind: "triple"; mainRank: Rank; length: 3 }
  | { kind: "triple_with_single"; mainRank: Rank; length: 4 }
  | { kind: "triple_with_pair"; mainRank: Rank; length: 5 }
  | { kind: "straight"; mainRank: Rank; length: number }
  | { kind: "pair_sequence"; mainRank: Rank; length: number }
  | { kind: "airplane"; mainRank: Rank; length: number; wings: "none" | "single" | "pair" }
  | { kind: "bomb"; mainRank: Rank; length: 4 }
  | { kind: "rocket"; mainRank: "RJ"; length: 2 }
  | { kind: "four_with_two"; mainRank: Rank; length: 6 }
  | { kind: "four_with_two_pairs"; mainRank: Rank; length: 8 };

type RankCount = { rank: Rank; count: number; value: number };

export function analyzeHand(cards: Card[]): HandType | null {
  if (cards.length === 0 || hasDuplicateIds(cards)) {
    return null;
  }
  const counts = [...groupByRank(cards).entries()]
    .map(([rank, grouped]) => ({ rank, count: grouped.length, value: rankValue.get(rank)! }))
    .sort((left, right) => left.value - right.value);

  if (cards.length === 1) return { kind: "single", mainRank: cards[0].rank, length: 1 };
  if (cards.length === 2 && hasRanks(counts, ["BJ", "RJ"])) return { kind: "rocket", mainRank: "RJ", length: 2 };
  if (cards.length === 2 && counts.length === 1) return { kind: "pair", mainRank: counts[0].rank, length: 2 };
  if (cards.length === 3 && counts.length === 1) return { kind: "triple", mainRank: counts[0].rank, length: 3 };
  if (cards.length === 4 && counts.length === 1) return { kind: "bomb", mainRank: counts[0].rank, length: 4 };
  if (cards.length === 4) {
    const triple = counts.find((entry) => entry.count === 3);
    if (triple) return { kind: "triple_with_single", mainRank: triple.rank, length: 4 };
  }
  if (cards.length === 5) {
    const triple = counts.find((entry) => entry.count === 3);
    const pair = counts.find((entry) => entry.count === 2);
    if (triple && pair) return { kind: "triple_with_pair", mainRank: triple.rank, length: 5 };
  }
  if (cards.length >= 5 && counts.every((entry) => entry.count === 1) && isConsecutive(counts)) {
    return { kind: "straight", mainRank: counts.at(-1)!.rank, length: cards.length };
  }
  if (cards.length >= 6 && cards.length % 2 === 0 && counts.every((entry) => entry.count === 2) && isConsecutive(counts)) {
    return { kind: "pair_sequence", mainRank: counts.at(-1)!.rank, length: cards.length };
  }

  const airplane = analyzeAirplane(cards.length, counts);
  if (airplane) return airplane;

  if (cards.length === 6) {
    const four = counts.find((entry) => entry.count === 4);
    if (four) return { kind: "four_with_two", mainRank: four.rank, length: 6 };
  }
  if (cards.length === 8) {
    const four = counts.find((entry) => entry.count === 4);
    const pairCount = counts.filter((entry) => entry.count === 2).length;
    if (four && pairCount === 2) return { kind: "four_with_two_pairs", mainRank: four.rank, length: 8 };
  }
  return null;
}

function analyzeAirplane(length: number, counts: RankCount[]): HandType | null {
  const triples = counts.filter((entry) => entry.count === 3);
  if (triples.length < 2) return null;
  const tripleRuns = consecutiveRuns(triples);
  for (const run of tripleRuns.sort((left, right) => right.length - left.length)) {
    const bodyLength = run.length * 3;
    if (length === bodyLength) return { kind: "airplane", mainRank: run.at(-1)!.rank, length, wings: "none" };
    if (length === bodyLength + run.length) return { kind: "airplane", mainRank: run.at(-1)!.rank, length, wings: "single" };
    if (length === bodyLength + run.length * 2) {
      const wingPairs = counts.filter((entry) => !run.includes(entry) && entry.count === 2);
      if (wingPairs.length >= run.length) return { kind: "airplane", mainRank: run.at(-1)!.rank, length, wings: "pair" };
    }
  }
  return null;
}

function hasRanks(counts: RankCount[], ranks: Rank[]): boolean {
  return ranks.every((rank) => counts.some((entry) => entry.rank === rank));
}

function isConsecutive(counts: RankCount[]): boolean {
  if (!counts.every((entry) => isSequenceRank(entry.rank))) return false;
  return counts.every((entry, index) => index === 0 || entry.value === counts[index - 1].value + 1);
}

function consecutiveRuns(counts: RankCount[]): RankCount[][] {
  const valid = counts.filter((entry) => isSequenceRank(entry.rank)).sort((left, right) => left.value - right.value);
  const runs: RankCount[][] = [];
  let current: RankCount[] = [];
  for (const entry of valid) {
    if (current.length === 0 || entry.value === current.at(-1)!.value + 1) {
      current.push(entry);
    } else {
      if (current.length >= 2) runs.push(current);
      current = [entry];
    }
  }
  if (current.length >= 2) runs.push(current);
  return runs;
}
