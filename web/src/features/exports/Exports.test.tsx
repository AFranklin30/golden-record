import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { createQueryClient } from '../../queryClient';
import { Exports } from './Exports';

function json(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (): string => 'application/json' },
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

function renderExports() {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false } });
  render(
    <QueryClientProvider client={client}>
      <Exports />
    </QueryClientProvider>,
  );
}

describe('exports page', () => {
  test('shows a friendly wake-up message with retry when history fails to load', async () => {
    let attempts = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      attempts += 1;
      if (attempts === 1) return json(503, { error: 'service unavailable' });
      return json(200, {
        imports: [{ id: 'imp-1', filename: 'demo.csv', created_at: '2026-11-14T12:00:00.000Z', row_count: 195 }],
      });
    }));

    renderExports();
    const banner = await screen.findByRole('status');
    expect(banner).toHaveTextContent('The server may be waking up. Please try again in a moment.');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('demo.csv')).toBeInTheDocument();
  });

  test('downloads customer-ready Excel (.xlsx) from /v1/dashboard/exports/fans.xlsx', async () => {
    const fetchMock = vi.fn(async (path: string) => {
      if (String(path).includes('/exports/fans.xlsx')) {
        return {
          ok: true,
          status: 200,
          headers: {
            get: (): string => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          },
          blob: async () => new Blob(['xlsx-binary'], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          }),
        };
      }
      return json(200, { imports: [] });
    });
    vi.stubGlobal('fetch', fetchMock);
    const createObjectURL = vi.fn(() => 'blob:mock-xlsx');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    renderExports();
    fireEvent.click(await screen.findByRole('button', { name: 'Download Excel (.xlsx)' }));

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/v1/dashboard/exports/fans.xlsx',
        expect.objectContaining({ credentials: 'include' }),
      );
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-xlsx');
    });

    clickSpy.mockRestore();
  });

  test('shows a friendly wake-up message with retry when export download fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async (path: string) => {
      if (String(path).includes('/exports/fans')) {
        return json(503, { error: 'service unavailable' });
      }
      return json(200, { imports: [] });
    }));

    renderExports();
    fireEvent.click(await screen.findByRole('button', { name: 'Download Excel (.xlsx)' }));
    expect(await screen.findByText(/The server may be waking up\. Please try again in a moment\./)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
