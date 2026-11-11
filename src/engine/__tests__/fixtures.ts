import type { CustomWord, GameSettings, WordBank } from '../types';

export const BANK: WordBank = {
  language: 'en',
  categories: [
    {
      id: 'food',
      names: { en: 'Food', he: 'אוכל' },
      words: {
        easy: ['Pizza', 'Apple', 'Bread'],
        medium: ['Sushi', 'Lasagna', 'Falafel'],
        hard: ['Ratatouille', 'Gnocchi'],
      },
    },
    {
      id: 'animals',
      names: { en: 'Animals', he: 'חיות' },
      words: {
        easy: ['Dog', 'Cat'],
        medium: ['Giraffe', 'Penguin', 'Dolphin'],
        hard: ['Axolotl'],
      },
    },
    {
      id: 'sports',
      names: { en: 'Sports', he: 'ספורט' },
      words: { easy: ['Football'], medium: ['Tennis'], hard: [] },
    },
  ],
};

export const CUSTOM: CustomWord[] = [
  { id: '1', text: 'Grandma', lang: 'en', createdAt: 1 },
  { id: '2', text: 'סבתא', lang: 'he', createdAt: 2 },
  { id: '3', text: ' pizza ', lang: 'en', createdAt: 3 },
];

export function settings(over: Partial<GameSettings> = {}): GameSettings {
  return {
    playerNames: ['A', 'B', 'C', 'D', 'E'],
    spyMode: 'auto',
    manualSpyCount: 1,
    categoryIds: ['food', 'animals'],
    difficulty: 'mixed',
    timerMinutes: 5,
    language: 'en',
    ...over,
  };
}
