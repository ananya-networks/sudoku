import { assignNextPuzzle, createDifficultyProgress, recordPuzzleOutcome } from './progression';

describe('mode puzzle rotation', () => {
  const easyPuzzles = ['easy-1', 'easy-2', 'easy-3'].map((id) => ({ id, difficulty: 'easy' as const }));

  it('chooses a random unused puzzle and does not repeat before the pool is exhausted', () => {
    let progress = createDifficultyProgress('easy');
    const assignedIds: string[] = [];

    for (const randomValue of [0, 0, 0]) {
      const assignment = assignNextPuzzle(progress, easyPuzzles, () => randomValue);
      expect(assignment).not.toBeNull();
      if (!assignment) {
        return;
      }

      assignedIds.push(assignment.puzzleId);
      const outcome = recordPuzzleOutcome(assignment.progress, assignment.puzzleId, 'won');
      expect(outcome.winRecorded).toBe(true);
      progress = outcome.progress;
    }

    expect(assignedIds).toEqual(easyPuzzles.map(({ id }) => id));
    expect(new Set(assignedIds).size).toBe(easyPuzzles.length);

    const nextCycle = assignNextPuzzle(progress, easyPuzzles, () => 0.99);
    expect(nextCycle?.puzzleId).toBe('easy-3');
    expect(nextCycle?.progress.usedPuzzleIds).toEqual(['easy-3']);
  });

  it('keeps a lost puzzle assigned for restart, then consumes an abandoned puzzle', () => {
    const assigned = assignNextPuzzle(createDifficultyProgress('easy'), easyPuzzles, () => 0);
    expect(assigned?.puzzleId).toBe('easy-1');
    if (!assigned) {
      return;
    }

    const lost = recordPuzzleOutcome(assigned.progress, assigned.puzzleId, 'lost');
    expect(lost.winRecorded).toBe(false);
    expect(lost.progress.assignedPuzzleId).toBe('easy-1');
    expect(assignNextPuzzle(lost.progress, easyPuzzles)?.puzzleId).toBe('easy-1');

    const abandoned = recordPuzzleOutcome(lost.progress, 'easy-1', 'abandoned');
    expect(abandoned.winRecorded).toBe(false);
    expect(abandoned.progress.assignedPuzzleId).toBeNull();
    expect(abandoned.progress.usedPuzzleIds).toEqual(['easy-1']);
    expect(assignNextPuzzle(abandoned.progress, easyPuzzles, () => 0)?.puzzleId).toBe('easy-2');
  });

  it('keeps each difficulty pool independent and rejects duplicate outcome recording', () => {
    const easyAssignment = assignNextPuzzle(createDifficultyProgress('easy'), easyPuzzles, () => 0);
    const beginnerProgress = createDifficultyProgress('beginner');
    expect(easyAssignment).not.toBeNull();
    if (!easyAssignment) {
      return;
    }

    const won = recordPuzzleOutcome(easyAssignment.progress, easyAssignment.puzzleId, 'won');
    expect(won.winRecorded).toBe(true);
    expect(won.progress.assignedPuzzleId).toBeNull();
    expect(recordPuzzleOutcome(won.progress, easyAssignment.puzzleId, 'won')).toEqual({
      progress: won.progress,
      winRecorded: false,
    });
    expect(beginnerProgress.usedPuzzleIds).toEqual([]);
    expect(beginnerProgress.assignedPuzzleId).toBeNull();
  });

  it('returns null for an empty pool and deduplicates repeated catalog IDs', () => {
    const progress = createDifficultyProgress('medium');
    expect(assignNextPuzzle(progress, [])).toBeNull();
    const assignment = assignNextPuzzle(
      progress,
      [
        { id: 'medium-1', difficulty: 'medium' },
        { id: 'medium-1', difficulty: 'medium' },
        { id: 'easy-1', difficulty: 'easy' },
      ],
      () => 0.99,
    );
    expect(assignment?.puzzleId).toBe('medium-1');
  });
});
