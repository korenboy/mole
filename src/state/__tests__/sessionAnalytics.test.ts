import { ev } from '../../analytics';
import { settings } from '../../engine/__tests__/fixtures';
import { __resetGameIndexForTests, getGameIndexInSession, useGameStore } from '..';

/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../../words', () => ({
  getWordBank: () => require('../../engine/__tests__/fixtures').BANK,
}));
jest.mock('../../analytics', () => {
  const handler = { get: (t: Record<string, jest.Mock>, k: string) => (t[k] ??= jest.fn()) };
  return { ev: new Proxy({}, handler), clearDiagnostics: jest.fn(), clearAnonId: jest.fn() };
});

const evm = ev as unknown as Record<string, jest.Mock>;
const g = () => useGameStore.getState();
const mk = () => settings({ playerNames: ['A', 'B', 'C', 'D'] });

describe('session analytics', () => {
  beforeEach(() => {
    g().endGame({ report: false });
    __resetGameIndexForTests();
    Object.values(evm).forEach((m) => m.mockClear());
  });

  it('numbers games within the session, starting at 1', () => {
    expect(getGameIndexInSession()).toBe(0);
    expect(g().startGame(mk()).ok).toBe(true);
    expect(evm.gameStarted!.mock.calls[0]![0].game_index_in_session).toBe(1);
    g().endGame({ report: false });
    expect(g().startGame(mk()).ok).toBe(true);
    expect(evm.gameStarted!.mock.calls[1]![0].game_index_in_session).toBe(2);
  });

  it('does not count a game that failed to start', () => {
    expect(g().startGame(settings({ playerNames: ['A'] })).ok).toBe(false);
    expect(getGameIndexInSession()).toBe(0);
    expect(evm.gameStarted).not.toHaveBeenCalled();
  });

  it('game_abandoned fires once with the step, and not game_ended, on a mid-round end', () => {
    g().startGame(mk());
    g().endGame();
    expect(evm.gameAbandoned).toHaveBeenCalledTimes(1);
    expect(evm.gameAbandoned).toHaveBeenCalledWith({ step_name: 'reveal', players: 4 });
    expect(evm.gameEnded).not.toHaveBeenCalled();
  });

  it('endGame with report:false (data reset, change settings) sends neither event', () => {
    g().startGame(mk());
    g().endGame({ report: false });
    expect(evm.gameAbandoned).not.toHaveBeenCalled();
    expect(evm.gameEnded).not.toHaveBeenCalled();
  });

  it('starting a game over one in progress reports the old one as abandoned once', () => {
    g().startGame(mk());
    g().startGame(mk());
    expect(evm.gameAbandoned).toHaveBeenCalledTimes(1);
    expect(evm.gameStarted).toHaveBeenCalledTimes(2);
  });

  it('does not report anything when idle', () => {
    g().endGame();
    expect(evm.gameAbandoned).not.toHaveBeenCalled();
    expect(evm.gameEnded).not.toHaveBeenCalled();
  });
});
