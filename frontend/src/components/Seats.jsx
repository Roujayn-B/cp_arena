// "12 / 40 teams" with a fill bar, or "12 teams registered" when there is no limit.
export default function Seats({ event }) {
  const teams = event.teams_count;
  if (event.max_teams == null) {
    return (
      <p className="seats-text">
        {teams} team{teams === 1 ? "" : "s"} registered · no limit
      </p>
    );
  }
  const fill = Math.min(100, Math.round((teams / event.max_teams) * 100));
  return (
    <div className="seats">
      <div
        className="seat-bar"
        role="meter"
        aria-label="Teams registered"
        aria-valuemin={0}
        aria-valuemax={event.max_teams}
        aria-valuenow={Math.min(teams, event.max_teams)}
      >
        <span style={{ width: `${fill}%` }} />
      </div>
      <p className="seats-text">
        {teams} / {event.max_teams} teams
      </p>
    </div>
  );
}
