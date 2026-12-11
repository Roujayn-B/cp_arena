import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";

const YEAR = new Date().getFullYear();

// Orange "host a contest" band, shown on the home page to guests and clubs.
function CtaBand({ user }) {
  const isClub = user?.role === "CLUB";
  return (
    <section className="cta-band">
      <div className="container cta-inner">
        <h2>
          Running a contest?
          <br />
          Get it on the board.
        </h2>
        <Link to={isClub ? "/club/events/new" : "/signup"} className="btn btn-dark">
          {isClub ? "Create event →" : "Create a club account →"}
        </Link>
      </div>
    </section>
  );
}

export default function Footer() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const showCta = pathname === "/" && user?.role !== "PARTICIPANT";

  return (
    <footer className="site-footer">
      {showCta && <CtaBand user={user} />}
      <div className="container footer-inner">
        <span>© {YEAR} CP Arena</span>
        <nav aria-label="Footer">
          <Link to="/events">Events</Link>
          <Link to="/contests">Contests</Link>
          <Link to="/privacy">Privacy</Link>
          <a href="#top">Back to top ↑</a>
        </nav>
      </div>
    </footer>
  );
}
