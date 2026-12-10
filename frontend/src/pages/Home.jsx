import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export default function Home() {
  const { user } = useAuth();

  return (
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
  );
}
