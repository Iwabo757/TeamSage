import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

const AUTH_DOMAIN = "@sage-login.example.com";

function authIdentifier(username: string) {
  return `${username.trim().toLowerCase()}${AUTH_DOMAIN}`;
}

export default function Login() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pokemmoUsername, setPokemmoUsername] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");

    const cleanUsername = username.trim();
    if (!/^[A-Za-z0-9._-]{3,32}$/.test(cleanUsername)) {
      setError("Username must be 3 to 32 characters and use only letters, numbers, periods, underscores, or hyphens.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (mode === "register" && password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const email = authIdentifier(cleanUsername);

      if (mode === "register") {
        const cleanPokeMMO = pokemmoUsername.trim();
        if (!cleanPokeMMO || cleanPokeMMO.length > 32) {
          setError("Enter a valid PokeMMO username (1 to 32 characters).");
          return;
        }
        if (!inviteCode.trim()) {
          setError("Enter the current weekly SAGE invitation code.");
          return;
        }

        const { data: registration, error: registrationError } = await supabase.functions.invoke(
          "sage-invitations",
          { body: { action: "register", code: inviteCode.trim(), username: cleanUsername, pokemmoUsername: cleanPokeMMO, password } },
        );
        if (registrationError) {
          let detail = registrationError.message;
          try { const payload = await registrationError.context?.json(); if (payload?.error) detail = payload.error; } catch { /* keep SDK message */ }
          throw new Error(detail);
        }
        if (registration?.error) throw new Error(registration.error);
        if (!registration?.success) throw new Error("Registration could not be completed. Please try again.");

        setMode("login");
        setPassword("");
        setConfirmPassword("");
        setInviteCode("");
        setMessage(registration.message || "Your SAGE account has been created. You can now log in.");
        return;
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("account_status")
        .eq("id", data.user.id)
        .single();
      if (profileError || !profile) {
        await supabase.auth.signOut();
        throw new Error("Your SAGE profile could not be found. Please contact staff.");
      }

      if (profile.account_status !== "approved") {
        await supabase.auth.signOut();
        setMessage(profile.account_status === "pending"
          ? "Your application is still awaiting staff approval."
          : "Your application was not approved. Please contact SAGE staff if you have questions.");
        return;
      }
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function continueWithDiscord() {
    setBusy(true);
    setError("");
    setMessage("");
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: { redirectTo: `${window.location.origin}/account-setup` },
    });
    if (oauthError) {
      setError(oauthError.message);
      setBusy(false);
    }
  }

  const fieldStyle = {
    width: "100%", boxSizing: "border-box" as const, padding: "12px 14px",
    borderRadius: "9px", border: "1px solid var(--border-color, #49634b)",
    background: "var(--card-bg, #142018)", color: "inherit", font: "inherit",
  };

  return (
    <div className="login-page" style={{ maxWidth: 440, margin: "40px auto", padding: 24 }}>
      <h1>Team SAGE</h1>
      <p>{mode === "login" ? "Log in with your SAGE username." : "Create your SAGE account."}</p>

      <div style={{ display: "flex", gap: 8, margin: "20px 0" }}>
        <button type="button" onClick={() => { setMode("login"); setError(""); setMessage(""); }} disabled={busy}>Log In</button>
        <button type="button" onClick={() => { setMode("register"); setError(""); setMessage(""); }} disabled={busy}>Register</button>
      </div>

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
        <label>Username<input style={fieldStyle} autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required minLength={3} maxLength={32} /></label>
        {mode === "register" && <label>Weekly Invitation Code<input style={fieldStyle} value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} required autoComplete="off" /></label>}
        {mode === "register" && <label>PokeMMO Username<input style={fieldStyle} value={pokemmoUsername} onChange={(e) => setPokemmoUsername(e.target.value)} required maxLength={32} /></label>}
        <label>Password<input style={fieldStyle} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} /></label>
        {mode === "register" && <label>Confirm Password<input style={fieldStyle} type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} /></label>}
        <button type="submit" disabled={busy}>{busy ? "Please wait..." : mode === "login" ? "Log In" : "Create SAGE Account"}</button>
      </form>

      {error && <p role="alert" style={{ color: "#ef7777", marginTop: 16 }}>{error}</p>}
      {message && <p role="status" style={{ color: "#8fcf9a", marginTop: 16 }}>{message}</p>}

      <section style={{ marginTop: 28, paddingTop: 20, borderTop: "1px solid var(--border-color, #49634b)" }}>
        <h2 style={{ fontSize: 18 }}>Already have a SAGE account?</h2>
        <p style={{ fontSize: 14 }}>Existing Discord members can securely connect their current account and choose a username and password. Your member ID and history stay attached.</p>
        <button type="button" onClick={continueWithDiscord} disabled={busy}>Continue with Discord (existing members)</button>
      </section>

      <p style={{ marginTop: 20, fontSize: 13, opacity: 0.8 }}>Forgot your password? Contact a SAGE staff member. Password resets are handled by staff.</p>
      <p><Link to="/">Return to SAGE</Link></p>
    </div>
  );
}
