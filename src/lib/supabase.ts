import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const isBrowser = typeof window !== "undefined";

const supabaseUrl = isBrowser ? (import.meta.env.VITE_SUPABASE_URL ?? "") : "";
const supabaseKey = isBrowser
  ? (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
    import.meta.env.VITE_SUPABASE_ANON_KEY ??
    "")
  : "";

let supabase: SupabaseClient<Database> | null = null;

if (isBrowser) {
  // Use placeholder credentials if real ones are missing, so the module loads
  // without throwing. Actual API calls will fail gracefully until configured.
  const url = supabaseUrl || "https://placeholder.supabase.co";
  const key = supabaseKey || "placeholder-key";
  supabase = createClient<Database>(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: window.localStorage,
      storageKey: "tandem-auth",
    },
  });

  if (!supabaseUrl || !supabaseKey) {
    // eslint-disable-next-line no-console
    console.warn(
      "[Supabase] VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY) are not set. " +
        "Copy .env.example to .env.local and fill in your Supabase credentials. Auth and database features will be disabled.",
    );
  }
}

export { supabase };
export type { Database, SupabaseClient };

export function getSupabase(): SupabaseClient<Database> | null {
  return supabase;
}
