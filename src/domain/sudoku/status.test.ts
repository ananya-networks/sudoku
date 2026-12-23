import { DIFFICULTY_MODES } from './types';
import { createInitialGameStatusByMode, createModeGameStatus, isPerfectWin, recordGameOutcomeStatus } from './status';

describe('per-mode game status', () => {
  it('initializes all six modes with zero wins and null best time', () => {
    const statusByMode = createInitialGameStatusByMode();

    expect(Object.keys(statusByMode)).toEqual([...DIFFICULTY_MODES]);
    for (const mode of DIFFICULTY_MODES) {
      expect(statusByMode[mode]).toEqual({
        mode,
        gamesWon: 0,
        perfectWins: 0,
        bestTimeSeconds: null,
      });
    }
  });

  it('records wins, perfect wins, and fastest best time across wins', () => {
    let status = createModeGameStatus('beginner');

    status = recordGameOutcomeStatus(status, {
      mistakes: 0,
      hintsUsed: 0,
      completion: { status: 'won', completedAt: 100, elapsedSeconds: 95 },
    });
    expect(status).toEqual({
      mode: 'beginner',
      gamesWon: 1,
      perfectWins: 1,
      bestTimeSeconds: 95,
    });

    // Win with a mistake is not a perfect win, but updates best time if faster
    status = recordGameOutcomeStatus(status, {
      mistakes: 1,
      hintsUsed: 0,
      completion: { status: 'won', completedAt: 200, elapsedSeconds: 63 },
    });
    expect(status).toEqual({
      mode: 'beginner',
      gamesWon: 2,
      perfectWins: 1,
      bestTimeSeconds: 63,
    });

    // Win using a Smart Hint is not a perfect win, and slower time does not overwrite best time
    status = recordGameOutcomeStatus(status, {
      mistakes: 0,
      hintsUsed: 1,
      completion: { status: 'won', completedAt: 300, elapsedSeconds: 140 },
    });
    expect(status).toEqual({
      mode: 'beginner',
      gamesWon: 3,
      perfectWins: 1,
      bestTimeSeconds: 63,
    });
  });

  it('does not record lost, abandoned, or in-progress attempts', () => {
    const initial = createModeGameStatus('hard');

    expect(
      recordGameOutcomeStatus(initial, {
        mistakes: 5,
        hintsUsed: 0,
        completion: { status: 'lost', completedAt: 100, reason: 'mistake-limit' },
      }),
    ).toBe(initial);

    expect(
      recordGameOutcomeStatus(initial, {
        mistakes: 0,
        hintsUsed: 0,
        completion: { status: 'abandoned', completedAt: 100 },
      }),
    ).toBe(initial);

    expect(
      recordGameOutcomeStatus(initial, {
        mistakes: 0,
        hintsUsed: 0,
        completion: { status: 'in-progress' },
      }),
    ).toBe(initial);
  });

  it('evaluates perfect win eligibility only on won sessions with 0 mistakes and 0 hints', () => {
    expect(
      isPerfectWin({
        mistakes: 0,
        hintsUsed: 0,
        completion: { status: 'won', completedAt: 1, elapsedSeconds: 30 },
      }),
    ).toBe(true);
    expect(
      isPerfectWin({
        mistakes: 1,
        hintsUsed: 0,
        completion: { status: 'won', completedAt: 1, elapsedSeconds: 30 },
      }),
    ).toBe(false);
    expect(
      isPerfectWin({
        mistakes: 0,
        hintsUsed: 1,
        completion: { status: 'won', completedAt: 1, elapsedSeconds: 30 },
      }),
    ).toBe(false);
    expect(
      isPerfectWin({
        mistakes: 0,
        hintsUsed: 0,
        completion: { status: 'lost', completedAt: 1, reason: 'mistake-limit' },
      }),
    ).toBe(false);
  });
});
