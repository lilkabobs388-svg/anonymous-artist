import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

// Both values are public by design: the database rules decide what they can do.
export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? "https://sfwyrhcalynyzyavxtzd.supabase.co",
  process.env.EXPO_PUBLIC_SUPABASE_KEY ?? "sb_publishable_8Upj7DNmBt842ftHfidPLw_cgIUmMIz",
  { auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } },
);

/** Signs this device in anonymously once; the same identity is reused after a refresh. */
export async function signIn(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;
  const result = await supabase.auth.signInAnonymously();
  if (result.error || !result.data.user) throw result.error ?? new Error("Sign in failed");
  return result.data.user.id;
}
