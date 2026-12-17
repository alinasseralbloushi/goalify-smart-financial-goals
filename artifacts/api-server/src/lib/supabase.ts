import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export class SupabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SupabaseConfigError";
  }
}

let cachedClient: SupabaseClient | null = null;
let cachedKeySignature: string | null = null;

function getSupabaseCredentials(): { url: string; key: string } | null {
  const url = process.env["SUPABASE_URL"]?.trim();
  const key =
    process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim() ||
    process.env["SUPABASE_ANON_KEY"]?.trim() ||
    process.env["SUPABASE_PUBLISHABLE_KEY"]?.trim() ||
    process.env["SUPABASE_KEY"]?.trim();

  if (!url || !key) {
    return null;
  }

  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseCredentials() !== null;
}

export function getSupabaseClient(): SupabaseClient {
  const creds = getSupabaseCredentials();
  if (!creds) {
    throw new SupabaseConfigError(
      "Supabase is not configured. Please set SUPABASE_URL and SUPABASE_ANON_KEY in your environment variables.",
    );
  }

  const signature = `${creds.url}:${creds.key.length}`;
  if (!cachedClient || cachedKeySignature !== signature) {
    cachedClient = createClient(creds.url, creds.key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedKeySignature = signature;
  }

  return cachedClient;
}
