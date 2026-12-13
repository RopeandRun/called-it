/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import list from '../content/blocked-words.json';

test('the server word list matches the app word list', () => {
  const sql = readFileSync(new URL('../../supabase/migrations/20261213000000_called_it.sql', import.meta.url), 'utf8');
  const fn = sql.slice(sql.indexOf('function public.has_blocked_words'), sql.indexOf('-- ----', sql.indexOf('function public.has_blocked_words')));
  const arrays = [...fn.matchAll(/array\[([^\]]+)\]/g)].map((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).sort());
  assert.deepEqual(arrays[0], [...list.words].sort());
  assert.deepEqual(arrays[1], [...list.stems].sort());
});
