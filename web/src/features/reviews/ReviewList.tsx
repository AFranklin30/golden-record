import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api';
import { Badge, Banner, Button, PageHeader } from '../../components/ui';
import { formatScore, personLabel, reviewMatches, reviewStatusLabel, type Person } from './reviewFields';

const REVIEW_VIEWS = [
  { id: 'pending', label: 'Pending', empty: 'No reviews are waiting.' },
  { id: 'completed', label: 'Completed', empty: 'No completed reviews.' },
  { id: 'confirmed', label: 'Merged', empty: 'No merged reviews.' },
  { id: 'rejected', label: 'Kept separate', empty: 'No reviews kept separate.' },
  { id: 'unmerged', label: 'Merge undone', empty: 'No undone merges.' },
] as const;

type ReviewViewId = (typeof REVIEW_VIEWS)[number]['id'];
type ReviewStatus = 'pending' | 'confirmed' | 'rejected' | 'unmerged';

type Review = {
  conflict_id: string;
  status: ReviewStatus;
  confidence_score: string | number | null;
  created_at?: string;
  reviewed_at?: string | null;
  person_a: Person;
  person_b: Person;
};

const STATUS_BADGE = {
  pending: 'warn',
  confirmed: 'ok',
  rejected: 'neutral',
  unmerged: 'warn',
} as const;

function parseViewId(raw: string | null): ReviewViewId {
  if (raw && REVIEW_VIEWS.some((item) => item.id === raw)) {
    return raw as ReviewViewId;
  }
  return 'pending';
}

function peopleText(review: Review): string {
  return [personLabel(review.person_a), review.person_a.email?.join(' '), personLabel(review.person_b), review.person_b.email?.join(' ')].filter(Boolean).join(' ');
}

function reviewSortTime(review: Review): number {
  const ts = review.reviewed_at || review.created_at;
  if (!ts) return 0;
  const parsed = Date.parse(ts);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function ReviewList() {
  const [query, setQuery] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const status = parseViewId(searchParams.get('status'));
  const view = REVIEW_VIEWS.find((item) => item.id === status) || REVIEW_VIEWS[0];
  const list = useQuery({
    queryKey: ['reviews', status],
    queryFn: async () => {
      if (status === 'completed') {
        const [confirmed, rejected, unmerged] = await Promise.all([
          api<{ reviews: Review[] }>('/v1/dashboard/reviews?status=confirmed'),
          api<{ reviews: Review[] }>('/v1/dashboard/reviews?status=rejected'),
          api<{ reviews: Review[] }>('/v1/dashboard/reviews?status=unmerged'),
        ]);
        const merged = [
          ...(confirmed.reviews || []),
          ...(rejected.reviews || []),
          ...(unmerged.reviews || []),
        ].sort((a, b) => reviewSortTime(b) - reviewSortTime(a));
        return { reviews: merged };
      }
      return api<{ reviews: Review[] }>(`/v1/dashboard/reviews?status=${status}`);
    },
  });
  const reviews = useMemo(
    () => (list.data?.reviews || []).filter((review) => reviewMatches(peopleText(review), query)),
    [list.data, query],
  );

  function selectStatus(next: ReviewViewId) {
    if (next === 'pending') {
      setSearchParams({});
    } else {
      setSearchParams({ status: next });
    }
  }

  if (list.isLoading) return <p>Loading reviews.</p>;
  if (list.isError || !list.data) return <Banner kind="error">Reviews could not be loaded. <button type="button" onClick={() => list.refetch()}>Try again</button></Banner>;

  return (
    <div className="stack">
      <PageHeader
        title="Review queue"
        lede="These pairs may be the same person. The score comes from the server. Nothing merges until you confirm."
      />
      <div className="row" role="group" aria-label="Review status">
        {REVIEW_VIEWS.map((item) => (
          <Button
            key={item.id}
            type="button"
            secondary={item.id !== status}
            aria-pressed={item.id === status}
            onClick={() => selectStatus(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <p className="lede">{list.data.reviews.length} {view.label.toLowerCase()} in this list. The server returns the latest 100.</p>
      <label>
        Find in this list
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or email" />
      </label>
      {list.data.reviews.length === 0 ? <Banner kind="empty">{view.empty}</Banner> : null}
      {list.data.reviews.length > 0 && reviews.length === 0 ? <Banner kind="empty">No loaded reviews match that name or email.</Banner> : null}
      {reviews.length > 0 ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>People</th><th>Status</th><th>Server score</th><th>Opened</th><th>Action</th></tr>
            </thead>
            <tbody>
              {reviews.map((review) => (
                <tr key={review.conflict_id}>
                  <td>
                    <div className="person-name">{personLabel(review.person_a)}</div>
                    <div className="person-meta">{review.person_a.email?.[0] || 'No email'}</div>
                    <div className="person-name">{personLabel(review.person_b)}</div>
                    <div className="person-meta">{review.person_b.email?.[0] || 'No email'}</div>
                  </td>
                  <td><Badge kind={STATUS_BADGE[review.status]}>{reviewStatusLabel(review.status)}</Badge></td>
                  <td>{formatScore(review.confidence_score)}</td>
                  <td>{review.created_at ? new Date(review.created_at).toLocaleString() : ''}</td>
                  <td><Link to={`/reviews/${review.conflict_id}`}>Open</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
