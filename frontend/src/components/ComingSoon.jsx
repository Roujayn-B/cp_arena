// Temporary page body for screens that are built in Phase 6.
export default function ComingSoon({ title, children }) {
  return (
    <section>
      <h1>{title}</h1>
      <p className="muted">{children ?? "This page is built in Phase 6."}</p>
    </section>
  );
}
