import { registrationState } from "../utils/format";

const LABELS = { open: "Registration open", full: "Full", closed: "Registration closed" };
const SHORT = { open: "Open", full: "Full", closed: "Closed" };

export default function RegistrationBadge({ event, short = false }) {
  const state = registrationState(event);
  return <span className={`badge badge-${state}`}>{(short ? SHORT : LABELS)[state]}</span>;
}
