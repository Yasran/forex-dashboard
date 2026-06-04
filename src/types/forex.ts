export const PAIRS = [
  "EUR/USD",
  "GBP/USD",
  "USD/JPY",
  "USD/CHF",
  "AUD/USD",
  "USD/CAD",
  "NZD/USD",
  "EUR/GBP",
  "EUR/JPY",
  "GBP/JPY",
] as const;

export type Pair = (typeof PAIRS)[number];

export type PairColors = Record<Pair, string>;

export type BasePrices = Record<Pair, number>;

export interface JournalEntry {
  id: number;
  pair: Pair;
  price: string;
  change: string;
  note: string;
  time: string;
}

export interface Snapshot {
  price: number;
  time: string;
  change: string;
}

export interface MiniSparklineProps {
  data: number[] | undefined;
  color: string;
}

export function isPair(value: string): value is Pair {
  return (PAIRS as readonly string[]).includes(value);
}

export function parseSavedPairs(raw: unknown): Pair[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is Pair => typeof v === "string" && isPair(v));
}

export function parseJournal(raw: unknown): JournalEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (e): e is JournalEntry =>
      typeof e === "object" &&
      e !== null &&
      typeof e.id === "number" &&
      typeof e.pair === "string" &&
      isPair(e.pair) &&
      typeof e.note === "string",
  );
}

export function parseSnapshots(raw: unknown): Partial<Record<Pair, Snapshot>> {
  if (typeof raw !== "object" || raw === null) return {};
  const result: Partial<Record<Pair, Snapshot>> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (
      isPair(key) &&
      typeof val === "object" &&
      val !== null &&
      "price" in val &&
      "time" in val &&
      "change" in val
    ) {
      result[key] = val as Snapshot;
    }
  }
  return result;
}
