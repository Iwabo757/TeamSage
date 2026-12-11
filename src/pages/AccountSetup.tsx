import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

const AUTH_DOMAIN = "@login.sage.invalid";

export default function AccountSetup() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [currentEmail, setCurrentEmail] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [pokemmoUsername, setPokemmoUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (!active) return;
      if (userError || !user) {
        setError("Please sign in with the Discord account already connected to your SAGE profile.");
        setLoading(false);
        return;
      }
      const isDiscord = user.app_metadata?.provider === "discord" ||
        (Array.isArray(user.app_metadata?.providers) && user.app_metadata.providers.includes("discord")) ||
        (user.identities || []).some((identity) => identity.provider === "discord");
      if (!isDiscord) {
        setError("This setup page is only for existing Discord-linked SAGE accounts. Sign out and continue with Discord.");
        setLoading(false);
        return;
      }
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, username, pokemmo_username, account_status")
        .eq("id", user.id)
        .maybeSingle();
      if (!active) return;
      if (profileError || !profile) {
        setError("We couldn't find an existing SAGE member profile for this Discord account. Please contact staff.");
      } else if (profile.account_status !== "approved") {
        setError("This account is not approved for member access. Please contact SAGE staff.");
      } else {
        setUserId(user.id);
        setCurrentEmail(user.email || null);
        setPokemmoUsername(profile.pokemmo_username || "");
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const cleanUsername = username.trim();
    const cleanPokeMMO = pokemmoUsername.trim();
    if (!userId) return;
    if (!/^[A-Za-z0-9._-]{3,32}$/.test(cleanUsername)) {
      setError("Username must be 3 to 32 characters and use only letters, numbers, periods, underscores, or hyphens.");
      return;
    }
    if (!cleanPokeMMO || cleanPokeMMO.length > 32) {
      setError("Enter a valid PokeMMO username (1 to 32 characters).");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }
    if (currentEmail?.toLowerCase() === `${cleanUsername.toLowerCase()}${AUTH_DOMAIN}`) {
      setError("This account already uses that username login. If you need to change your password, contact SAGE staff.");
      return;
    }

    setBusy(true);
    try {
      // Update the existing profile row first. Its UUID remains unchanged, preserving all linked history.
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ username: cleanUsername, pokemmo_username: cleanPokeMMO })
        .eq("id", userId);
      if (profileError) throw profileError;

      // Convert the same authenticated Discord user to the hidden username identifier + password.
      // No new auth.users row is created, so profile and history foreign keys remain intact.
      const { error: authError } = await supabase.auth.updateUser({
        email: `${cleanUsername.toLowerCase()}${AUTH_DOMAIN}`,
        password,
        data: { username: cleanUsername, pokemmo_username: cleanPokeMMO },
      });
      if (authError) throw authError;

      await supabase.auth.signOut();
      setMessage("Your SAGE login is set up. You can now sign in with your new username and password.");
      setPassword("");
      setConfirmPassword("");
      setTimeout(() => navigate("/login"), 2200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Account setup failed. Please try again or contact staff.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="page"><h1>Checking your account...</h1></div>;

  return (
    <div className="page" style={{ maxWidth: 560, margin: "40px auto", padding: 24 }}>
      <h1>Set Up Your SAGE Login</h1>
      <p>Your existing Discord account will be converted to username/password login. Your existing member record and linked history will be preserved.</p>
      {error && <p role="alert" style={{ color: "#e07878" }}>{error}</p>}
      {message && <p role="status" style={{ color: "#83c991" }}>{message}</p>}
      {userId && !message && (
        <form onSubmit={handleSubmit} style={{ display: "grid", gap: 14 }}>
          <label>New SAGE Username<input value={username} onChange={(e) => setUsername(e.target.value)} minLength={3} maxLength={32} required autoComplete="username" /></label>
          <label>PokeMMO Username<input value={pokemmoUsername} onChange={(e) => setPokemmoUsername(e.target.value)} maxLength={32} required /></label>
          <label>New Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required autoComplete="new-password" /></label>
          <label>Confirm Password<input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} minLength={8} required autoComplete="new-password" /></label>
          <button type="submit" disabled={busy}>{busy ? "Setting up account..." : "Save Username & Password"}</button>
        </form>
      )}
      <p style={{ marginTop: 20 }}><Link to="/">Return to SAGE</Link></p>
    </div>
  );
}
