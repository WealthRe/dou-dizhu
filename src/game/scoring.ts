export type SeatId = "human" | "leftAi" | "rightAi";
export type PlayerRole = "landlord" | "farmer";
export type Result = "win" | "lose";
export type DoublingChoice = "none" | "double" | "super_double";
export type SpringType = "none" | "spring" | "anti_spring";

export type SettlementInput = {
  userRole: PlayerRole;
  result: Result;
  robCount: number;
  doubling: Record<SeatId, DoublingChoice>;
  bombCount: number;
  rocketCount: number;
  springType: SpringType;
  balanceBefore: number;
};

export type Settlement = {
  baseBeans: number;
  rawMultiplier: number;
  cappedMultiplier: number;
  theoreticalDelta: number;
  actualDelta: number;
  balanceBefore: number;
  balanceAfter: number;
};

const doubleValue: Record<DoublingChoice, number> = {
  none: 1,
  double: 2,
  super_double: 4
};

export function calculateSettlement(input: SettlementInput): Settlement {
  const baseBeans = 100;
  const robMultiplier = 2 ** input.robCount;
  const doublingMultiplier = Object.values(input.doubling).reduce((product, choice) => product * doubleValue[choice], 1);
  const explosiveMultiplier = 2 ** (input.bombCount + input.rocketCount);
  const springMultiplier = input.springType === "none" ? 1 : 2;
  const rawMultiplier = robMultiplier * doublingMultiplier * explosiveMultiplier * springMultiplier;
  const cappedMultiplier = Math.min(rawMultiplier, 1024);
  const roleMultiplier = input.userRole === "landlord" ? 2 : 1;
  const unsignedDelta = baseBeans * roleMultiplier * cappedMultiplier;
  const theoreticalDelta = input.result === "win" ? unsignedDelta : -unsignedDelta;
  const actualDelta = theoreticalDelta >= 0 ? theoreticalDelta : -Math.min(input.balanceBefore, Math.abs(theoreticalDelta));
  const balanceAfter = Math.max(0, input.balanceBefore + actualDelta);
  return { baseBeans, rawMultiplier, cappedMultiplier, theoreticalDelta, actualDelta, balanceBefore: input.balanceBefore, balanceAfter };
}

export function doublingMultiplier(choice: DoublingChoice): number {
  return doubleValue[choice];
}
