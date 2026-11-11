import * as fs from 'fs';
import * as path from 'path';

import { EVENT_SCHEMA } from '../events';

const SRC = path.resolve(__dirname, '../..');

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      walk(p, out);
    } else if (/\.tsx?$/.test(entry.name)) out.push(p);
  }
  return out;
}

const files = walk(SRC).filter((f) => !f.endsWith('.test.ts') && !f.endsWith('.test.tsx'));
const sources = files.map((f) => ({
  file: path.relative(SRC, f),
  text: fs.readFileSync(f, 'utf8'),
}));
const all = sources.map((s) => s.text).join('\n');

const camel = (s: string) => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
const helperNames = new Set(Object.keys(EVENT_SCHEMA).map(camel));

/** Returns the argument text of each `ev.<name>(...)` call (balanced parens). */
function evCalls(): { file: string; name: string; args: string }[] {
  const calls: { file: string; name: string; args: string }[] = [];
  for (const { file, text } of sources) {
    const re = /\bev\.([A-Za-z0-9_]+)\(/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      let depth = 1;
      let i = re.lastIndex;
      while (i < text.length && depth > 0) {
        if (text[i] === '(') depth++;
        else if (text[i] === ')') depth--;
        i++;
      }
      calls.push({ file, name: m[1]!, args: text.slice(re.lastIndex, i - 1) });
    }
  }
  return calls;
}

describe('analytics call sites', () => {
  const calls = evCalls();

  it('finds call sites', () => {
    expect(calls.length).toBeGreaterThan(30);
  });

  it('every ev.<helper> used exists in the schema', () => {
    const unknown = calls.filter((c) => !helperNames.has(c.name));
    expect(unknown.map((c) => `${c.file}: ev.${c.name}`)).toEqual([]);
  });

  it('no ev.* call passes free-text looking props', () => {
    const bad = calls.filter((c) =>
      /(^|[{,\s])(name|names|word|words|text|guess|playerName|playerNames|customWord)\s*[:,}]/.test(
        c.args,
      ),
    );
    expect(bad.map((c) => `${c.file}: ev.${c.name}(${c.args.trim()})`)).toEqual([]);
  });

  it('no schema property is named like free text', () => {
    const banned = /^(name|names|word|words|text|guess|player_name|player_names|custom_word)$/;
    for (const [event, props] of Object.entries(EVENT_SCHEMA)) {
      for (const key of Object.keys(props)) expect(`${event}.${key}`).not.toMatch(banned);
    }
  });

  const SPEC_EVENTS = [
    'app_open',
    'app_first_open',
    'onboarding_started',
    'onboarding_completed',
    'onboarding_skipped',
    'language_selected',
    'howto_opened',
    'home_new_game',
    'setup_started',
    'setup_players_count_changed',
    'setup_spies_mode_changed',
    'setup_categories_changed',
    'setup_difficulty_changed',
    'setup_timer_changed',
    'custom_word_added',
    'custom_word_removed',
    'game_started',
    'reveal_started',
    'card_revealed',
    'card_hidden',
    'reveal_completed',
    'discussion_started',
    'timer_started',
    'timer_paused',
    'timer_finished',
    'vote_started',
    'vote_submitted',
    'spy_last_chance_shown',
    'spy_guess_submitted',
    'round_completed',
    'scoreboard_viewed',
    'next_round_clicked',
    'settings_changed',
    'stats_viewed',
    'stats_reset',
    'game_ended',
    'review_prompt_shown',
    'app_background',
    'app_foreground',
    'screen_viewed',
    'button_pressed',
    'error_shown',
    'word_bank_empty_warning',
    'storage_error',
    'i18n_missing_key',
    'rtl_reload',
  ];

  it.each(SPEC_EVENTS)('%s is in the schema and has a call site', (event) => {
    expect(event in EVENT_SCHEMA).toBe(true);
    const viaHelper = new RegExp(`\\bev\\.${camel(event)}\\(`).test(all);
    const viaTrack = new RegExp(`\\btrack\\(\\s*['"]${event}['"]`).test(all);
    expect(viaHelper || viaTrack).toBe(true);
  });
});
