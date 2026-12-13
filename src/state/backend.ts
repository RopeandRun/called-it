// The Supabase project "called-it". The publishable key is meant to ship in the app:
// every table is locked down by row level security (supabase/migrations).
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

export const SUPABASE_URL = 'https://vpdavvewzyyzrcpvfruq.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_TbToAJ03cMu2zpZq2KuBbw_fkiys4OP';

const isServer = typeof window === 'undefined' && Platform.OS === 'web';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: isServer ? undefined : AsyncStorage,
    autoRefreshToken: !isServer,
    persistSession: !isServer,
    detectSessionInUrl: false,
  },
});

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (s) => {
    if (s === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** A friendly line for an error from Supabase or the network. */
export function errorText(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e);
  if (/blocked|has_blocked_words|check constraint "(players|pitches|groups)_(name|text)_check"/i.test(msg)) {
    return "Let's keep it friendly. Try different words.";
  }
  if (/row-level security|permission denied/i.test(msg)) return "That can't be changed now. Votes may be locked.";
  if (/Failed to fetch|Network request failed|NetworkError|fetch failed/i.test(msg)) return "Can't reach the server. Check your connection.";
  if (/anonymous_provider_disabled|Anonymous sign-ins are disabled/i.test(msg)) return 'Sign-in is switched off on the server. Ask the host.';
  return msg || 'Something went wrong.';
}
