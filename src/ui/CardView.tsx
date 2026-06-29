import type { CSSProperties } from "react";
import type { Card } from "../game/card";

export function CardView({
  card,
  selected,
  hidden,
  onClick,
  style
}: {
  card?: Card;
  selected?: boolean;
  hidden?: boolean;
  onClick?: () => void;
  style?: CSSProperties;
}) {
  const mergedStyle = selected ? { ...style, transform: `${style?.transform ?? ""} translateY(-10px)` } : style;
  if (hidden || !card) return <button className="card card-back" type="button" aria-label="牌背" style={mergedStyle} />;
  const joker = card.suit === "JOKER";
  const face = cardFace(card);
  return (
    <button className={`card ${selected ? "selected" : ""} ${face.red ? "red" : "black"} ${joker ? "joker" : ""}`} type="button" onClick={onClick} style={mergedStyle}>
      <span>{face.rankLabel}</span>
      <small>{face.suitLabel}</small>
    </button>
  );
}

export function cardFace(card: Card): { rankLabel: string; suitLabel: string; red: boolean } {
  const suitLabel: Record<Card["suit"], string> = { S: "♠", H: "♥", C: "♣", D: "♦", JOKER: "★" };
  return {
    rankLabel: card.rank === "RJ" ? "大王" : card.rank === "BJ" ? "小王" : card.rank,
    suitLabel: suitLabel[card.suit],
    red: card.suit === "H" || card.suit === "D" || card.rank === "RJ"
  };
}
