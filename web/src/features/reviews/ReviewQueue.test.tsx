import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import { createQueryClient } from '../../queryClient';
import { ReviewDetail } from './ReviewDetail';
import { ReviewList } from './ReviewList';

const pendingId = '11111111-1111-4111-8111-111111111111';
const confirmedId = '22222222-2222-4222-8222-222222222222';

function json(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

function person(name: string, email: string) {
  return { name: [name], email: [email], dob: ['1990-04-02'], zip: ['73101'], phone: [] };
}

function review(id: string, status: string, left: string, right: string) {
  return {
    conflict_id: id,
    status,
    confidence_score: 0.4,
    signals_matched: [{ signal: 'name_plus_dob' }],
    reviewed_at: status === 'pending' ? null : '2026-11-14T06:00:00.000Z',
    person_a: person(left, `${left.split(' ')[0].toLowerCase()}@example.com`),
    person_b: person(right, `${right.split(' ')[0].toLowerCase()}@example.com`),
  };
}

function renderQueue(initialEntry = '/reviews') {
  const client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/reviews" element={<ReviewList />} />
          <Route path="/reviews/:id" element={<ReviewDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function renderReview(id: string) {
  const client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/reviews/${id}`]}>
        <Routes>
          <Route path="/reviews/:id" element={<ReviewDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('review queue', () => {
  test('pending is the default, and confirmed or rejected rows open from their own view', async () => {
    vi.stubGlobal('fetch', vi.fn(async (path: string) => {
      const url = String(path);
      if (url.includes('status=confirmed')) {
        return json(200, { reviews: [review(confirmedId, 'confirmed', 'Ada Lovelace', 'A Lovelace')] });
      }
      if (url.includes('status=rejected')) {
        return json(200, { reviews: [review(pendingId, 'rejected', 'Grace Hopper', 'G Hopper')] });
      }
      if (url.includes(`/reviews/${confirmedId}`)) {
        return json(200, review(confirmedId, 'confirmed', 'Ada Lovelace', 'A Lovelace'));
      }
      return json(200, { reviews: [review(pendingId, 'pending', 'Jane Doe', 'Jane Doe')] });
    }));

    renderQueue();
    expect(await screen.findByRole('button', { name: 'Pending', pressed: true })).toBeInTheDocument();
    expect((await screen.findAllByText('Jane Doe')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Merged' }));
    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getAllByText('Merged').length).toBeGreaterThan(0);
    expect(screen.queryByText('Jane Doe')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Open' }));
    expect(await screen.findByRole('heading', { name: 'Review' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo merge' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Back to the queue' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Kept separate' }));
    expect(await screen.findByText('Grace Hopper')).toBeInTheDocument();
  });

  test('opening /reviews?status=completed loads merged, kept separate, and merge undone together', async () => {
    const unmergedId = '33333333-3333-4333-8333-333333333333';
    vi.stubGlobal('fetch', vi.fn(async (path: string) => {
      const url = String(path);
      if (url.includes('status=confirmed')) {
        return json(200, { reviews: [review(confirmedId, 'confirmed', 'Ada Lovelace', 'A Lovelace')] });
      }
      if (url.includes('status=rejected')) {
        return json(200, { reviews: [review(pendingId, 'rejected', 'Grace Hopper', 'G Hopper')] });
      }
      if (url.includes('status=unmerged')) {
        return json(200, { reviews: [review(unmergedId, 'unmerged', 'Alan Turing', 'A Turing')] });
      }
      return json(200, { reviews: [] });
    }));

    renderQueue('/reviews?status=completed');
    expect(await screen.findByRole('button', { name: 'Completed', pressed: true })).toBeInTheDocument();
    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('Grace Hopper')).toBeInTheDocument();
    expect(screen.getByText('Alan Turing')).toBeInTheDocument();
    expect(screen.getAllByText('Merged').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Kept separate').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Merge undone').length).toBeGreaterThan(0);
  });

  test('review queue header omits server score note and shows Confidence column in plain words', async () => {
    const highId = '44444444-4444-4444-8444-444444444444';
    const medId = '55555555-5555-4555-8555-555555555555';
    const nullId = '66666666-6666-4666-8666-666666666666';
    vi.stubGlobal('fetch', vi.fn(async () => json(200, {
      reviews: [
        { ...review(pendingId, 'pending', 'Jane Doe', 'J Doe'), confidence_score: '0.300' },
        { ...review(medId, 'pending', 'Sam Lee', 'S Lee'), confidence_score: 0.72 },
        { ...review(highId, 'pending', 'Alex Kim', 'A Kim'), confidence_score: 0.91 },
        { ...review(nullId, 'pending', 'Pat Cruz', 'P Cruz'), confidence_score: null },
      ],
    })));

    renderQueue();
    expect(await screen.findByText('These pairs may be the same person. Nothing merges until you confirm.')).toBeInTheDocument();
    expect(screen.queryByText(/The score comes from the server/i)).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Confidence' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Server score' })).not.toBeInTheDocument();
    expect(screen.getByText('Low confidence')).toBeInTheDocument();
    expect(screen.getByText('Medium confidence')).toBeInTheDocument();
    expect(screen.getByText('High confidence')).toBeInTheDocument();
    expect(screen.getByText('Not scored')).toBeInTheDocument();
    expect(screen.queryByText('0.300')).not.toBeInTheDocument();
    expect(screen.queryByText('0.72')).not.toBeInTheDocument();
    expect(screen.queryByText('0.91')).not.toBeInTheDocument();
  });
});

describe('review decision', () => {
  test('a pending review can merge or stay separate, and undo is absent', async () => {
    const calls: string[] = [];
    let current = review(pendingId, 'pending', 'Jane Doe', 'Jane Doe');
    vi.stubGlobal('fetch', vi.fn(async (_path: string, init?: RequestInit) => {
      const url = String(_path);
      if (init?.method === 'POST' && url.endsWith('/confirm')) {
        calls.push('confirm');
        current = { ...current, status: 'confirmed', reviewed_at: '2026-11-14T06:00:00.000Z' };
        return json(200, { status: 'confirmed' });
      }
      if (init?.method === 'POST' && url.endsWith('/reject')) {
        calls.push('reject');
        current = { ...current, status: 'rejected' };
        return json(200, { status: 'rejected' });
      }
      return json(200, current);
    }));

    renderReview(pendingId);
    expect(await screen.findByRole('button', { name: 'Confirm same person' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep separate' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo merge' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm same person' }));
    expect(screen.getByRole('heading', { name: 'Merge these records?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    expect(await screen.findByText('These records were merged.')).toBeInTheDocument();
    expect(screen.getAllByText('These records were merged.')).toHaveLength(1);
    expect(screen.queryByRole('columnheader', { name: 'New record' })).not.toBeInTheDocument();
    expect(screen.getByText('Merged into the existing record.')).toBeInTheDocument();
    expect(calls).toEqual(['confirm']);
  });

  test('undo merge asks first, then shows the reversed status once', async () => {
    let current = review(confirmedId, 'confirmed', 'Ada Lovelace', 'A Lovelace');
    vi.stubGlobal('fetch', vi.fn(async (_path: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        current = { ...current, status: 'unmerged' };
        return json(200, { status: 'unmerged' });
      }
      return json(200, current);
    }));

    renderReview(confirmedId);
    expect(await screen.findByText('These records were merged.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm same person' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Undo merge' }));
    expect(screen.getByRole('heading', { name: 'Undo this merge?' })).toBeInTheDocument();
    expect(screen.getByText(/separated again/)).toBeInTheDocument();
    const confirmUndo = screen.getAllByRole('button', { name: 'Undo merge' }).at(-1);
    if (!confirmUndo) throw new Error('missing confirm button');
    fireEvent.click(confirmUndo);
    expect(await screen.findByText('A previous merge was reversed. These records are separate again.')).toBeInTheDocument();
    expect(screen.getAllByText('A previous merge was reversed. These records are separate again.')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Undo merge' })).not.toBeInTheDocument();
  });

  test('a failed undo stays on the page and a second click does not send another request', async () => {
    let posts = 0;
    let release: (value: unknown) => void = () => {};
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    vi.stubGlobal('fetch', vi.fn(async (_path: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posts += 1;
        if (posts === 1) {
          await gate;
          return json(409, { error: 'unmerge already completed' });
        }
        return json(500, { error: 'should not be called' });
      }
      return json(200, review(confirmedId, 'confirmed', 'Ada Lovelace', 'A Lovelace'));
    }));

    renderReview(confirmedId);
    fireEvent.click(await screen.findByRole('button', { name: 'Undo merge' }));
    const confirm = screen.getAllByRole('button', { name: 'Undo merge' }).at(-1);
    if (!confirm) throw new Error('missing confirm button');
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    release(undefined);
    expect(await screen.findByText('unmerge already completed')).toBeInTheDocument();
    expect(posts).toBe(1);
  });

  test('a rejected review explains that the records stayed separate', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(200, review(pendingId, 'rejected', 'Grace Hopper', 'G Hopper'))));
    renderReview(pendingId);
    expect(await screen.findByText('These records were kept separate.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo merge' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm same person' })).not.toBeInTheDocument();
  });

  test('a closed review shows the reviewer email', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(200, {
      ...review(confirmedId, 'confirmed', 'Ada Lovelace', 'A Lovelace'),
      reviewed_by: 'reviewer@example.com',
    })));
    renderReview(confirmedId);
    expect(await screen.findByText(/by reviewer@example\.com/)).toBeInTheDocument();
  });

  test('shows Not scored when confidence_score is null, never null or 0', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(200, {
      ...review(pendingId, 'pending', 'Jordan Taylor', 'Jordan Taylor'),
      confidence_score: null,
    })));
    renderReview(pendingId);
    expect(await screen.findByText(/Possible match \(Not scored\)/)).toBeInTheDocument();
    expect(screen.queryByText(/score of null/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/score of 0/i)).not.toBeInTheDocument();
  });

  test('review detail deduplicates repeated field values and shows plain-language header without raw score', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(200, {
      conflict_id: pendingId,
      status: 'pending',
      confidence_score: '0.300',
      signals_matched: [{ signal: 'name_plus_dob' }],
      reviewed_at: null,
      person_a: { name: ['lily walsh', 'lily walsh'], email: ['lily.1@example.com'], dob: ['1974-11-14'], zip: ['60601'], phone: [] },
      person_b: { name: ['lily walsh'], email: ['lily.2@example.com'], dob: ['1974-11-14'], zip: ['55401'], phone: [] },
    })));
    renderReview(pendingId);
    expect(await screen.findByText(
      'Possible match (Low confidence): same name and birthday, but different email and ZIP. A person should decide.',
    )).toBeInTheDocument();
    expect(screen.queryByText(/0\.300/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Signals the server recorded/i)).not.toBeInTheDocument();
    expect(screen.queryByText('lily walsh, lily walsh')).not.toBeInTheDocument();
    expect(screen.getAllByText('lily walsh')).toHaveLength(2);
  });

  test('multi-candidate review renders all candidates and sends candidate_fan_id on confirm', async () => {
    const fanA = 'aaaaaaaa-1111-4111-8111-111111111111';
    const fanB = 'bbbbbbbb-2222-4222-8222-222222222222';
    let postedBody = '';
    const multiReview = {
      conflict_id: pendingId,
      fan_id_a: fanA,
      fan_id_b: 'cccccccc-3333-4333-8333-333333333333',
      status: 'pending',
      confidence_score: null,
      signals_matched: { rule: 'd023_multiple_exact_name_dob_conflict', not_scored: true },
      reviewed_at: null,
      person_a: person('Jordan Taylor', 'old@example.com'),
      person_b: { name: ['Jordan Taylor'], email: ['jordan@example.com'], dob: ['1990-05-10'], zip: [], phone: [] },
      candidates: [
        {
          fan_id: fanA,
          score: null,
          not_scored: true,
          signals: [{ signal: 'dob_veto' }],
          disposition: 'vetoed_dob_conflict',
          veto_triggered: true,
          person: { name: ['Jordan Taylor'], email: ['old@example.com'], dob: ['1980-01-01'], zip: [], phone: [] },
        },
        {
          fan_id: fanB,
          score: 0.9,
          not_scored: false,
          signals: [{ signal: 'email_similarity' }, { signal: 'name_plus_dob' }],
          disposition: 'would_match',
          veto_triggered: false,
          person: { name: ['Jordan Taylor'], email: ['jordan@example.com'], dob: ['1990-05-10'], zip: [], phone: [] },
        },
      ],
    };

    vi.stubGlobal('fetch', vi.fn(async (_path: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        postedBody = String(init.body || '');
        return json(200, { status: 'confirmed', merged_into: fanB });
      }
      return json(200, multiReview);
    }));

    renderReview(pendingId);
    expect(await screen.findByRole('heading', { name: 'Existing candidates (2)' })).toBeInTheDocument();
    expect(screen.getByText(/old@example\.com/)).toBeInTheDocument();
    expect(screen.getAllByText(/jordan@example\.com/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Not scored').length).toBeGreaterThan(0);
    expect(screen.getByText('0.9')).toBeInTheDocument();
    expect(screen.getByText('Email, Name and birthday')).toBeInTheDocument();
    expect(screen.getByText(/Birthday conflict \(held for review\)/)).toBeInTheDocument();

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(2);
    fireEvent.click(radios[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm same person' }));
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    expect((await screen.findAllByText('These records were merged.')).length).toBeGreaterThan(0);
    expect(JSON.parse(postedBody)).toEqual({ candidate_fan_id: fanB });
  });
});
