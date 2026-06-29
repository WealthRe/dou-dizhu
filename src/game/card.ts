export type Rank =
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "10"
  | "J"
  | "Q"
  | "K"
  | "A"
  | "2"
  | "BJ"
  | "RJ";

export type Suit = "S" | "H" | "C" | "D" | "JOKER";

export type Card = {
  id: string;
  rank: Rank;
  suit: Suit;
  order: number;
};

export const rankOrder: Rank[] = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2", "BJ", "RJ"];

export const rankValue = new Map<Rank, number>(rankOrder.map((rank, index) => [rank, index]));

const suits: Suit[] = ["S", "H", "C", "D"];

export function createCard(rank: Rank, suit: Suit): Card {
  const id = suit === "JOKER" ? rank : `${rank}${suit}`;
  return { id, rank, suit, order: rankValue.get(rank)! };
}

export function createDeck(): Card[] {
  const cards: Card[] = [];
  for (const rank of rankOrder.slice(0, 13)) {
    for (const suit of suits) {
      cards.push(createCard(rank, suit));
    }
  }
  cards.push(createCard("BJ", "JOKER"));
  cards.push(createCard("RJ", "JOKER"));
  return cards;
}

export function shuffleDeck(cards: Card[], random: () => number = Math.random): Card[] {
  const next = [...cards];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [next[index], next[swap]] = [next[swap], next[index]];
  }
  return next;
}

export function deal(deck: Card[]): { hands: [Card[], Card[], Card[]]; kitty: Card[] } {
  if (deck.length !== 54) {
    throw new Error("Dou Dizhu requires a 54-card deck");
  }
  return {
    hands: [sortCards(deck.slice(0, 17)), sortCards(deck.slice(17, 34)), sortCards(deck.slice(34, 51))],
    kitty: sortCards(deck.slice(51))
  };
}

export function sortCards(cards: Card[]): Card[] {
  return [...cards].sort((left, right) => right.order - left.order || left.id.localeCompare(right.id));
}

export function parseCards(input: string): Card[] {
  if (!input.trim()) {
    return [];
  }
  return input
    .trim()
    .split(/\s+/)
    .map((token) => {
      if (token === "BJ" || token === "RJ") {
        return createCard(token, "JOKER");
      }
      const suit = token.slice(-1) as Suit;
      const rank = token.slice(0, -1) as Rank;
      if (!suits.includes(suit) || !rankValue.has(rank)) {
        throw new Error(`Invalid card token: ${token}`);
      }
      return createCard(rank, suit);
    });
}

export function groupByRank(cards: Card[]): Map<Rank, Card[]> {
  const grouped = new Map<Rank, Card[]>();
  for (const card of cards) {
    grouped.set(card.rank, [...(grouped.get(card.rank) ?? []), card]);
  }
  return grouped;
}

export function hasDuplicateIds(cards: Card[]): boolean {
  return new Set(cards.map((card) => card.id)).size !== cards.length;
}

export function isSequenceRank(rank: Rank): boolean {
  return rank !== "2" && rank !== "BJ" && rank !== "RJ";
}
