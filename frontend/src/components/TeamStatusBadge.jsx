const LABELS = { PENDING: "Pending", CONFIRMED: "Confirmed", CANCELLED: "Cancelled" };

export default function TeamStatusBadge({ status }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{LABELS[status] ?? status}</span>;
}
