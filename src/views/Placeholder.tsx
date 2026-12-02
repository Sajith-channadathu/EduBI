'use client';
import { Link, useRoute } from '@/lib/router';

export function Placeholder() {
  const { path } = useRoute();
  return (
    <div className="page"><div className="wrap">
      <div className="panel panel-pad" style={{ maxWidth: 640 }}>
        <h1 className="serif" style={{ fontSize: 26, marginBottom: 8 }}>This page is coming in the next build stage</h1>
        <p className="muted">Route <code>{path}</code> is part of the inner pages stage. The homepage and navigation are ready to review now.</p>
        <Link to="/" className="btn btn-navy">Back to the homepage</Link>
      </div>
    </div></div>
  );
}
