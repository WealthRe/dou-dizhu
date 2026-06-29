import { simulateGame } from "./simulate";

const total = Number(process.argv[2] ?? 1000);
for (let seed = 1; seed <= total; seed += 1) {
  simulateGame(seed);
}
console.log(`Simulated ${total} games successfully.`);
