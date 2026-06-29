import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import type { ApiClient, User } from "../api/client";
import { chooseDoublingAction } from "../ai/doublingAi";
import { chooseLandlordAction } from "../ai/landlordAi";
import { choosePlay } from "../ai/playAi";
import { gameAudio } from "../audio/gameAudio";
import { Card, createDeck, deal, shuffleDeck, sortCards } from "../game/card";
import { compareHands } from "../game/compareHands";
import { analyzeHand } from "../game/handTypes";
import { DoublingChoice, SeatId, calculateSettlement } from "../game/scoring";
import { BeanBalance } from "../ui/BeanBalance";
import { CardView } from "../ui/CardView";

type Stage = "loading" | "bidding" | "doubling" | "playing" | "settling" | "result";
type Seat = SeatId;

type GameState = {
  gameId: string;
  startedAt: string;
  hands: Record<Seat, Card[]>;
  kitty: Card[];
  stage: Stage;
  landlord: Seat | null;
  robCount: number;
  doubling: Record<Seat, DoublingChoice>;
  currentSeat: Seat;
  lastPlayedBy: Seat | null;
  lastPlayed: Card[];
  passCount: number;
  bombCount: number;
  rocketCount: number;
  selected: string[];
  message: string;
  busy: boolean;
  lastActor: Seat | null;
  lastActionLabel: string;
  actionSeq: number;
  result?: {
    title: string;
    delta: number;
    before: number;
    after: number;
    multiplier: number;
  };
};

const seats: Seat[] = ["human", "leftAi", "rightAi"];

