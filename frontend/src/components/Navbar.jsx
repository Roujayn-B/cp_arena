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
    <header className="navbar">
      <nav className="container navbar-inner">
        <Link to="/" className="brand">
          CP Events
        </Link>

        <div className="nav-links">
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
              <button type="button" className="btn btn-ghost" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <Link to="/signup" className="btn btn-primary">
                Sign up
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
