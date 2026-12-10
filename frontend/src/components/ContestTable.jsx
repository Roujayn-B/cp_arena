import { formatDuration, formatShortDateTime, fromNow, googleCalendarUrl, platformName } from "../utils/format";

// Online contests (Codeforces, LeetCode...) as a table. Used by the home and contests pages.
export default function ContestTable({ contests }) {
  return (
    <div className="table-wrap">
      <table className="table table-stack">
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
          {contests.map((c) => (
            <tr key={c.id}>
              <td data-label="Platform">
                <span className={`badge platform-${c.platform}`}>{platformName(c.platform)}</span>
              </td>
              <td className="contest-name" data-label="Contest">
                <a href={c.url} target="_blank" rel="noreferrer">
                  {c.name}
                </a>
              </td>
              <td className="mono-cell" data-label="Starts">
                {formatShortDateTime(c.start_at)}
                <div className="muted">{fromNow(c.start_at)}</div>
              </td>
              <td className="mono-cell" data-label="Duration">
                {formatDuration(c.duration_seconds / 60)}
              </td>
              <td>
                <div className="row-actions">
                  <a href={googleCalendarUrl(c)} target="_blank" rel="noreferrer" className="btn btn-small">
                    Add to calendar
                  </a>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
