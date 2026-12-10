import { useContext } from "react";
import { AuthContext } from "./auth-context";

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}

// Where each role lands after logging in.
export function homePathFor(user) {
  if (user?.role === "CLUB") return "/club";
  if (user?.role === "PARTICIPANT") return "/events";
  return "/";
}
