import { createClient } from "@supabase/supabase-js";

// This client uses the service role key and should ONLY be used in server-side code (API routes, server actions)
// It bypasses RLS and provides full access to the database and Auth admin API
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.warn('Supabase Admin environment variables are missing.');
}

export const supabaseAdmin = createClient(
  supabaseUrl,
  supabaseServiceRoleKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);
