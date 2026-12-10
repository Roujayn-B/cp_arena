import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { getEvent } from "../api/events";
import { errorMessages } from "../api/errors";
import CopyButton from "../components/CopyButton";
import ErrorList from "../components/ErrorList";
import RegistrationBadge from "../components/RegistrationBadge";
import { useAuth } from "../context/useAuth";
import {
  dayOfMonth,
  eventTone,
  formatDateTime,
  formatDuration,
  formatFee,
  fromNow,
  monthYearTime,
  registrationState,
} from "../utils/format";

function RegisterAction({ event, user }) {
  const state = registrationState(event);
  if (state === "full") return <p className="notice">This event is full.</p>;
  if (state === "closed") return <p className="notice">Registration is closed.</p>;

  const registerPath = `/events/${event.id}/register`;
  if (!user) {
    return (
      <Link to="/login" state={{ from: { pathname: registerPath } }} className="btn btn-primary btn-block">
        Log in to register
      </Link>
    );
  }
  if (user.role === "PARTICIPANT") {
    return (
      <Link to={registerPath} className="btn btn-primary btn-block">
        Register a team
      </Link>
    );
  }
  return <p className="notice">Only participant accounts can register teams.</p>;
}

export default function EventDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: event, isPending, error } = useQuery({ queryKey: ["event", id], queryFn: () => getEvent(id) });

  if (isPending) return <p className="muted">Loading…</p>;
  if (error?.response?.status === 404) {
    return (
      <section className="not-found">
        <p className="verdict">Wrong answer · event not found</p>
        <h1>Event not found</h1>
        <p className="muted">It may have been removed or not published yet.</p>
        <Link to="/events" className="btn">
          Back to events
        </Link>
      </section>
    );
  }
  if (error) {
    return (
      <section>
        <Link to="/events" className="back-link">
          ← All events
        </Link>
        <h1>Couldn&apos;t load this event</h1>
        <ErrorList messages={errorMessages(error)} />
      </section>
    );
  }

  const isOwner = user?.role === "CLUB" && user.club_profile?.id === event.club;

  return (
    <article className="event-detail">
      <Link to="/events" className="back-link">
        ← All events
      </Link>
      <header className="event-detail-header">
        <div className="badges">
          {!event.is_published && <span className="badge">Draft</span>}
          <RegistrationBadge event={event} />
        </div>
        <h1>{event.title}</h1>
        <p className="eyebrow">Organised by {event.club_name}</p>
      </header>

      <div className="detail-grid">
        <div className="detail-main">
          {event.poster && <img className="poster" src={event.poster} alt={`Poster for ${event.title}`} />}
          <h2>About</h2>
          <p className="prewrap">{event.description}</p>
          {event.rules && (
            <>
              <h2>Rules</h2>
              <p className="prewrap">{event.rules}</p>
            </>
          )}
        </div>

        <aside className="card detail-aside">
          <div className={`ticket-top tone-${eventTone(event)}`}>
            <span className="ticket-day" aria-hidden="true">
              {dayOfMonth(event.start_at)}
            </span>
            <span className="ticket-when">{monthYearTime(event.start_at)}</span>
          </div>
          <div className="ticket-body">
            <dl className="facts">
              <dt>Date &amp; time</dt>
              <dd>{formatDateTime(event.start_at)}</dd>
              <dt>Duration</dt>
              <dd>{formatDuration(event.duration_minutes)}</dd>
              <dt>Location</dt>
              <dd>{event.location}</dd>
              <dt>Fee</dt>
              <dd>{formatFee(event.fee, event.fee_details)}</dd>
              <dt>Registration deadline</dt>
              <dd>
                {formatDateTime(event.registration_deadline)}{" "}
                <span className="muted">({fromNow(event.registration_deadline)})</span>
              </dd>
              <dt>Teams</dt>
              <dd>
                {event.teams_count}
                {event.max_teams != null && ` / ${event.max_teams}`} registered · 1 to 3 members per team
              </dd>
            </dl>

            <RegisterAction event={event} user={user} />

            {event.social_post_url && (
              <a href={event.social_post_url} target="_blank" rel="noreferrer" className="btn btn-block">
                View the announcement post ↗
              </a>
            )}

            {event.is_published && (
              <CopyButton text={event.share_url} label="Copy link to share" className="btn btn-block" />
            )}

            {isOwner && (
              <div className="owner-actions">
                <Link to={`/club/events/${event.id}/edit`} className="btn">
                  Edit
                </Link>
                <Link to={`/club/events/${event.id}/registrations`} className="btn">
                  Registrations
                </Link>
                <Link to={`/club/events/${event.id}/share`} className="btn">
                  Share
                </Link>
              </div>
            )}
          </div>
        </aside>
      </div>
    </article>
  );
}
