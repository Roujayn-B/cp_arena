import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { contestsQuery, getEvents } from "../api/events";
import ContestTable from "../components/ContestTable";
import EventCard from "../components/EventCard";
import ProblemCard from "../components/ProblemCard";
import { useAuth } from "../context/useAuth";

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
        <ProblemCard />
      </section>

      {data && (
        <section className="home-section">
          <div className="section-head">
            <h2>Next events</h2>
            <Link to="/events" className="arrow-link">
              View all →
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="empty">No upcoming events yet. Clubs publish them here, check back soon.</p>
          ) : (
            <div className="event-grid">
              {upcoming.map((event, i) => (
                <EventCard key={event.id} event={event} index={i} />
              ))}
            </div>
          )}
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
