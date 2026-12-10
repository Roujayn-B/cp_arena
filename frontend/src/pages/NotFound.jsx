import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <section>
      <h1>Page not found</h1>
      <p className="muted">This page doesn&apos;t exist.</p>
      <Link to="/" className="btn">
        Back to home
      </Link>
    </section>
  );
}
