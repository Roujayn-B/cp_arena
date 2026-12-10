import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const displayName = user?.club_profile?.name ?? user?.username;

  return (
    <header className="navbar" id="top">
      <nav className="container navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-balloon" aria-hidden="true" />
          CP Events
        </Link>

        <div className="nav-links">
          <NavLink to="/" end>
            Home
          </NavLink>
          <NavLink to="/events">Events</NavLink>
          <NavLink to="/contests">Contests</NavLink>
          {user?.role === "PARTICIPANT" && <NavLink to="/my-registrations">My registrations</NavLink>}
          {user?.role === "CLUB" && <NavLink to="/club">Dashboard</NavLink>}
        </div>

        <div className="nav-auth">
          {user ? (
            <>
              <span className="nav-user" data-testid="nav-user">
                {displayName}
              </span>
              <button type="button" className="btn btn-small" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-small">
                Log in
              </Link>
              <Link to="/signup" className="btn btn-small btn-primary">
                Sign up →
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
