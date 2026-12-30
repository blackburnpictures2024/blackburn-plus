import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Public browser configuration for the BLACKBURN+ project. RLS protects the data.
// This key is publishable, not a service-role or secret key.
const configuredUrl = "https://pgnacyvwcrimnwwaawbk.supabase.co";
const configuredKey = "sb_publishable_gObJnh12mK9xxciWT8PYqA_gDWE075i";
const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const envKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const url = envUrl && envKey ? envUrl : configuredUrl;
const key = envUrl && envKey ? envKey : configuredKey;
function safeKey(value: string) {
  if (value.startsWith("sb_publishable_")) return true;
  try {
    const payload = value.split(".")[1];
    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))).role === "anon";
  } catch { return false; }
}
export const catalogueConnected = Boolean(url && safeKey(key));
let client: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient | null {
  if (!catalogueConnected) return null;
  if (!client) client = createClient(url, key);
  return client;
}

