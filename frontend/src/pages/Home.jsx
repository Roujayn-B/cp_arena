import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getEvents } from "../api/events";
import EventCard from "../components/EventCard";
import { useAuth } from "../context/useAuth";

export default function Home() {
  const { user } = useAuth();
  const params = { page: 1, upcoming: 1 };
  const { data } = useQuery({ queryKey: ["events", params], queryFn: () => getEvents(params) });
  const upcoming = data?.results.slice(0, 3) ?? [];

  return (
    <>
      <section className="hero">
        <h1>Competitive programming events, in one place</h1>
        <p className="lead">
          Clubs publish their contests. Participants find them and register their team in a minute. Plus every
          upcoming round on Codeforces, LeetCode and AtCoder.
        </p>
        <div className="actions">
          <Link to="/events" className="btn btn-primary">
            Browse events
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
      </section>

      {upcoming.length > 0 && (
        <section>
          <div className="section-header">
            <h2>Next events</h2>
            <Link to="/events">See all →</Link>
          </div>
          <div className="event-grid">
            {upcoming.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
