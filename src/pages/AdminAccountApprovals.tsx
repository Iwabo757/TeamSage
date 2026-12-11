import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Application = {
  id: string;
  username: string;
  pokemmo_username: string | null;
  account_status: "pending" | "approved" | "rejected";
  created_at: string | null;
};

export default function AdminAccountApprovals() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data, error: queryError } = await supabase
      .from("profiles")
      .select("id, username, pokemmo_username, account_status, created_at")
      .eq("account_status", "pending")
      .order("created_at", { ascending: true });

    if (queryError) {
      setError(queryError.message);
      setApplications([]);
    } else {
      setApplications((data || []) as Application[]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  async function setApplicationStatus(
    application: Application,
    status: "approved" | "rejected"
  ) {
    const action = status === "approved" ? "approve" : "reject";
    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${application.username}'s SAGE application?`
    );
    if (!confirmed) return;

    setBusyId(application.id);
    setError("");
    setNotice("");

    const { error: updateError } = await supabase
      .from("profiles")
      .update({ account_status: status })
      .eq("id", application.id)
      .eq("account_status", "pending");

    if (updateError) {
      setError(updateError.message);
      setBusyId(null);
      return;
    }

    setNotice(`${application.username}'s application was ${status}.`);
    await loadApplications();
    setBusyId(null);
  }

  return (
    <div className="page" style={{ maxWidth: 1000, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <div>
          <h1>Account Applications</h1>
          <p>Review new SAGE account requests before granting website access.</p>
        </div>
        <button type="button" onClick={() => void loadApplications()} disabled={loading || !!busyId}>
          Refresh
        </button>
      </div>

      {error && <p role="alert" style={{ color: "#e07878" }}>{error}</p>}
      {notice && <p role="status" style={{ color: "#80c98b" }}>{notice}</p>}

      {loading ? (
        <p>Loading applications...</p>
      ) : applications.length === 0 ? (
        <section className="admin-card" style={{ padding: 20, marginTop: 20 }}>
          <h2>No pending applications</h2>
          <p>There are currently no SAGE accounts waiting for review.</p>
        </section>
      ) : (
        <div style={{ display: "grid", gap: 14, marginTop: 20 }}>
          {applications.map((application) => (
            <section key={application.id} className="admin-card" style={{ padding: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
                <div>
                  <h2 style={{ marginTop: 0, marginBottom: 8 }}>{application.username}</h2>
                  <p style={{ margin: "4px 0" }}>
                    <strong>PokeMMO username:</strong> {application.pokemmo_username || "Not provided"}
                  </p>
                  <p style={{ margin: "4px 0", opacity: 0.75 }}>
                    <strong>Applied:</strong> {application.created_at
                      ? new Date(application.created_at).toLocaleString()
                      : "Date unavailable"}
                  </p>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => void setApplicationStatus(application, "approved")}
                    disabled={!!busyId}
                  >
                    {busyId === application.id ? "Saving..." : "Approve"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void setApplicationStatus(application, "rejected")}
                    disabled={!!busyId}
                  >
                    Reject
                  </button>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
