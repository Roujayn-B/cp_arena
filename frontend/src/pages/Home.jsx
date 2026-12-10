import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { contestsQuery, getEvents } from "../api/events";
import ContestTable from "../components/ContestTable";
import EventCard from "../components/EventCard";
import { useAuth } from "../context/useAuth";
import { formatShortDateTime } from "../utils/format";

const BALLOON_COLORS = ["tomato", "lime", "blue", "ink", "tomato"];

// Five ICPC-style balloons that fill up as teams register.
function Balloons({ event }) {
  const filled = event.max_teams
    ? Math.min(5, Math.ceil((event.teams_count / event.max_teams) * 5))
    : Math.min(5, event.teams_count);
  return (
    <span className="balloons" aria-hidden="true">
      {BALLOON_COLORS.map((color, i) => (
        <span key={i} className={`balloon${i < filled ? ` balloon-${color}` : ""}`} />
      ))}
    </span>
  );
}

// The tilted "scoreboard" next to the hero title: the next three events.
function Board({ events }) {
  return (
    <aside className="board" aria-label="Next on campus">
      <header className="board-head">
        <span>Next on campus</span>
        <span className="board-tag">Live board</span>
      </header>
      {events.length === 0 ? (
        <p className="board-empty">No events on the board yet.</p>
      ) : (
        <ol className="board-rows">
          {events.map((event, i) => (
            <li key={event.id}>
              <span className="board-rank">{i + 1}</span>
              <Link to={`/events/${event.id}`} className="board-title">
                {event.title}
                <span>{formatShortDateTime(event.start_at)}</span>
              </Link>
              <Balloons event={event} />
              <span className="board-count">
                {event.teams_count}
                {event.max_teams != null && `/${event.max_teams}`}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="board-foot">Balloons fill up as teams register.</p>
    </aside>
  );
}

export default function Home() {
  const { user } = useAuth();
  const params = { page: 1, upcoming: 1 };
  const { data } = useQuery({ queryKey: ["events", params], queryFn: () => getEvents(params) });
  const { data: contests } = useQuery(contestsQuery);
  const upcoming = data?.results.slice(0, 3) ?? [];
  const platforms = new Set(contests?.map((c) => c.platform)).size;

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Campus contests · online rounds · one board</p>
          <h1 className="hero-title">
            <span>Assemble</span> <mark>your team.</mark>
          </h1>
          <p className="lead">
            Contests published by competitive programming clubs, plus every upcoming round on Codeforces, LeetCode and
            AtCoder. Find one, register a team of up to three, and go.
          </p>
          <div className="actions">
            <Link to="/events" className="btn btn-primary">
              Browse events →
            </Link>
            <Link to="/contests" className="btn">
              Online contests
            </Link>
            {!user && (
              <Link to="/signup" className="btn btn-ghost">
                Create an account
              </Link>
            )}
            {user?.role === "CLUB" && (
              <Link to="/club" className="btn btn-ghost">
                Club dashboard
              </Link>
            )}
          </div>
          {data && contests && (
            <dl className="hero-stats">
              <div>
                <dt>Upcoming events</dt>
                <dd>{data.count}</dd>
              </div>
              <div>
                <dt>Online rounds</dt>
                <dd>{contests.length}</dd>
              </div>
              <div>
                <dt>Judges</dt>
                <dd>{platforms}</dd>
              </div>
            </dl>
          )}
        </div>
        {data && <Board events={upcoming} />}
      </section>

      {upcoming.length > 0 && (
        <section className="home-section">
          <div className="section-head">
            <h2>Next events</h2>
            <Link to="/events" className="arrow-link">
              View all →
            </Link>
          </div>
          <div className="event-grid">
            {upcoming.map((event, i) => (
              <EventCard key={event.id} event={event} index={i} />
            ))}
          </div>
        </section>
      )}

      {contests?.length > 0 && (
        <section className="home-section">
          <div className="section-head">
            <h2>Online rounds</h2>
            <Link to="/contests" className="arrow-link">
              All contests →
            </Link>
          </div>
          <ContestTable contests={contests.slice(0, 4)} />
        </section>
      )}
    </>
  );
}
