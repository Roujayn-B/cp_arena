import { Link } from "react-router-dom";
import { dayOfMonth, eventTone, formatFee, monthYearTime, registrationState } from "../utils/format";
import RegistrationBadge from "./RegistrationBadge";
import Seats from "./Seats";

const CTA = { open: "Register →", full: "Full", closed: "Details →" };

// `index` staggers the entrance animation of cards in a grid.
export default function EventCard({ event, index = 0 }) {
  const state = registrationState(event);
  return (
    <Link to={`/events/${event.id}`} className="event-card" style={{ "--i": index }}>
      <div className={`event-card-top tone-${eventTone(event)}${event.poster ? " has-poster" : ""}`}>
        {event.poster && <img src={event.poster} alt="" loading="lazy" />}
        <div className="badges">
          {!event.is_published && <span className="badge">Draft</span>}
          <RegistrationBadge event={event} short />
        </div>
        <span className="event-card-day" aria-hidden="true">
          {dayOfMonth(event.start_at)}
        </span>
        <span className="event-card-when">{monthYearTime(event.start_at)}</span>
      </div>
      <div className="event-card-body">
        <h3>{event.title}</h3>
        <p className="event-card-place">
          {event.club_name} · {event.location}
        </p>
        <Seats event={event} />
        <p className="event-card-fee">Fee: {formatFee(event.fee, event.fee_details)}</p>
        <span className={`event-card-cta${state === "open" ? "" : " is-muted"}`}>{CTA[state]}</span>
      </div>
    </Link>
  );
}
