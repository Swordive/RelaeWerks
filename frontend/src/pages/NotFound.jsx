import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="rw-lost">
      <strong aria-hidden="true">404</strong>
      <h1>This page wandered off.</h1>
      <p>The link may be old or mistyped.</p>
      <Link className="small-action" to="/">Back to dashboard</Link>
    </div>
  );
}
