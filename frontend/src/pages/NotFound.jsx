import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <section className="not-found">
      <p className="verdict">Wrong answer on test 404</p>
      <h1>Page not found</h1>
      <p className="muted">This page doesn&apos;t exist.</p>
      <Link to="/" className="btn btn-primary">
        Back to home
      </Link>
    </section>
  );
}
