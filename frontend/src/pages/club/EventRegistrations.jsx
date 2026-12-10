import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { downloadRegistrationsCsv, getEvent, getRegistrations } from "../../api/events";
import { errorMessages } from "../../api/errors";
import ErrorList from "../../components/ErrorList";
import MembersTable from "../../components/MembersTable";
import PageHeader from "../../components/PageHeader";
import TeamStatusBadge from "../../components/TeamStatusBadge";
import { formatDateTime } from "../../utils/format";

const FILTERS = [
  ["ALL", "All"],
  ["PENDING", "Pending"],
  ["CONFIRMED", "Confirmed"],
  ["CANCELLED", "Cancelled"],
];

export default function EventRegistrations() {
  const { id } = useParams();
  const [filter, setFilter] = useState("ALL");
  const [download, setDownload] = useState({ busy: false, error: null });

  const eventQuery = useQuery({ queryKey: ["event", id], queryFn: () => getEvent(id) });
  const teamsQuery = useQuery({ queryKey: ["registrations", id], queryFn: () => getRegistrations(id) });

  const onDownload = async () => {
    setDownload({ busy: true, error: null });
    try {
      await downloadRegistrationsCsv(id);
      setDownload({ busy: false, error: null });
    } catch (error) {
      setDownload({ busy: false, error });
    }
  };

  const error = eventQuery.error ?? teamsQuery.error;
  if (eventQuery.isPending || teamsQuery.isPending) return <p className="muted">Loading…</p>;
  if (error) {
    return (
      <section>
        <Link to="/club" className="back-link">
          ← Dashboard
        </Link>
        <PageHeader compact title="Registrations" />
        <ErrorList messages={errorMessages(error)} />
      </section>
    );
  }

  const event = eventQuery.data;
  const teams = teamsQuery.data;
  const active = teams.filter((t) => t.status !== "CANCELLED");
  const participants = active.reduce((sum, t) => sum + t.members.length, 0);
  const clubMembers = active.reduce((sum, t) => sum + t.members.filter((m) => m.is_club_member).length, 0);
  const shown = filter === "ALL" ? teams : teams.filter((t) => t.status === filter);

  return (
    <section>
      <Link to="/club" className="back-link">
        ← Dashboard
      </Link>
      <PageHeader compact eyebrow={formatDateTime(event.start_at)} title={`Registrations · ${event.title}`}>
        <button type="button" className="btn" onClick={onDownload} disabled={download.busy || teams.length === 0}>
          {download.busy ? "Preparing…" : "Download CSV"}
        </button>
      </PageHeader>
      {download.error && <ErrorList messages={errorMessages(download.error)} />}

      <div className="stats">
        <div className="stat card">
          <strong>{active.length}</strong>
          <span className="muted">
            active team{active.length === 1 ? "" : "s"}
            {event.max_teams != null && ` / ${event.max_teams}`}
          </span>
        </div>
        <div className="stat card">
          <strong>{participants}</strong>
          <span className="muted">participants</span>
        </div>
        <div className="stat card">
          <strong>{clubMembers}</strong>
          <span className="muted">club members</span>
        </div>
      </div>

      <div className="tabs" role="tablist">
        {FILTERS.map(([value, text]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            className={`tab${filter === value ? " active" : ""}`}
            onClick={() => setFilter(value)}
          >
            {text}{" "}
            <span className="tab-count">
              {value === "ALL" ? teams.length : teams.filter((t) => t.status === value).length}
            </span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="empty">{teams.length === 0 ? "No team has registered yet." : "No team with this status."}</p>
      ) : (
        <div className="stack">
          {shown.map((team) => (
            <article key={team.id} className="card team-card" data-testid="team-card">
              <header className="team-card-header">
                <div>
                  <h2>{team.name}</h2>
                  <p className="muted">
                    {team.members.length} member{team.members.length === 1 ? "" : "s"} · registered{" "}
                    {formatDateTime(team.created_at)}
                  </p>
                </div>
                <TeamStatusBadge status={team.status} />
              </header>
              <MembersTable members={team.members} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
