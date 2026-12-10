import { registrationState } from "../utils/format";

const LABELS = { open: "Registration open", full: "Full", closed: "Registration closed" };

export default function RegistrationBadge({ event }) {
  const state = registrationState(event);
  return <span className={`badge badge-${state}`}>{LABELS[state]}</span>;
}
