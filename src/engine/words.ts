// Client side of the word filter. The server checks the same list (has_blocked_words in
// supabase/migrations), so this is only for a friendly message before sending.
import list from '../content/blocked-words.json';

export function hasBlockedWords(text: string): boolean {
  const words = text
    .toLowerCase()
    .replace(/[013457@$]/g, (c) => ({ '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' })[c] ?? c)
    .replace(/[^a-z]+/g, ' ')
    .trim()
    .split(' ');
  return words.some((w) => list.words.includes(w) || list.stems.some((s) => w.startsWith(s)));
}
