// Big page title with an optional line above it, a short intro and actions on the right.
// `compact` for long titles (event names, club names).
export default function PageHeader({ title, eyebrow, lead, compact = false, children }) {
  return (
    <header className={`page-header${compact ? " compact" : ""}`}>
      <div className="page-header-main">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
      </div>
      {(lead || children) && (
        <div className="page-header-side">
          {lead && <p className="lead">{lead}</p>}
          {children}
        </div>
      )}
    </header>
  );
}