export function GameTable({ api, user, onUser, onExit }: { api: ApiClient; user: User; onUser: (user: User) => void; onExit: () => void }) {
  const [game, setGame] = useState<GameState | null>(null);
  const handRef = useRef<HTMLDivElement | null>(null);
  const startedRef = useRef(false);
  const settlingGamesRef = useRef(new Set<string>());
  const [handWidth, setHandWidth] = useState(0);
  const [audioState, setAudioState] = useState(() => gameAudio.snapshot());
  const selectedCards = useMemo(() => game?.hands.human.filter((card) => game.selected.includes(card.id)) ?? [], [game]);

  useLayoutEffect(() => {
    if (!handRef.current) return;
    const element = handRef.current;
    const measure = () => setHandWidth(element.getBoundingClientRect().width);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [game?.gameId]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void startNewGame();
  }, []);

  useEffect(() => {
    if (!game || game.stage !== "playing" || game.currentSeat === "human" || game.busy) return;
    const seat = game.currentSeat;
    setGame((current) =>
      current && current.gameId === game.gameId && current.currentSeat === seat
        ? withAction({ ...current, busy: true }, seat, "思考中", `${seatName(seat)} 正在考虑...`)
        : current
    );
    const timer = window.setTimeout(() => runAiTurn(seat), aiDelay());
    return () => window.clearTimeout(timer);
  }, [game?.gameId, game?.stage, game?.currentSeat, game?.lastPlayedBy, game?.passCount]);

  async function startNewGame() {
    setGame(null);
    const created = await api.createGame();
    const dealt = deal(shuffleDeck(createDeck()));
    settlingGamesRef.current.delete(created.gameId);
    setGame({
      gameId: created.gameId,
      startedAt: new Date().toISOString(),
      hands: { human: dealt.hands[0], leftAi: dealt.hands[1], rightAi: dealt.hands[2] },
      kitty: dealt.kitty,
      stage: "bidding",
      landlord: null,
      robCount: 0,
      doubling: { human: "none", leftAi: "none", rightAi: "none" },
      currentSeat: "human",
      lastPlayedBy: null,
      lastPlayed: [],
      passCount: 0,
      bombCount: 0,
      rocketCount: 0,
      selected: [],
      message: "请选择是否叫地主",
      busy: false,
      lastActor: null,
      lastActionLabel: "",
      actionSeq: 0
    });
  }

  async function finishBidding(humanCalls: boolean) {
    if (!game || game.busy) return;
    const snapshot = game;
    void gameAudio.startMusic();
    void gameAudio.play(humanCalls ? "call" : "pass");
    setGame((current) =>
      current && current.gameId === snapshot.gameId
        ? withAction({ ...current, busy: true, currentSeat: "human" }, "human", humanCalls ? "叫地主" : "不叫", humanCalls ? "你叫地主，等待抢地主" : "你不叫，等待其他玩家")
        : current
    );
    await delay(750);

    let landlord: Seat | null = humanCalls ? "human" : null;
    let robCount = 0;
    const order: Seat[] = ["leftAi", "rightAi"];
    for (const seat of order) {
      const action = chooseLandlordAction(snapshot.hands[seat], { phase: landlord ? "robbing" : "initial_call", robCount });
      let label = landlord ? "不抢" : "不叫";
      if (action === "call" || action === "rob") {
        landlord = seat;
        if (action === "rob") robCount += 1;
        label = action === "rob" ? "抢地主" : "叫地主";
      }
      void gameAudio.play(action === "call" || action === "rob" ? "call" : "pass");
      setGame((current) =>
        current && current.gameId === snapshot.gameId
          ? withAction({ ...current, currentSeat: seat, landlord, robCount, busy: true }, seat, label, `${seatName(seat)} ${label}`)
          : current
      );
      await delay(1050);
    }
    if (!landlord) {
      setGame((current) =>
        current && current.gameId === snapshot.gameId
          ? withAction({ ...current, busy: true }, "rightAi", "无人叫地主", "都不叫，重新发牌")
          : current
      );
      await delay(1200);
      await startNewGame();
      return;
    }
    const hands = { ...snapshot.hands, [landlord]: sortCards([...snapshot.hands[landlord], ...snapshot.kitty]) };
    setGame((current) =>
      current && current.gameId === snapshot.gameId
        ? withAction(
            { ...current, hands, landlord, robCount, stage: "doubling", busy: false, currentSeat: "human" },
            landlord,
            "成为地主",
            landlord === "human" ? "你是地主，请选择是否加倍" : `${seatName(landlord)} 是地主，请选择是否加倍`
          )
        : current
    );
  }

  async function finishDoubling(choice: DoublingChoice) {
    if (!game || !game.landlord || game.busy) return;
    const snapshot = game;
    void gameAudio.startMusic();
    void gameAudio.play(choice === "none" ? "pass" : "double");
    setGame((current) =>
      current && current.gameId === snapshot.gameId
        ? withAction({ ...current, busy: true }, "human", doublingLabel(choice), `你${doublingLabel(choice)}`)
        : current
    );
    await delay(700);
    const doubling = {
      human: choice,
      leftAi: chooseDoublingAction(snapshot.hands.leftAi, snapshot.landlord === "leftAi" ? "landlord" : "farmer"),
      rightAi: chooseDoublingAction(snapshot.hands.rightAi, snapshot.landlord === "rightAi" ? "landlord" : "farmer")
    };
    for (const seat of ["leftAi", "rightAi"] as Seat[]) {
      const label = doublingLabel(doubling[seat]);
      void gameAudio.play(doubling[seat] === "none" ? "pass" : "double");
      setGame((current) =>
        current && current.gameId === snapshot.gameId
          ? withAction({ ...current, doubling, busy: true }, seat, label, `${seatName(seat)}${label}`)
          : current
      );
      await delay(850);
    }
    setGame((current) =>
      current && current.gameId === snapshot.gameId && snapshot.landlord
        ? withAction({ ...current, doubling, stage: "playing", currentSeat: snapshot.landlord, busy: false }, snapshot.landlord, "先手", `${seatName(snapshot.landlord)} 先出牌`)
        : current
    );
  }

  function toggleCard(card: Card) {
    if (!game || game.stage !== "playing" || game.currentSeat !== "human") return;
    void gameAudio.play("tap");
    setGame({
      ...game,
      selected: game.selected.includes(card.id) ? game.selected.filter((id) => id !== card.id) : [...game.selected, card.id]
    });
  }

  function suggest() {
    if (!game) return;
    void gameAudio.play("tap");
    const action = choosePlay(game.hands.human, game.lastPlayed, game.lastPlayed.length === 0);
    if (action.kind === "play") setGame({ ...game, selected: action.cards.map((card) => card.id), message: "已帮你选好一手牌" });
    else setGame({ ...game, selected: [], message: "没有能压过上家的牌，可以不要" });
  }

  function playSelected() {
    if (!game || selectedCards.length === 0) return;
    void gameAudio.play(soundForCards(selectedCards));
    const leader = game.lastPlayed.length === 0;
    const legal = leader ? analyzeHand(selectedCards) !== null : compareHands(selectedCards, game.lastPlayed) === "greater";
    if (!legal) {
      setGame({ ...game, message: "当前牌型无法压过上家" });
      return;
    }
    applyPlay("human", selectedCards);
  }

  function pass() {
    if (!game || game.currentSeat !== "human" || game.lastPlayed.length === 0) return;
    void gameAudio.play("pass");
    applyPass("human");
  }

  function runAiTurn(seat: Seat) {
    if (!game || game.currentSeat !== seat) return;
    const action = choosePlay(game.hands[seat], game.lastPlayed, game.lastPlayed.length === 0);
    if (action.kind === "pass") {
      void gameAudio.play("pass");
      applyPass(seat);
    } else {
      void gameAudio.play(soundForCards(action.cards));
      applyPlay(seat, action.cards);
    }
  }

  function applyPlay(seat: Seat, cards: Card[]) {
    setGame((current) => {
      if (!current) return current;
      const type = analyzeHand(cards);
      const nextHands = { ...current.hands, [seat]: removeCards(current.hands[seat], cards) };
      const explosive = type?.kind === "rocket" ? { rocket: 1, bomb: 0 } : type?.kind === "bomb" ? { rocket: 0, bomb: 1 } : { rocket: 0, bomb: 0 };
      const nextTurn = nextSeat(seat);
      const label = type?.kind === "rocket" ? "火箭" : type?.kind === "bomb" ? "炸弹" : `出牌 ${cards.length}张`;
      const next: GameState = {
        ...current,
        hands: nextHands,
        lastPlayed: cards,
        lastPlayedBy: seat,
        passCount: 0,
        selected: [],
        bombCount: current.bombCount + explosive.bomb,
        rocketCount: current.rocketCount + explosive.rocket,
        currentSeat: nextTurn,
        busy: false,
        lastActor: seat,
        lastActionLabel: label,
        actionSeq: current.actionSeq + 1,
        message: `${seatName(seat)} ${label}${nextTurn === "human" ? "，轮到你" : ""}`
      };
      if (nextHands[seat].length === 0) {
        if (!settlingGamesRef.current.has(current.gameId)) {
          settlingGamesRef.current.add(current.gameId);
          window.setTimeout(() => void settle(next, seat), 0);
        }
        return { ...next, stage: "settling", message: `${seatName(seat)} 出完了，正在结算` };
      }
      return next;
    });
  }

  function applyPass(seat: Seat) {
    setGame((current) => {
      if (!current) return current;
      const passCount = current.passCount + 1;
      if (passCount >= 2 && current.lastPlayedBy) {
        return {
          ...current,
          passCount: 0,
          lastPlayed: [],
          lastPlayedBy: null,
          busy: false,
          lastActor: current.lastPlayedBy,
          lastActionLabel: "重新出牌",
          actionSeq: current.actionSeq + 1,
          currentSeat: current.lastPlayedBy,
          message: `两家不要，${seatName(current.lastPlayedBy)} 重新出牌`
        };
      }
      const nextTurn = nextSeat(seat);
      return {
        ...current,
        passCount,
        busy: false,
        lastActor: seat,
        lastActionLabel: "不要",
        actionSeq: current.actionSeq + 1,
        currentSeat: nextTurn,
        message: `${seatName(seat)} 不要${nextTurn === "human" ? "，轮到你" : ""}`
      };
    });
  }

  async function settle(finalGame: GameState, winner: Seat) {
    if (!finalGame.landlord) return;
    const winnerSide = winner === finalGame.landlord ? "landlord" : "farmer";
    const userRole = finalGame.landlord === "human" ? "landlord" : "farmer";
    const result = winnerSide === userRole ? "win" : "lose";
    const localSettlement = calculateSettlement({
      userRole,
      result,
      robCount: finalGame.robCount,
      doubling: finalGame.doubling,
      bombCount: finalGame.bombCount,
      rocketCount: finalGame.rocketCount,
      springType: "none",
      balanceBefore: user.beans
    });
    const response = await api.settleGame(finalGame.gameId, {
      userRole,
      result,
      robCount: finalGame.robCount,
      doubling: finalGame.doubling,
      bombCount: finalGame.bombCount,
      rocketCount: finalGame.rocketCount,
      springType: "none",
      balanceBefore: user.beans,
      startedAt: finalGame.startedAt,
      endedAt: new Date().toISOString(),
      summary: { winner, winnerSide }
    });
    onUser({ ...user, beans: response.balanceAfter });
    setGame({
      ...finalGame,
      stage: "result",
      result: {
        title: result === "win" ? "本局胜利" : "本局失败",
        delta: response.actualDelta,
        before: response.balanceBefore,
        after: response.balanceAfter,
        multiplier: localSettlement.cappedMultiplier
      },
      message: result === "win" ? "赢了，再来一局" : "输了，下一局翻回来"
    });
    void gameAudio.play(result === "win" ? "win" : "lose");
  }

  function toggleAudio() {
    const nextEnabled = !(audioState.musicEnabled || audioState.sfxEnabled);
    gameAudio.setMusicEnabled(nextEnabled);
    gameAudio.setSfxEnabled(nextEnabled);
    setAudioState(gameAudio.snapshot());
    if (nextEnabled) void gameAudio.play("tap");
  }

  if (!game) {
    return (
      <main className="mobile-page game-page">
        <p className="loading-line">正在开局...</p>
      </main>
    );
  }

  return (
    <main className="game-page">
      <header className="game-topbar">
        <button className="ghost-button" onClick={onExit}>
          首页
        </button>
        <BeanBalance beans={user.beans} />
        <span>倍率 x{currentMultiplier(game)}</span>
        <button className="audio-button" type="button" aria-label={audioState.musicEnabled || audioState.sfxEnabled ? "关闭音效" : "开启音效"} onClick={toggleAudio}>
          {audioState.musicEnabled || audioState.sfxEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
      </header>

      <section className="table-area">
        <PlayerSeat name="左家" count={game.hands.leftAi.length} landlord={game.landlord === "leftAi"} active={game.currentSeat === "leftAi" && game.stage === "playing"} thinking={game.busy && game.currentSeat === "leftAi"} action={game.lastActor === "leftAi" ? game.lastActionLabel : ""} />
        <div className="kitty-row">{game.kitty.map((card) => <CardView key={card.id} card={card} hidden={game.stage === "bidding"} />)}</div>
        <PlayerSeat name="右家" count={game.hands.rightAi.length} landlord={game.landlord === "rightAi"} active={game.currentSeat === "rightAi" && game.stage === "playing"} thinking={game.busy && game.currentSeat === "rightAi"} action={game.lastActor === "rightAi" ? game.lastActionLabel : ""} />
        <div className="played-zone" data-action={game.actionSeq}>
          <p>{game.message}</p>
          <div className="played-cards" key={game.actionSeq}>{game.lastPlayed.map((card) => <CardView key={card.id} card={card} />)}</div>
        </div>
      </section>

      <section className={`hand-zone ${game.currentSeat === "human" && game.stage === "playing" ? "human-turn" : ""}`}>
        <div className="human-meta">
          <strong>
            你 {game.landlord === "human" ? "地主" : game.landlord ? "农民" : ""}
            {game.currentSeat === "human" && game.stage === "playing" && <b className="turn-pill">轮到你</b>}
          </strong>
          <span>{game.lastActor === "human" ? game.lastActionLabel : `${game.hands.human.length} 张`}</span>
        </div>
        <div className="hand-scroll" ref={handRef} data-card-count={game.hands.human.length}>
          {game.hands.human.map((card, index) => (
            <CardView
              key={card.id}
              card={card}
              selected={game.selected.includes(card.id)}
              onClick={() => toggleCard(card)}
              style={handCardStyle(index, game.hands.human.length, handWidth)}
            />
          ))}
        </div>
        <ActionBar
          game={game}
          user={user}
          selectedCount={game.selected.length}
          onBid={finishBidding}
          onDouble={finishDoubling}
          onSuggest={suggest}
          onPlay={playSelected}
          onPass={pass}
          onRestart={startNewGame}
        />
      </section>

      {game.stage === "result" && game.result && (
        <section className="result-sheet">
          <h2>{game.result.title}</h2>
          <strong className={game.result.delta >= 0 ? "win-delta" : "lose-delta"}>
            {game.result.delta >= 0 ? "+" : ""}
            {game.result.delta}
          </strong>
          <p>
            {game.result.before} → {game.result.after}，倍率 x{game.result.multiplier}
          </p>
          <button className="primary-button" onClick={startNewGame}>
            再来一局
          </button>
        </section>
      )}
    </main>
  );
}

function ActionBar({
  game,
  user,
  selectedCount,
  onBid,
  onDouble,
  onSuggest,
  onPlay,
  onPass,
  onRestart
}: {
  game: GameState;
  user: User;
  selectedCount: number;
  onBid: (call: boolean) => void;
  onDouble: (choice: DoublingChoice) => void;
  onSuggest: () => void;
  onPlay: () => void;
  onPass: () => void;
  onRestart: () => void;
}) {
  if (game.stage === "bidding") {
    if (game.busy) {
      return (
        <div className="action-bar">
          <button className="secondary-button" disabled>
            等待
          </button>
        </div>
      );
    }
    return (
      <div className="action-bar">
        <button className="primary-button" disabled={game.busy} onClick={() => onBid(true)}>
          叫地主
        </button>
        <button className="secondary-button" disabled={game.busy} onClick={() => onBid(false)}>
          不叫
        </button>
      </div>
    );
  }
  if (game.stage === "doubling") {
    if (game.busy) {
      return (
        <div className="action-bar">
          <button className="secondary-button" disabled>
            等待
          </button>
        </div>
      );
    }
    return (
      <div className="action-bar">
        <button className="secondary-button" disabled={game.busy} onClick={() => onDouble("none")}>
          不加倍
        </button>
        <button className="primary-button" disabled={game.busy || user.beans < 1000} onClick={() => onDouble("double")}>
          加倍
        </button>
        <button className="primary-button" disabled={game.busy || user.beans < 5000} onClick={() => onDouble("super_double")}>
          超级加倍
        </button>
      </div>
    );
  }
  if (game.stage === "result" || game.stage === "settling") {
    return (
      <div className="action-bar">
        <button className="secondary-button" onClick={onRestart}>
          重开
        </button>
      </div>
    );
  }
  return (
    <div className="action-bar">
      <button className="secondary-button" disabled={game.busy || game.currentSeat !== "human"} onClick={onSuggest}>
        提示
      </button>
      <button className="primary-button" disabled={game.busy || game.currentSeat !== "human" || selectedCount === 0} onClick={onPlay}>
        出牌
      </button>
      <button className="secondary-button" disabled={game.busy || game.currentSeat !== "human" || game.lastPlayed.length === 0} onClick={onPass}>
        不要
      </button>
    </div>
  );
}

function PlayerSeat({ name, count, landlord, active, thinking, action }: { name: string; count: number; landlord: boolean; active: boolean; thinking: boolean; action: string }) {
  return (
    <article className={`player-seat ${landlord ? "landlord" : ""} ${active ? "active" : ""} ${thinking ? "thinking" : ""}`}>
      <strong>{name}</strong>
      <span>{count} 张</span>
      {landlord && <b>地主</b>}
      {action && <em>{action}</em>}
    </article>
  );
}

function removeCards(hand: Card[], cards: Card[]): Card[] {
  const ids = new Set(cards.map((card) => card.id));
  return sortCards(hand.filter((card) => !ids.has(card.id)));
}

function nextSeat(seat: Seat): Seat {
  return seats[(seats.indexOf(seat) + 1) % seats.length];
}

function seatName(seat: Seat): string {
  return seat === "human" ? "你" : seat === "leftAi" ? "左家" : "右家";
}

function currentMultiplier(game: GameState): number {
  const doubleMap: Record<DoublingChoice, number> = { none: 1, double: 2, super_double: 4 };
  const double = Object.values(game.doubling).reduce((sum, choice) => sum * doubleMap[choice], 1);
  return Math.min(1024, 2 ** game.robCount * double * 2 ** (game.bombCount + game.rocketCount));
}

function withAction(game: GameState, seat: Seat, label: string, message: string): GameState {
  return {
    ...game,
    lastActor: seat,
    lastActionLabel: label,
    actionSeq: game.actionSeq + 1,
    message
  };
}

function doublingLabel(choice: DoublingChoice): string {
  if (choice === "double") return "加倍";
  if (choice === "super_double") return "超级加倍";
  return "不加倍";
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function aiDelay(): number {
  return 950 + Math.floor(Math.random() * 550);
}

function soundForCards(cards: Card[]): Parameters<typeof gameAudio.play>[0] {
  const type = analyzeHand(cards);
  if (type?.kind === "rocket") return "rocket";
  if (type?.kind === "bomb") return "bomb";
  return "play";
}

export function handCardStyle(index: number, count: number, containerWidth: number): CSSProperties {
  const cardWidth = containerWidth >= 620 ? 46 : 42;
  const edgeInset = 5;
  const available = Math.max(0, containerWidth - cardWidth - edgeInset * 2);
  const step = count <= 1 ? 0 : Math.min(cardWidth + 4, available / (count - 1));
  const rotation = count <= 1 ? 0 : (index - (count - 1) / 2) * 0.6;
  return {
    width: cardWidth,
    height: Math.round(cardWidth * 1.42),
    left: Math.round(edgeInset + index * step),
    zIndex: index + 1,
    transform: `rotate(${rotation}deg)`
  };
}
