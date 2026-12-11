import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type InviteInfo = { code: string; weekStart: string; expiresAt: string; timezone: string; rotates: string };

export default function WeeklyInviteCode() {
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const loadCode = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: invokeError } = await supabase.functions.invoke("sage-invitations", { body: { action: "get-code" } });
    if (invokeError) {
      let message = invokeError.message;
      try { const payload = await invokeError.context?.json(); if (payload?.error) message = payload.error; } catch { /* use SDK message */ }
      setError(message);
      setInvite(null);
    } else if (data?.success) {
      setInvite(data as InviteInfo);
    } else {
      setError(data?.error || "Could not load the weekly invitation code.");
      setInvite(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadCode(); }, [loadCode]);

  async function copyCode() {
    if (!invite?.code) return;
    await navigator.clipboard.writeText(invite.code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <main className="page" style={{ maxWidth: 620, margin: "36px auto", padding: 24 }}>
      <h1>Weekly SAGE Invitation Code</h1>
      <p>Share this code only with people you are inviting to join SAGE.</p>
      {loading && <p>Loading current invitation code...</p>}
      {error && <p role="alert" style={{ color: "#e07878" }}>{error}</p>}
      {invite && (
        <section style={{ padding: 22, borderRadius: 14, border: "1px solid var(--border-color, #49634b)", background: "var(--card-bg, #142018)" }}>
          <p style={{ marginTop: 0, opacity: 0.75 }}>CURRENT CODE</p>
          <div style={{ fontSize: "clamp(26px, 6vw, 38px)", fontWeight: 800, letterSpacing: 2, overflowWrap: "anywhere" }}>{invite.code}</div>
          <button type="button" onClick={copyCode} style={{ marginTop: 16 }}>{copied ? "Copied!" : "Copy invitation code"}</button>
          <p>Rotation: {invite.rotates}</p>
          <p>Week beginning: {invite.weekStart}</p>
          <p style={{ opacity: 0.7, fontSize: 13 }}>Code access is restricted to approved staff accounts. The code changes automatically at the start of each Central Time week.</p>
        </section>
      )}
      <button type="button" onClick={() => void loadCode()} disabled={loading} style={{ marginTop: 16 }}>Refresh code</button>
    </main>
  );
}
