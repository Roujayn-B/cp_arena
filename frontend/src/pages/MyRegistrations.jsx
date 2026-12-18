import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { cancelTeam, getMyTeams } from "../api/events";
import { errorMessages } from "../api/errors";
import ErrorList from "../components/ErrorList";
import MembersTable from "../components/MembersTable";
import PageHeader from "../components/PageHeader";
import Pagination from "../components/Pagination";
import TeamStatusBadge from "../components/TeamStatusBadge";
import { formatDate } from "../utils/format";

export default function MyRegistrations() {
  const location = useLocation();
  const justRegistered = location.state?.registered;
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const queryClient = useQueryClient();

  const { data, isPending, error } = useQuery({
    queryKey: ["my-registrations", page],
    queryFn: () => getMyTeams(page),
    placeholderData: keepPreviousData,
  });

  const cancel = useMutation({
    mutationFn: cancelTeam,
    onSuccess: (_result, teamId) => {
      queryClient.invalidateQueries({ queryKey: ["my-registrations"] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      const team = data?.results.find((t) => t.id === teamId);
      if (team) queryClient.invalidateQueries({ queryKey: ["event", String(team.event)] });
    },
  });

  const onCancel = (team) => {
    if (window.confirm(`Cancel the registration of "${team.name}" for ${team.event_title}?`)) {
      cancel.mutate(team.id);
    }
  };

  return (
    <section>
      <PageHeader title="My registrations" lead="Your teams, their status, and who's in them." />
      {justRegistered && (
        <div className="alert alert-success" role="status">
          Team <strong>{justRegistered.team}</strong> is registered for {justRegistered.event}. The organising club will
          confirm the team: follow its status here, and tell your teammates.
        </div>
      )}
      {cancel.error && <ErrorList messages={errorMessages(cancel.error)} />}

      {isPending && <p className="muted">Loading…</p>}
      {error && <ErrorList messages={errorMessages(error)} />}
      {data && data.results.length === 0 && (
        <p className="empty">
          You haven&apos;t registered a team yet. <Link to="/events">Browse events</Link>
        </p>
      )}

      <div className="stack">
        {data?.results.map((team) => (
          <article key={team.id} className="card team-card" data-testid="team-card">
            <header className="team-card-header">
              <div>
                <h2>{team.name}</h2>
                <p className="muted">
                  <Link to={`/events/${team.event}`}>{team.event_title}</Link> · registered on{" "}
                  {formatDate(team.created_at)}
                </p>
              </div>
              <div className="team-card-actions">
                <TeamStatusBadge status={team.status} />
                {team.status !== "CANCELLED" && (
                  <button
                    type="button"
                    className="btn btn-danger-outline"
                    disabled={cancel.isPending && cancel.variables === team.id}
                    onClick={() => onCancel(team)}
                  >
                    Cancel registration
                  </button>
                )}
              </div>
            </header>
            <MembersTable members={team.members} />
          </article>
        ))}
      </div>

      {data && <Pagination page={page} count={data.count} onChange={(p) => setSearchParams({ page: String(p) })} />}
    </section>
  );
}
