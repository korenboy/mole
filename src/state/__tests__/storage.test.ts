import AsyncStorage from '@react-native-async-storage/async-storage';

import { ev } from '../../analytics';
import { createPersistStorage } from '../../storage';

/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../../analytics', () => ({ ev: { storageError: jest.fn() } }));

const err = ev.storageError as jest.Mock;

describe('createPersistStorage', () => {
  beforeEach(() => err.mockReset());
  it('round-trips values', async () => {
    const s = createPersistStorage('stats');
    await s.setItem('k', 'v');
    expect(await s.getItem('k')).toBe('v');
    await s.removeItem('k');
    expect(await s.getItem('k')).toBeNull();
    expect(err).not.toHaveBeenCalled();
  });
  it('catches and reports errors', async () => {
    const s = createPersistStorage('history');
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('x'));
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('x'));
    jest.spyOn(AsyncStorage, 'removeItem').mockRejectedValueOnce(new Error('x'));
    expect(await s.getItem('k')).toBeNull();
    await s.setItem('k', 'v');
    await s.removeItem('k');
    expect(err.mock.calls).toEqual([
      [{ operation: 'read', store: 'history' }],
      [{ operation: 'write', store: 'history' }],
      [{ operation: 'remove', store: 'history' }],
    ]);
  });
  it('survives a throwing reporter', async () => {
    err.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('x'));
    expect(await createPersistStorage('other').getItem('k')).toBeNull();
  });
});
