import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api';
import { Banner, Button, PageHeader } from '../../components/ui';

type ImportSummary = { id: string; filename: string | null; created_at: string; row_count: number };

type ExportFormat = 'xlsx' | 'csv';

export function Exports() {
  const [error, setError] = useState('');
  const [pendingFormat, setPendingFormat] = useState<ExportFormat | null>(null);
  const [lastFormat, setLastFormat] = useState<ExportFormat>('xlsx');
  const history = useQuery({
    queryKey: ['imports'],
    queryFn: () => api<{ imports: ImportSummary[] }>('/v1/dashboard/imports'),
  });

  async function download(format: ExportFormat) {
    setError('');
    setPendingFormat(format);
    setLastFormat(format);
    try {
      const isoDate = new Date().toISOString().slice(0, 10);
      if (format === 'xlsx') {
        const blob = await api<Blob>('/v1/dashboard/exports/fans.xlsx');
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `golden-record-fans-${isoDate}.xlsx`;
        link.click();
        URL.revokeObjectURL(url);
      } else {
        const csv = await api<string>('/v1/dashboard/exports/fans');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'fans.csv';
        link.click();
        URL.revokeObjectURL(url);
      }
    } catch {
      setError('The server may be waking up. Please try again in a moment.');
    } finally {
      setPendingFormat(null);
    }
  }

  const pending = pendingFormat !== null;

  return (
    <div className="stack">
      <PageHeader
        title="Exports"
        lede="This file is the current live people in the organization. Merged-away records are not their own rows."
      />
      <div className="row">
        <Button type="button" disabled={pending} onClick={() => download('xlsx')}>
          {pendingFormat === 'xlsx' ? 'Preparing export' : 'Download Excel (.xlsx)'}
        </Button>
        <Button type="button" secondary disabled={pending} onClick={() => download('csv')}>
          {pendingFormat === 'csv' ? 'Preparing export' : 'Download CSV'}
        </Button>
      </div>
      {error ? (
        <Banner kind="empty">
          {error}{' '}
          <button type="button" disabled={pending} onClick={() => download(lastFormat)}>Try again</button>
        </Banner>
      ) : null}
      <h2>Import history</h2>
      {history.isLoading ? <p>Loading history.</p> : null}
      {history.isError ? (
        <Banner kind="empty">
          The server may be waking up. Please try again in a moment.{' '}
          <button type="button" onClick={() => history.refetch()}>Try again</button>
        </Banner>
      ) : null}
      {history.data && history.data.imports.length === 0 ? <Banner kind="empty">No imports yet.</Banner> : null}
      {history.data && history.data.imports.length > 0 ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>File</th><th>Rows</th><th>When</th></tr></thead>
            <tbody>
              {history.data.imports.map((item) => (
                <tr key={item.id}>
                  <td>{item.filename || 'Untitled import'}</td>
                  <td>{item.row_count}</td>
                  <td>{new Date(item.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
