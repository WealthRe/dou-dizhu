import { choosePlay } from "../ai/playAi";
import { createDeck, shuffleDeck, deal, Card } from "../game/card";
import { compareHands } from "../game/compareHands";
import { analyzeHand } from "../game/handTypes";

export type SimulationResult = {
  winner: 0 | 1 | 2;
  turns: number;
};

export function simulateGame(seed = 1): SimulationResult {
  const random = seededRandom(seed);
  const dealt = deal(shuffleDeck(createDeck(), random));
  const hands: [Card[], Card[], Card[]] = [dealt.hands[0], dealt.hands[1], [...dealt.hands[2], ...dealt.kitty]];
  let current: 0 | 1 | 2 = 2;
  let lastPlayedBy: 0 | 1 | 2 | null = null;
  let lastPlayed: Card[] = [];
  let passCount = 0;
  const playedIds = new Set<string>();

  for (let turn = 1; turn <= 500; turn += 1) {
    const isLeader = lastPlayedBy === null || lastPlayed.length === 0 || passCount >= 2;
    if (isLeader) {
      lastPlayed = [];
      lastPlayedBy = null;
      passCount = 0;
    }
    const action = choosePlay(hands[current], lastPlayed, isLeader);
    if (action.kind === "pass") {
      if (isLeader) throw new Error(`leader passed on seed ${seed}`);
      passCount += 1;
    } else {
      const analysis = analyzeHand(action.cards);
      if (!analysis) throw new Error(`illegal hand on seed ${seed}`);
      if (!isLeader && compareHands(action.cards, lastPlayed) !== "greater") {
        throw new Error(`illegal comparison on seed ${seed}`);
      }
      for (const card of action.cards) {
        if (playedIds.has(card.id)) throw new Error(`duplicate played card ${card.id} seed ${seed}`);
        playedIds.add(card.id);
      }
      hands[current] = removeCards(hands[current], action.cards);
      if (hands[current].length === 0) return { winner: current, turns: turn };
      lastPlayed = action.cards;
      lastPlayedBy = current;
      passCount = 0;
    }
    current = ((current + 1) % 3) as 0 | 1 | 2;
  }
  throw new Error(`simulation exceeded turn limit for seed ${seed}`);
}

function removeCards(hand: Card[], cards: Card[]): Card[] {
  const remove = new Set(cards.map((card) => card.id));
  return hand.filter((card) => !remove.has(card.id));
}

function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}
