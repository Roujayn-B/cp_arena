import { Link } from "react-router-dom";
import { formatDateTime, formatFee } from "../utils/format";
import RegistrationBadge from "./RegistrationBadge";

export default function EventCard({ event }) {
  return (
    <Link to={`/events/${event.id}`} className="event-card card">
      <div className="event-card-poster">
        {event.poster ? <img src={event.poster} alt="" loading="lazy" /> : <span>{event.title.charAt(0)}</span>}
      </div>
      <div className="event-card-body">
        <div className="badges">
          {!event.is_published && <span className="badge">Draft</span>}
          <RegistrationBadge event={event} />
        </div>
        <h3>{event.title}</h3>
        <p className="muted">{event.club_name}</p>
        <dl className="meta">
          <dt>When</dt>
          <dd>{formatDateTime(event.start_at)}</dd>
          <dt>Where</dt>
          <dd>{event.location}</dd>
          <dt>Fee</dt>
          <dd>{formatFee(event.fee, event.fee_details)}</dd>
        </dl>
      </div>
    </Link>
  );
}
