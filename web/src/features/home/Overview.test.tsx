import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import { createQueryClient } from '../../queryClient';
import { Overview } from './Overview';

function json(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

function renderOverview() {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Overview />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('overview summary counts', () => {
  test('renders the four summary boxes with counts from /v1/dashboard/summary', async () => {
    vi.stubGlobal('fetch', vi.fn(async (path: string) => {
      const url = String(path);
      if (url === '/v1/dashboard/summary') {
        return json(200, {
          total_records: 42,
          likely_duplicates: 17,
          pending_reviews: 5,
          completed_reviews: 11,
        });
      }
      if (url === '/v1/dashboard/imports') {
        return json(200, { imports: [] });
      }
      return json(404, { error: 'not found' });
    }));

    renderOverview();

    const totalHeading = await screen.findByRole('heading', { name: 'Total records' });
    expect(await within(totalHeading.closest('section')!).findByText('42')).toBeInTheDocument();

    const duplicatesHeading = screen.getByRole('heading', { name: 'Likely duplicates found' });
    expect(within(duplicatesHeading.closest('section')!).getByText('17')).toBeInTheDocument();

    const waitingHeading = screen.getByRole('heading', { name: 'Reviews still waiting' });
    expect(within(waitingHeading.closest('section')!).getByText('5')).toBeInTheDocument();

    const completedHeading = screen.getByRole('heading', { name: 'Reviews completed' });
    expect(within(completedHeading.closest('section')!).getByText('11')).toBeInTheDocument();
    expect(within(completedHeading.closest('section')!).getByText('Merged or kept separate')).toBeInTheDocument();
    expect(within(completedHeading.closest('section')!).getByRole('link', { name: 'View completed' })).toHaveAttribute(
      'href',
      '/reviews?status=completed',
    );
  });

  test('shows an error banner when summary counts fail to load', async () => {
    vi.stubGlobal('fetch', vi.fn(async (path: string) => {
      const url = String(path);
      if (url === '/v1/dashboard/summary') {
        return json(500, { error: 'internal error' });
      }
      return json(200, { imports: [] });
    }));

    renderOverview();
    expect(await screen.findByText(/Summary counts could not be loaded\./)).toBeInTheDocument();
    expect(await screen.findByText(/No imports yet\./)).toBeInTheDocument();
  });
});
