export const typeNames = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'] as const;
type ElementType = typeof typeNames[number];
type Stats = [hp: number, offense: number, defense: number, speed: number, recovery: number];

export type StockProfile = {
  ticker: string;
  name: string;
  offense: [ElementType, ElementType];
  defense: [ElementType, ElementType];
  stats: Stats;
};

// Types and data for the public demonstration. The stats are illustrative inputs.
export const stockProfiles: StockProfile[] = [
  { ticker: 'QQQ', name: 'Nasdaq-100 fund', offense: ['Normal', 'Electric'], defense: ['Electric', 'Dragon'], stats: [68, 71, 52, 52, 8] },
  { ticker: 'LMT', name: 'Lockheed Martin', offense: ['Water', 'Fire'], defense: ['Steel', 'Grass'], stats: [62, 57, 72, 40, 63] },
  { ticker: 'RTX', name: 'RTX Corporation', offense: ['Water', 'Fire'], defense: ['Steel', 'Grass'], stats: [70, 68, 72, 44, 51] },
  { ticker: 'NOC', name: 'Northrop Grumman', offense: ['Water', 'Fire'], defense: ['Steel', 'Grass'], stats: [59, 41, 72, 37, 54] },
  { ticker: 'SPY', name: 'S&P 500 fund', offense: ['Normal', 'Dark'], defense: ['Psychic', 'Dragon'], stats: [78, 65, 69, 50, 20] },
  { ticker: 'XOM', name: 'Exxon Mobil', offense: ['Water', 'Rock'], defense: ['Fire', 'Grass'], stats: [74, 60, 68, 54, 76] },
];

export const macroBosses: [string, ElementType][] = [
  ['Interest Rates', 'Ground'],
  ['Inflation', 'Fire'],
  ['Recession', 'Dark'],
  ['Energy Shock', 'Rock'],
  ['War', 'Steel'],
  ['Regulation', 'Psychic'],
  ['Supply Chain', 'Poison'],
  ['Infrastructure', 'Water'],
  ['Systemic Crisis', 'Dragon'],
  ['Technology', 'Electric'],
  ['Financial System', 'Ghost'],
];

const matchups = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.5, 0, 1, 1, 0.5, 1],
  [1, 0.5, 0.5, 1, 2, 2, 1, 1, 1, 1, 1, 2, 0.5, 1, 0.5, 1, 2, 1],
  [1, 2, 0.5, 1, 0.5, 1, 1, 1, 2, 1, 1, 1, 2, 1, 0.5, 1, 1, 1],
  [1, 1, 2, 0.5, 0.5, 1, 1, 1, 0, 2, 1, 1, 1, 1, 0.5, 1, 1, 1],
  [1, 0.5, 2, 1, 0.5, 1, 1, 0.5, 2, 0.5, 1, 0.5, 2, 1, 0.5, 1, 0.5, 1],
  [1, 0.5, 0.5, 1, 2, 0.5, 1, 1, 2, 2, 1, 1, 1, 1, 2, 1, 0.5, 1],
  [2, 1, 1, 1, 1, 2, 1, 0.5, 1, 0.5, 0.5, 0.5, 2, 0, 1, 2, 2, 0.5],
  [1, 1, 1, 1, 2, 1, 1, 0.5, 0.5, 1, 1, 1, 0.5, 0.5, 1, 1, 0, 2],
  [1, 2, 1, 2, 0.5, 1, 1, 2, 1, 0, 1, 0.5, 2, 1, 1, 1, 2, 1],
  [1, 1, 1, 0.5, 2, 1, 2, 1, 1, 1, 1, 2, 0.5, 1, 1, 1, 0.5, 1],
  [1, 1, 1, 1, 1, 1, 2, 2, 1, 1, 0.5, 1, 1, 1, 1, 0, 0.5, 1],
  [1, 0.5, 1, 1, 2, 1, 0.5, 0.5, 1, 0.5, 2, 1, 1, 0.5, 1, 2, 0.5, 0.5],
  [1, 2, 1, 1, 1, 2, 0.5, 1, 0.5, 2, 1, 2, 1, 1, 1, 1, 0.5, 1],
  [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 0.5, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 0.5, 0],
  [1, 1, 1, 1, 1, 1, 0.5, 1, 1, 1, 2, 1, 1, 2, 1, 0.5, 1, 0.5],
  [1, 0.5, 0.5, 0.5, 1, 2, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 0.5, 2],
  [1, 0.5, 1, 1, 1, 1, 2, 0.5, 1, 1, 1, 1, 1, 1, 2, 2, 0.5, 1],
];
const offensePoints: Record<number, number> = { 0.25: -4, 0.5: -2, 1: 1, 2: 2, 4: 4 };
const defensePoints: Record<number, number> = { 0.25: 4, 0.5: 2, 1: 1, 2: -2, 4: -4 };

function multiplier(attacking: ElementType, defending: ElementType) {
  return matchups[typeNames.indexOf(attacking)][typeNames.indexOf(defending)];
}

function adjust(points: number, stat: number) {
  return points * (1 + Math.sign(points) * (stat - 50) / 100);
}

export function stockMatchup(stock: StockProfile, bossType: ElementType) {
  const [hp, offense, defense, speed, recovery] = stock.stats;
  const outgoing = stock.offense.reduce((product, type) => product * multiplier(type, bossType), 1);
  const incoming = stock.defense.reduce((product, type) => product * multiplier(bossType, type), 1);
  const attack = adjust(offensePoints[outgoing] ?? 0, 0.85 * offense + 0.15 * speed);
  const guard = adjust(defensePoints[incoming] ?? 0, 0.4 * hp + 0.5 * defense + 0.1 * recovery);
  return { attack, guard, incoming, outgoing, fit: 50 + (attack + guard) * 4 };
}
