import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { deleteEvent, getEvents } from "../../api/events";
import { errorMessages } from "../../api/errors";
import ErrorList from "../../components/ErrorList";
import PageHeader from "../../components/PageHeader";
import Pagination from "../../components/Pagination";
import RegistrationBadge from "../../components/RegistrationBadge";
import WhenTabs from "../../components/WhenTabs";
import { useAuth } from "../../context/useAuth";
import { formatDateTime } from "../../utils/format";

export default function Dashboard() {
  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const past = searchParams.get("past") === "1";
  const verified = Boolean(user.club_profile?.is_verified);

  // Re-read the profile: an admin may have verified the club since login.
  useEffect(() => {
    refreshUser().catch(() => {});
  }, [refreshUser]);

  // Upcoming: soonest first. Past: most recent first. Drafts are included in both.
  const params = past ? { mine: 1, page, past: 1 } : { mine: 1, page, upcoming: 1 };
  const { data, isPending, error } = useQuery({
    queryKey: ["club-events", params],
    queryFn: () => getEvents(params),
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: deleteEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["club-events"] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

  const onDelete = (event) => {
    const warning = event.teams_count
      ? `Delete "${event.title}"? Its ${event.teams_count} registered team(s) will be deleted too.`
      : `Delete "${event.title}"?`;
    if (window.confirm(warning)) remove.mutate(event.id);
  };

  return (
    <section>
      <PageHeader
        compact
        title={`${user.club_profile?.name ?? "Club"} dashboard`}
        lead="Manage your events and registrations."
      >
        {verified ? (
          <Link to="/club/events/new" className="btn btn-primary">
            + New event
          </Link>
        ) : (
          <button type="button" className="btn btn-primary" disabled>
            + New event
          </button>
        )}
      </PageHeader>

      {!verified && (
        <div className="alert alert-warning" role="status">
          Your club is waiting for verification by an administrator. You will be able to publish events once it is
          verified.
        </div>
      )}
      <WhenTabs past={past} onChange={(value) => setSearchParams(value ? { past: "1" } : {})} />

      {remove.error && <ErrorList messages={errorMessages(remove.error)} />}
      {isPending && <p className="muted">Loading…</p>}
      {error && <ErrorList messages={errorMessages(error)} />}
      {data && data.results.length === 0 && (
        <p className="empty">{past ? "No past events." : "No upcoming events. Create one!"}</p>
      )}

      {data && data.results.length > 0 && (
        <div className="table-wrap">
          <table className="table table-stack">
            <thead>
              <tr>
                <th>Event</th>
                <th>Date</th>
                <th>Registration</th>
                <th>Teams</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.results.map((event) => (
                <tr key={event.id}>
                  <td data-label="Event">
                    <Link to={`/events/${event.id}`}>{event.title}</Link>
                    {!event.is_published && <span className="badge">Draft</span>}
                  </td>
                  <td data-label="Date">{formatDateTime(event.start_at)}</td>
                  <td data-label="Registration">
                    <RegistrationBadge event={event} />
                  </td>
                  <td data-label="Teams">
                    {event.teams_count}
                    {event.max_teams != null && ` / ${event.max_teams}`}
                  </td>
                  <td>
                    <div className="row-actions">
                      <Link to={`/club/events/${event.id}/registrations`} className="btn btn-small">
                        Teams
                      </Link>
                      <Link to={`/club/events/${event.id}/edit`} className="btn btn-small">
                        Edit
                      </Link>
                      <Link to={`/club/events/${event.id}/share`} className="btn btn-small">
                        Share
                      </Link>
                      <button
                        type="button"
                        className="btn btn-small btn-danger-outline"
                        disabled={remove.isPending && remove.variables === event.id}
                        onClick={() => onDelete(event)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && (
        <Pagination
          page={page}
          count={data.count}
          onChange={(p) => setSearchParams({ ...(past && { past: "1" }), page: String(p) })}
        />
      )}
    </section>
  );
}
