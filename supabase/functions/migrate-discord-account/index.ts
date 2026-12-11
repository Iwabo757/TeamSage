import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed." });

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return json(401, { error: "A signed-in Discord session is required." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json(500, { error: "Server authentication is not configured." });
  }

  const token = authorization.slice("Bearer ".length);
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authResult, error: authError } = await userClient.auth.getUser(token);
  const user = authResult?.user;
  if (authError || !user) return json(401, { error: "Your session is invalid or expired. Sign in with Discord again." });

  const hasDiscordIdentity =
    user.app_metadata?.provider === "discord" ||
    (Array.isArray(user.app_metadata?.providers) && user.app_metadata.providers.includes("discord")) ||
    (user.identities ?? []).some((identity) => identity.provider === "discord");
  if (!hasDiscordIdentity) return json(403, { error: "This conversion is only available to existing Discord-linked accounts." });

  let body: { username?: unknown; pokemmoUsername?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Invalid request body." });
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const pokemmoUsername = typeof body.pokemmoUsername === "string" ? body.pokemmoUsername.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[A-Za-z0-9._-]{3,32}$/.test(username)) {
    return json(400, { error: "Username must be 3 to 32 characters and use only letters, numbers, periods, underscores, or hyphens." });
  }
  if (!pokemmoUsername || pokemmoUsername.length > 32) {
    return json(400, { error: "Enter a valid PokeMMO username (1 to 32 characters)." });
  }
  if (password.length < 8 || password.length > 72) {
    return json(400, { error: "Password must be between 8 and 72 characters." });
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, username, role, account_status, discord_id")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) return json(500, { error: "Could not verify your SAGE profile." });
  if (!profile) return json(404, { error: "No existing SAGE profile is linked to this Discord account." });
  if (profile.account_status !== "approved") return json(403, { error: "Your SAGE account is not approved." });
  if (profile.discord_id && !((user.identities ?? []).some((identity) => identity.provider === "discord" && identity.identity_data?.provider_id === profile.discord_id) || (user.identities ?? []).some((identity) => identity.provider === "discord" && identity.identity_data?.sub === profile.discord_id))) {
    return json(403, { error: "The signed-in Discord identity does not match the Discord ID on your SAGE profile. Contact staff." });
  }

  const normalized = username.toLowerCase();
  const { data: matches, error: usernameError } = await admin
    .from("profiles")
    .select("id")
    .ilike("username", normalized);
  if (usernameError) return json(500, { error: "Could not check username availability." });
  const conflict = (matches ?? []).some((row) => row.id !== user.id);
  if (conflict) return json(409, { error: "That SAGE username is already taken." });

  // A syntactically valid, non-deliverable placeholder is used only as Supabase Auth's required email identifier.
  // It is never shown to members and no confirmation email is sent because email_confirm is set by the admin API.
  const internalEmail = `${normalized}@sage-login.example.com`;
  const { error: updateAuthError } = await admin.auth.admin.updateUserById(user.id, {
    email: internalEmail,
    email_confirm: true,
    password,
    user_metadata: {
      ...(user.user_metadata ?? {}),
      username,
      pokemmo_username: pokemmoUsername,
    },
  });
  if (updateAuthError) {
    return json(400, { error: `Supabase could not update the login credentials: ${updateAuthError.message}` });
  }

  const { error: updateProfileError } = await admin
    .from("profiles")
    .update({ username, pokemmo_username: pokemmoUsername })
    .eq("id", user.id);
  if (updateProfileError) {
    return json(500, {
      error: "Your login credentials were updated, but your SAGE profile update did not finish. Do not repeat the migration; contact staff with your account ID.",
      accountId: user.id,
    });
  }

  return json(200, {
    success: true,
    message: "Your SAGE username and password are set. Your existing account and linked records were preserved.",
  });
});
