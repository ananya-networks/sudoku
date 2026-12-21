import {
  createHintInventory,
  DEFAULT_HINT_BALANCE,
  getLocalDateKey,
  MAX_DAILY_EARNED_HINTS,
  MAX_HINT_BALANCE,
  recordWinForHints,
  spendHint,
} from './hints';

describe('hint inventory earning and limits', () => {
  it('starts with 5 hints by default', () => {
    expect(DEFAULT_HINT_BALANCE).toBe(5);
    expect(createHintInventory()).toEqual({
      balance: 5,
      winsTowardNextHint: 0,
      dailyEarned: 0,
      dailyEarnedOn: null,
    });
  });

  it('earns one hint per three wins and resets daily count on a new local calendar day', () => {
    const dayOne = new Date(2026, 11, 21, 23, 30, 0);
    const dayTwo = new Date(2026, 11, 22, 0, 15, 0);
    let inventory = createHintInventory(0);

    inventory = recordWinForHints(inventory, dayOne);
    expect(inventory).toEqual({
      balance: 0,
      winsTowardNextHint: 1,
      dailyEarned: 0,
      dailyEarnedOn: getLocalDateKey(dayOne),
    });

    inventory = recordWinForHints(inventory, dayOne);
    expect(inventory.winsTowardNextHint).toBe(2);
    expect(inventory.balance).toBe(0);

    inventory = recordWinForHints(inventory, dayOne);
    expect(inventory).toEqual({
      balance: 1,
      winsTowardNextHint: 0,
      dailyEarned: 1,
      dailyEarnedOn: getLocalDateKey(dayOne),
    });

    inventory = recordWinForHints(inventory, dayTwo);
    expect(inventory).toEqual({
      balance: 1,
      winsTowardNextHint: 1,
      dailyEarned: 0,
      dailyEarnedOn: getLocalDateKey(dayTwo),
    });
  });

  it('caps daily earnings at 10 hints while allowing held hints to be spent', () => {
    const day = new Date(2026, 11, 21, 12, 0, 0);
    let inventory = createHintInventory(2);

    for (let win = 0; win < 33; win += 1) {
      inventory = recordWinForHints(inventory, day);
    }

    expect(inventory.dailyEarned).toBe(MAX_DAILY_EARNED_HINTS);
    expect(inventory.balance).toBe(12);
    expect(inventory.winsTowardNextHint).toBe(0);

    const spent = spendHint(inventory);
    expect(spent.balance).toBe(11);
    expect(spent.dailyEarned).toBe(MAX_DAILY_EARNED_HINTS);
  });

  it('carries unused hints forward up to a maximum balance of 25', () => {
    const dayOne = new Date(2026, 11, 21, 12, 0, 0);
    const dayTwo = new Date(2026, 11, 22, 12, 0, 0);
    let inventory = createHintInventory(24);

    for (let win = 0; win < 6; win += 1) {
      inventory = recordWinForHints(inventory, dayOne);
    }
    expect(inventory.balance).toBe(MAX_HINT_BALANCE);
    expect(inventory.dailyEarned).toBe(1);

    for (let win = 0; win < 3; win += 1) {
      inventory = recordWinForHints(inventory, dayTwo);
    }
    expect(inventory.balance).toBe(MAX_HINT_BALANCE);
    expect(inventory.dailyEarned).toBe(0);
  });
});
