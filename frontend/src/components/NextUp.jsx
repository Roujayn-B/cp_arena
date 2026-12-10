import { useQuery } from "@tanstack/react-query";
import { contestsQuery } from "../api/events";
import useNow from "../hooks/useNow";
import { formatCountdown, formatShortDateTime, platformName } from "../utils/format";

// Black bar under the navbar: the next (or running) online contest with a countdown.
export default function NextUp() {
  const { data: contests } = useQuery(contestsQuery);
  const now = useNow();

  const next = contests
    ?.map((c) => ({ ...c, start: Date.parse(c.start_at), end: Date.parse(c.start_at) + c.duration_seconds * 1000 }))
    .filter((c) => c.end > now)
    .sort((a, b) => a.start - b.start)[0];
  if (!next) return null;

  const live = next.start <= now;
  return (
    <aside className="ticker" aria-label="Next online contest">
      <div className="container ticker-inner">
        <span className={`ticker-tag${live ? " live" : ""}`}>{live ? "Live" : "Next up"}</span>
        <a href={next.url} target="_blank" rel="noreferrer" className="ticker-name">
          {next.name}
        </a>
        <span className="ticker-when">
          {platformName(next.platform)} · {formatShortDateTime(next.start_at)}
        </span>
        <span className="ticker-countdown">
          {live ? `ends in ${formatCountdown(next.end - now)}` : `starts in ${formatCountdown(next.start - now)}`}
        </span>
      </div>
    </aside>
  );
}
