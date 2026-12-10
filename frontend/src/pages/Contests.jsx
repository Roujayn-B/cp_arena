import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { getContests } from "../api/events";
import { errorMessages } from "../api/errors";
import ErrorList from "../components/ErrorList";
import { formatDateTime, formatDuration, fromNow, googleCalendarUrl, platformName } from "../utils/format";

const PLATFORMS = ["all", "codeforces", "leetcode", "atcoder", "codechef"];

export default function Contests() {
  const [platform, setPlatform] = useState("all");
  const { data: contests, isPending, error } = useQuery({
    queryKey: ["contests"],
    queryFn: getContests,
    staleTime: 5 * 60 * 1000, // the backend refreshes this list every few hours
  });

  const countFor = (p) => (p === "all" ? contests.length : contests.filter((c) => c.platform === p).length);
  const shown = contests ? contests.filter((c) => platform === "all" || c.platform === platform) : [];

  return (
    <section>
      <h1>Online contests</h1>
      <p className="muted">Upcoming rounds on the big judges. Times are shown in your local time zone.</p>

      {isPending && <p className="muted">Loading contests…</p>}
      {error && <ErrorList messages={errorMessages(error)} />}

      {contests && (
        <>
          <div className="tabs" role="tablist">
            {PLATFORMS.map((p) => (
              <button
                key={p}
                type="button"
                role="tab"
                aria-selected={p === platform}
                className={`tab${p === platform ? " active" : ""}`}
                onClick={() => setPlatform(p)}
              >
                {p === "all" ? "All" : platformName(p)} <span className="tab-count">{countFor(p)}</span>
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <p className="empty">No upcoming contests{platform !== "all" && ` on ${platformName(platform)}`} right now.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Platform</th>
                    <th>Contest</th>
                    <th>Starts</th>
                    <th>Duration</th>
                    <th>
                      <span className="sr-only">Calendar</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <span className={`badge platform-${c.platform}`}>{platformName(c.platform)}</span>
                      </td>
                      <td>
                        <a href={c.url} target="_blank" rel="noreferrer">
                          {c.name}
                        </a>
                      </td>
                      <td>
                        {formatDateTime(c.start_at)}
                        <div className="muted small">{fromNow(c.start_at)}</div>
                      </td>
                      <td>{formatDuration(c.duration_seconds / 60)}</td>
                      <td>
                        <a href={googleCalendarUrl(c)} target="_blank" rel="noreferrer" className="small">
                          Add to calendar
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
