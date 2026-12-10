import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";

// <ProtectedRoute>               -> any logged-in user
// <ProtectedRoute role="CLUB">   -> only clubs (others are sent home)
export default function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p className="muted">Loading…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}
