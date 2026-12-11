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

function chicagoWeekStart(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const date = new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)));
  const weekday = date.getUTCDay();
  const daysSinceMonday = (weekday + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  return date.toISOString().slice(0, 10);
}

async function weeklyCode(secret: string): Promise<{ code: string; weekStart: string; expiresAt: string }> {
  const weekStart = chicagoWeekStart();
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`sage-weekly-invite:${weekStart}`)));
  const hex = Array.from(signature.slice(0, 8), (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  const code = `SAGE-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}`;
  const monday = new Date(`${weekStart}T00:00:00-06:00`);
  // The displayed expiration is informational; validity is determined by the Chicago calendar week.
  const nextMonday = new Date(monday.getTime() + 7 * 24 * 60 * 60 * 1000);
  return { code, weekStart, expiresAt: nextMonday.toISOString() };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const inviteSecret = Deno.env.get("SAGE_INVITE_SECRET");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !inviteSecret) {
    return json(500, { error: "Invitation service is not configured. Contact SAGE staff." });
  }

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json(400, { error: "Invalid request body." }); }
  const action = typeof body.action === "string" ? body.action : "";
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });

  if (action === "get-code") {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json(401, { error: "Staff sign-in required." });
    const token = authorization.slice(7);
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return json(401, { error: "Your session is invalid or expired." });
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("role, account_status").eq("id", authData.user.id).maybeSingle();
    if (profileError) return json(500, { error: "Could not verify staff permissions." });
    if (!profile || profile.account_status !== "approved" || !["officer", "commander", "leader", "admin"].includes(profile.role ?? "")) {
      return json(403, { error: "Only approved SAGE staff can view the invitation code." });
    }
    const current = await weeklyCode(inviteSecret);
    return json(200, { success: true, ...current, timezone: "America/Chicago", rotates: "Monday at 12:00 AM Central Time" });
  }

  if (action !== "register") return json(400, { error: "Unknown action." });

  const suppliedCode = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  const current = await weeklyCode(inviteSecret);
  if (!suppliedCode || suppliedCode !== current.code) return json(403, { error: "That invitation code is incorrect or has expired. Ask SAGE staff for the current weekly code." });

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const pokemmoUsername = typeof body.pokemmoUsername === "string" ? body.pokemmoUsername.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[A-Za-z0-9._-]{3,32}$/.test(username)) return json(400, { error: "Username must be 3 to 32 characters and use only letters, numbers, periods, underscores, or hyphens." });
  if (!pokemmoUsername || pokemmoUsername.length > 32) return json(400, { error: "Enter a valid PokeMMO username (1 to 32 characters)." });
  if (password.length < 8 || password.length > 72) return json(400, { error: "Password must be between 8 and 72 characters." });

  const { data: matches, error: lookupError } = await admin
    .from("profiles").select("id").ilike("username", username);
  if (lookupError) return json(500, { error: "Could not check username availability." });
  if ((matches ?? []).length) return json(409, { error: "That SAGE username is already taken." });

  const internalEmail = `${username.toLowerCase()}@sage-login.example.com`;
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: internalEmail,
    password,
    email_confirm: true,
    user_metadata: { username, pokemmo_username: pokemmoUsername },
    app_metadata: { invite_verified: true },
  });
  if (createError || !created.user) {
    const message = createError?.message ?? "Supabase did not create the account.";
    if (/already|unique|duplicate/i.test(message)) return json(409, { error: "That username is already registered. Try another." });
    return json(400, { error: message });
  }

  return json(200, { success: true, message: "Your SAGE account has been created. You can now log in with your username and password." });
});
