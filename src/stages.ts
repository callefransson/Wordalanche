/** Everything that changes from stage to stage. Tune the difficulty here. */
export interface Scene {
  name: string;
  sky: [string, string]; orb: string; far: string; near: string; trees: string; ground: string;
  /** The planks around the board: [plank, gap]. */
  wall: [string, string];
}
const SCENES: Scene[] = [
  { name: "Skymning", sky: ["#17324a", "#4f7f92"], orb: "#f7e7c0", far: "#3f6c80", near: "#2f586b", trees: "#1f4152", ground: "#c9dde4", wall: ["#8c2b1f", "#6d1f16"] },
  { name: "Norrsken", sky: ["#0d2b33", "#2f9c7c"], orb: "#d9f7e4", far: "#23705f", near: "#18564c", trees: "#0e3a36", ground: "#bfe3d6", wall: ["#17594d", "#0f4138"] },
  { name: "Midnatt", sky: ["#1b1440", "#54469a"], orb: "#ece6ff", far: "#40357c", near: "#312863", trees: "#201a48", ground: "#c8c2e6", wall: ["#3c2f7a", "#2b215c"] },
  { name: "Gryning", sky: ["#6a3f73", "#ef9a94"], orb: "#fff0d2", far: "#b56d86", near: "#8f5273", trees: "#633a5b", ground: "#f6d9d6", wall: ["#9c3f62", "#7a2d4b"] },
  { name: "Vinterdag", sky: ["#2f7fb8", "#8fc8e4"], orb: "#fff7d6", far: "#6ba6c6", near: "#4c8aad", trees: "#2b6280", ground: "#eef7fb", wall: ["#1f6290", "#164a6f"] },
  { name: "Solnedgång", sky: ["#7c2648", "#f08a3c"], orb: "#ffe27a", far: "#b8502f", near: "#8f3a2c", trees: "#5e2427", ground: "#f3c9a0", wall: ["#b3491c", "#8c3512"] },
  { name: "Storm", sky: ["#20262c", "#66737c"], orb: "#aeb9bf", far: "#505c65", near: "#3e4850", trees: "#272f35", ground: "#aab6bc", wall: ["#46525a", "#333d44"] },
  { name: "Eldnatt", sky: ["#1c0a10", "#a3202a"], orb: "#ff9d52", far: "#701824", near: "#52111c", trees: "#2c0a11", ground: "#c96a55", wall: ["#5e101b", "#410a12"] },
];
export interface Stage {
  scene: Scene;
  /** Words to find before the next stage. */ goal: number;
  /** Seconds between two drops. */ pace: number;
  /** Rows per second. */ speed: number;
  /** Shortest accepted word. */ min: number;
  /** Chance that the coming drops spell a word side by side. */ gift: number;
  /** Lengths of those words. */ gifts: [number, number];
  /** How many of the most common words those are picked from. */ known: number;
  /** Extra weight on valuable letters; negative makes them rarer. */ spice: number;
}
export function stage(n: number): Stage {
  const i = n - 1;
  return {
    scene: SCENES[i % SCENES.length],
    goal: Math.min(16, 6 + 2 * n),
    pace: Math.max(0.8, 2.8 * 0.87 ** i),
    speed: Math.min(8, 2.6 + 0.45 * i),
    min: n < 4 ? 2 : n < 7 ? 3 : 4,
    gift: Math.max(0.1, 0.9 - 0.2 * i),
    gifts: ([[3, 4], [3, 5], [4, 5], [4, 6]] as [number, number][])[i] ?? [5, 7],
    known: Math.min(9000, 1200 * 1.7 ** i),
    spice: Math.min(1.6, -0.6 + 0.3 * i),
  };
}
