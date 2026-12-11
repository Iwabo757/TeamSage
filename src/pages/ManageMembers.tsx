import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

interface Member {
  id: string;
  username: string;
  nickname: string | null;
  avatar_url: string | null;
  role: string;
  discord_id: string | null;
  join_date: string | null;
}

export default function ManageMembers() {
  const [members, setMembers] =
    useState<Member[]>([]);

  const [loading, setLoading] =
    useState(true);

const [memberSearch, setMemberSearch] =
  useState("");

const [selectedGroup, setSelectedGroup] =
  useState<string | null>(null);

  useEffect(() => {
    loadMembers();
  }, []);

  async function loadMembers() {
    const { data, error } =
      await supabase
        .from("profiles")
        .select("*")
        .order("role", {
          ascending: false,
        })
        .order("username");

    if (error) {
      console.error(error);
      return;
    }

    setMembers(data || []);
    setLoading(false);
  }

async function updateNickname(
  id: string,
  nickname: string
) {
  const { error } =
    await supabase
      .from("profiles")
      .update({
        nickname,
      })
      .eq("id", id);

  if (error) {
    alert(error.message);
    return;
  }

  await supabase
    .from("shiny_catches")
    .update({
      profile_id: id,
    })
    .eq(
      "member_name",
      nickname
    )
    .is(
      "profile_id",
      null
    );

  loadMembers();
}

  async function updateRole(
    id: string,
    role: string
  ) {
    const { error } =
      await supabase
        .from("profiles")
        .update({
          role,
        })
        .eq("id", id);

    if (error) {
      alert(error.message);
      return;
    }

    loadMembers();
  }

  async function updateJoinDate(
    id: string,
    join_date: string
  ) {
    // A cleared HTML date input returns an empty string.
    // Supabase date columns require a valid date or null, never "".
    const normalizedJoinDate = join_date.trim() || null;

    if (normalizedJoinDate !== null) {
      // HTML date inputs provide YYYY-MM-DD. Reject malformed values
      // before sending them to the PostgreSQL date column.
      const match = normalizedJoinDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);

      if (!match) {
        alert("Please enter a valid join date.");
        return;
      }

      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const isLeapYear =
        year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
      const daysInMonth = [
        31,
        isLeapYear ? 29 : 28,
        31,
        30,
        31,
        30,
        31,
        31,
        30,
        31,
        30,
        31,
      ][month - 1];

      if (
        year < 1 ||
        month < 1 ||
        month > 12 ||
        !daysInMonth ||
        day < 1 ||
        day > daysInMonth
      ) {
        alert("Please enter a valid join date.");
        return;
      }
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        join_date: normalizedJoinDate,
      })
      .eq("id", id);

    if (error) {
      alert(error.message);
      return;
    }

    await loadMembers();
  }

  async function deleteMember(
    id: string
  ) {
    if (
      !window.confirm(
        "PERMANENTLY delete this member and their linked shiny submissions and shiny catches? This cannot be undone."
      )
    )
      return;

    // Delete dependent records first to satisfy profile foreign-key constraints.
    // Stop immediately if a child-table deletion fails.
    const { error: submissionsError } = await supabase
      .from("shiny_submissions")
      .delete()
      .eq("profile_id", id);

    if (submissionsError) {
      alert(
        `Could not delete this member's shiny submissions. The profile was not deleted.\\n\\n${submissionsError.message}`
      );
      return;
    }

    const { error: catchesError } = await supabase
      .from("shiny_catches")
      .delete()
      .eq("profile_id", id);

    if (catchesError) {
      alert(
        `Shiny submissions were deleted, but shiny catches could not be deleted. The profile was not deleted.\\n\\n${catchesError.message}`
      );
      return;
    }

    const { error: raidsError } = await supabase
      .from("member_raids")
      .delete()
      .eq("profile_id", id);

    if (raidsError) {
      alert(
        `Shiny records were deleted, but this member's raid records could not be deleted. The profile was not deleted.\\n\\n${raidsError.message}`
      );
      return;
    }

    const { error: shinyWarTeamsError } = await supabase
      .from("shiny_war_teams")
      .delete()
      .eq("member_id", id);

    if (shinyWarTeamsError) {
      alert(
        `Known related records were deleted, but this member's shiny war team records could not be deleted. The profile was not deleted.\\n\\n${shinyWarTeamsError.message}`
      );
      return;
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .delete()
      .eq("id", id);

    if (profileError) {
      alert(
        `Related shiny records were deleted, but the profile could not be deleted. Another table may still reference this profile.\\n\\n${profileError.message}`
      );
      return;
    }

    await loadMembers();
  }

const roleMembers =
  selectedGroup === "guest"
    ? members.filter(
        (m) => m.role === "guest"
      )
    : selectedGroup === "member"
    ? members.filter(
        (m) => m.role === "member"
      )
    : selectedGroup === "staff"
    ? members.filter((m) =>
        [
          "officer",
          "commander",
          "leader",
          "admin",
        ].includes(m.role)
      )
    : [];

const filteredMembers =
  roleMembers.filter((member) =>
    (
      member.nickname ||
      member.username
    )
      .toLowerCase()
      .includes(
        memberSearch.toLowerCase()
      )
  );

  if (loading) {
    return (
      <div className="page">
        <h1>
          Manage Members
        </h1>
        <p>Loading...</p>
      </div>
    );
  }

return (
  <div className="page">
    <h1>Manage Members</h1>

<div className="leaderboard-filters">
  <button
    className={`leader-filter ${
      selectedGroup === "guest"
        ? "active"
        : ""
    }`}
    onClick={() =>
      setSelectedGroup("guest")
    }
  >
    Guests
  </button>

  <button
    className={`leader-filter ${
      selectedGroup === "member"
        ? "active"
        : ""
    }`}
    onClick={() =>
      setSelectedGroup("member")
    }
  >
    Members
  </button>

  <button
    className={`leader-filter ${
      selectedGroup === "staff"
        ? "active"
        : ""
    }`}
    onClick={() =>
      setSelectedGroup("staff")
    }
  >
    Staff
  </button>
</div>

{selectedGroup && (
  <div
    style={{
      maxWidth: "500px",
      margin: "20px auto",
    }}
  >
    <input
      type="text"
      className="dex-search"
      placeholder="Search member..."
      value={memberSearch}
      onChange={(e) =>
        setMemberSearch(
          e.target.value
        )
      }
    />
  </div>
)}

{selectedGroup && (
  <>
    <h2
      style={{
        textAlign: "center",
        marginBottom: "20px",
      }}
    >
      {selectedGroup === "guest"
        ? "Guests"
        : selectedGroup === "member"
        ? "Members"
        : "Staff"}
    </h2>

    <div className="admin-grid">
      {filteredMembers.map((member) => (
        <div
          key={member.id}
          className="admin-card"
        >
          <img
            src={
              member.avatar_url ||
              "/default-avatar.png"
            }
            alt=""
            className="admin-avatar"
          />

          <h3>
            {member.nickname ||
              member.username}
          </h3>

          <p>
            Role: {member.role}
          </p>

          <p>
            Discord:{" "}
            {member.discord_id ||
              "Not linked"}
          </p>

          <label>Nickname</label>

          <input
            type="text"
            defaultValue={
              member.nickname || ""
            }
            onBlur={(e) =>
              updateNickname(
                member.id,
                e.target.value
              )
            }
          />

          <label>Role</label>

          <select
            value={member.role}
            onChange={(e) =>
              updateRole(
                member.id,
                e.target.value
              )
            }
          >
            <option value="guest">
              Guest
            </option>
            <option value="member">
              Member
            </option>
            <option value="officer">
              Officer
            </option>
            <option value="commander">
              Commander
            </option>
            <option value="leader">
              Leader
            </option>
            <option value="admin">
              Admin
            </option>
          </select>

          <label>Join Date</label>

          <input
            type="date"
            defaultValue={
              member.join_date || ""
            }
            onBlur={(e) => {
              const newDate = e.currentTarget.value;

              // A partially entered date is reported as an empty value by
              // the browser. Do not overwrite the saved date in that case.
              if (newDate) {
                updateJoinDate(member.id, newDate);
              }
            }}
          />

          <button
            className="delete-btn"
            onClick={() =>
              deleteMember(
                member.id
              )
            }
          >
            Delete Member
          </button>
        </div>
      ))}
    </div>
  </>
)}

  </div>
);
}