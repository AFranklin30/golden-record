import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api';
import { Banner, PageHeader } from '../../components/ui';

type Summary = {
  total_records: number;
  likely_duplicates: number;
  pending_reviews: number;
  completed_reviews: number;
};

type ImportSummary = {
  id: string;
  filename: string | null;
  created_at: string;
  row_count: number;
  error_count: number;
};

export function Overview() {
  const summary = useQuery({
    queryKey: ['summary'],
    queryFn: () => api<Summary>('/v1/dashboard/summary'),
  });
  const imports = useQuery({
    queryKey: ['imports'],
    queryFn: () => api<{ imports: ImportSummary[] }>('/v1/dashboard/imports'),
  });
  const recent = imports.data?.imports.slice(0, 5) || [];

  return (
    <div className="stack">
      <PageHeader
        title="Overview"
        lede="What is waiting in this organization, and the latest files that were imported."
      />
      {summary.isError ? (
        <Banner kind="error">
          Summary counts could not be loaded.{' '}
          <button type="button" onClick={() => summary.refetch()}>Try again</button>
        </Banner>
      ) : null}
      <div className="stat-row">
        <section className="panel stack">
          <h2>Total records</h2>
          {summary.isLoading ? <p>Loading summary.</p> : null}
          {summary.data ? <p className="stat">{summary.data.total_records}</p> : null}
          <Link to="/records">View records</Link>
        </section>
        <section className="panel stack">
          <h2>Likely duplicates found</h2>
          {summary.isLoading ? <p>Loading summary.</p> : null}
          {summary.data ? <p className="stat">{summary.data.likely_duplicates}</p> : null}
          <Link to="/reviews">View duplicates</Link>
        </section>
        <section className="panel stack">
          <h2>Reviews still waiting</h2>
          {summary.isLoading ? <p>Loading summary.</p> : null}
          {summary.data ? <p className="stat">{summary.data.pending_reviews}</p> : null}
          <Link to="/reviews">Open the review queue</Link>
        </section>
        <section className="panel stack">
          <h2>Reviews completed</h2>
          {summary.isLoading ? <p>Loading summary.</p> : null}
          {summary.data ? <p className="stat">{summary.data.completed_reviews}</p> : null}
          <p className="person-meta">Merged or kept separate</p>
          <Link to="/reviews?status=completed">View completed</Link>
        </section>
      </div>
      <section className="panel stack">
        <h2>Next import</h2>
        <p>Upload a customer file, check the rows, then import. Nothing merges on its own.</p>
        <div>
          <Link className="button" to="/imports/new">New import</Link>
        </div>
      </section>
      <section className="stack">
        <h2>Recent imports</h2>
        {imports.isLoading ? <p>Loading imports.</p> : null}
        {imports.isError ? <Banner kind="error">Imports could not be loaded. <button type="button" onClick={() => imports.refetch()}>Try again</button></Banner> : null}
        {imports.data && recent.length === 0 ? <Banner kind="empty">No imports yet. <Link to="/imports/new">Import a file</Link></Banner> : null}
        {recent.length > 0 ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>File</th><th>Rows</th><th>Errors</th><th>When</th></tr></thead>
              <tbody>
                {recent.map((item) => (
                  <tr key={item.id}>
                    <td><Link to={`/imports/${item.id}`}>{item.filename || 'Untitled import'}</Link></td>
                    <td>{item.row_count}</td>
                    <td>{item.error_count}</td>
                    <td>{new Date(item.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}
