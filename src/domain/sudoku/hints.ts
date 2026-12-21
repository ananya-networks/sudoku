export const DEFAULT_HINT_BALANCE = 5;
export const MAX_HINT_BALANCE = 25;
export const MAX_DAILY_EARNED_HINTS = 10;
export const WINS_PER_HINT = 3;

export interface HintInventory {
  readonly balance: number;
  readonly winsTowardNextHint: number;
  readonly dailyEarned: number;
  readonly dailyEarnedOn: string | null;
}

/** Format a local calendar date key as YYYY-MM-DD for daily earning caps. */
export function getLocalDateKey(now: Date = new Date()): string {
  const year = String(now.getFullYear()).padStart(4, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Create the initial Version 1 hint inventory with 5 starting hints. */
export function createHintInventory(balance: number = DEFAULT_HINT_BALANCE): HintInventory {
  return {
    balance: clamp(balance, 0, MAX_HINT_BALANCE),
    winsTowardNextHint: 0,
    dailyEarned: 0,
    dailyEarnedOn: null,
  };
}

/** Spend one held hint without altering daily earning progress. */
export function spendHint(inventory: HintInventory): HintInventory {
  if (inventory.balance <= 0) {
    return inventory;
  }

  return {
    ...inventory,
    balance: inventory.balance - 1,
  };
}

/**
 * Record one completed puzzle win toward earning hints:
 * 1 hint per 3 wins, max 10 earned per local calendar day, max 25 held.
 */
export function recordWinForHints(inventory: HintInventory, now: Date = new Date()): HintInventory {
  const today = getLocalDateKey(now);
  const dailyEarned = inventory.dailyEarnedOn === today ? clamp(inventory.dailyEarned, 0, MAX_DAILY_EARNED_HINTS) : 0;
  const nextWins = inventory.winsTowardNextHint + 1;

  if (nextWins < WINS_PER_HINT) {
    return {
      ...inventory,
      winsTowardNextHint: nextWins,
      dailyEarned,
      dailyEarnedOn: today,
    };
  }

  const canEarn = dailyEarned < MAX_DAILY_EARNED_HINTS && inventory.balance < MAX_HINT_BALANCE;
  return {
    balance: canEarn ? inventory.balance + 1 : inventory.balance,
    winsTowardNextHint: 0,
    dailyEarned: canEarn ? dailyEarned + 1 : dailyEarned,
    dailyEarnedOn: today,
  };
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, Math.trunc(value)));
}
