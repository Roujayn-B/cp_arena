// "Upcoming | Past" switch used by the events list and the club dashboard.
export default function WhenTabs({ past, onChange }) {
  return (
    <div className="tabs" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={!past}
        className={`tab${!past ? " active" : ""}`}
        onClick={() => onChange(false)}
      >
        Upcoming
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={past}
        className={`tab${past ? " active" : ""}`}
        onClick={() => onChange(true)}
      >
        Past
      </button>
    </div>
  );
}
