import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api';
import { Badge, Banner, Button, ConfirmDialog, PageHeader } from '../../components/ui';
import {
  COMPARE_FIELDS,
  dispositionLabel,
  fieldState,
  fieldText,
  formatScore,
  personLabel,
  reviewSummaryLine,
  signalLabels,
  type Person,
} from './reviewFields';

type ReviewCandidate = {
  fan_id: string;
  score: string | number | null;
  not_scored?: boolean;
  signals?: unknown;
  disposition: string;
  veto_triggered?: boolean;
  person: Person;
};

type Review = {
  conflict_id: string;
  fan_id_a?: string;
  fan_id_b?: string;
  status: string;
  confidence_score: string | number | null;
  signals_matched?: unknown;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
  person_a: Person;
  person_b: Person;
  candidates?: ReviewCandidate[];
};

const CLOSED_COPY: Record<string, string> = {
  confirmed: 'These records were merged.',
  rejected: 'These records were kept separate.',
  unmerged: 'A previous merge was reversed. These records are separate again.',
};

export function ReviewDetail() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [dialog, setDialog] = useState<'confirm' | 'unmerge' | null>(null);
  const [selectedCandidateId, setSelectedCandidateId] = useState('');
  const busy = useRef(false);
  const review = useQuery({
    queryKey: ['review', id],
    queryFn: () => api<Review>(`/v1/dashboard/reviews/${id}`),
  });

  const candidates = Array.isArray(review.data?.candidates) && review.data.candidates.length > 0
    ? review.data.candidates
    : null;

  useEffect(() => {
    if (!candidates) {
      setSelectedCandidateId('');
      return;
    }
    setSelectedCandidateId((current) => {
      if (current && candidates.some((c) => c.fan_id === current)) return current;
      const preferred = candidates.find((c) => c.disposition === 'would_match')
        || candidates.find((c) => !c.veto_triggered)
        || candidates[0];
      return preferred ? preferred.fan_id : '';
    });
  }, [candidates]);

  async function decide(action: 'confirm' | 'reject' | 'unmerge') {
    if (busy.current) return;
    busy.current = true;
    setError('');
    setMessage('');
    setPending(true);
    try {
      const payload = action === 'confirm' && candidates && selectedCandidateId
        ? JSON.stringify({ candidate_fan_id: selectedCandidateId })
        : '{}';
      await api(`/v1/dashboard/conflicts/${id}/${action}`, { method: 'POST', body: payload });
      const done = {
        confirm: 'These records were merged.',
        reject: 'These records were kept separate.',
        unmerge: 'A previous merge was reversed. These records are separate again.',
      };
      setMessage(done[action]);
      setDialog(null);
      await queryClient.invalidateQueries({ queryKey: ['review', id] });
      await queryClient.invalidateQueries({ queryKey: ['reviews'] });
      await queryClient.invalidateQueries({ queryKey: ['summary'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That action could not be completed.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  if (review.isLoading) return <p>Loading this review.</p>;
  if (review.isError || !review.data) return <Banner kind="error">This review could not be loaded.</Banner>;

  const data = review.data;
  const isMerged = data.status === 'confirmed';
  const lede = reviewSummaryLine({
    score: data.confidence_score,
    signalsMatched: data.signals_matched,
    personA: data.person_a,
    personB: data.person_b,
    status: data.status,
    hasCandidates: Boolean(candidates),
  });
  const selectedCandidate = candidates
    ? candidates.find((c) => c.fan_id === selectedCandidateId) || null
    : null;
  const statusBanner = CLOSED_COPY[data.status] || message;

  return (
    <div className="stack">
      <PageHeader title="Review" lede={lede} />
      <p><Link to="/reviews">Back to the queue</Link></p>

      {candidates ? (
        <div className="stack">
          <section className="panel stack">
            <h2>New record</h2>
            {isMerged ? (
              <p>Merged into the existing record.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Field</th><th>Value</th></tr>
                  </thead>
                  <tbody>
                    {COMPARE_FIELDS.map((field) => (
                      <tr key={field.key}>
                        <td>{field.label}</td>
                        <td>{fieldText(data.person_b, field.key) || 'Not stored'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="stack">
            <h2>Existing candidates ({candidates.length})</h2>
            <p className="lede">
              Multiple existing records share this exact name and at least one has a different birthday, so nothing merged automatically. Pick one candidate to merge with, or keep the new record separate.
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {data.status === 'pending' ? <th>Pick</th> : null}
                    <th>Candidate</th>
                    <th>Score</th>
                    <th>Matched signals</th>
                    <th>Why held</th>
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((candidate) => {
                    const candSignals = signalLabels(candidate.signals);
                    const label = personLabel(candidate.person);
                    return (
                      <tr key={candidate.fan_id} className={candidate.veto_triggered ? 'differ' : undefined}>
                        {data.status === 'pending' ? (
                          <td>
                            <input
                              type="radio"
                              name="candidate_fan_id"
                              value={candidate.fan_id}
                              aria-label={`Select ${label}`}
                              checked={selectedCandidateId === candidate.fan_id}
                              onChange={() => setSelectedCandidateId(candidate.fan_id)}
                            />
                          </td>
                        ) : null}
                        <td>
                          <div className="person-name">{label}</div>
                          <div className="person-meta">
                            {fieldText(candidate.person, 'email') || 'No email'} · DOB {fieldText(candidate.person, 'dob') || 'Not stored'}
                          </div>
                        </td>
                        <td>{formatScore(candidate.score, candidate.not_scored)}</td>
                        <td>{candSignals.length > 0 ? candSignals.join(', ') : 'None'}</td>
                        <td>
                          {candidate.veto_triggered ? <Badge kind="warn">Birthday conflict</Badge> : null}{' '}
                          {dispositionLabel(candidate.disposition, candidate.veto_triggered)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                {isMerged ? (
                  <tr><th>Field</th><th>Existing record</th></tr>
                ) : (
                  <tr><th>Field</th><th>Existing record</th><th>New record</th><th></th></tr>
                )}
              </thead>
              <tbody>
                {COMPARE_FIELDS.map((field) => {
                  const left = fieldText(data.person_a, field.key);
                  const right = fieldText(data.person_b, field.key);
                  const state = fieldState(left, right);
                  if (isMerged) {
                    return (
                      <tr key={field.key}>
                        <td>{field.label}</td>
                        <td>{left || 'Not stored'}</td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={field.key} className={state === 'differ' ? 'differ' : undefined}>
                      <td>{field.label}</td>
                      <td>{left || 'Not stored'}</td>
                      <td>{right || 'Not stored'}</td>
                      <td>
                        {state === 'differ' ? <Badge kind="warn">Different</Badge> : null}
                        {state === 'match' ? <Badge kind="ok">Same</Badge> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {isMerged ? <p className="lede">Merged into the existing record.</p> : null}
        </>
      )}

      {data.reviewed_at ? (
        <p>
          Decision recorded {new Date(data.reviewed_at).toLocaleString()}
          {data.reviewed_by ? ` by ${data.reviewed_by}` : ''}.
        </p>
      ) : null}
      {data.status === 'pending' ? (
        <div className="row">
          <Button
            type="button"
            disabled={pending || Boolean(candidates && !selectedCandidateId)}
            onClick={() => setDialog('confirm')}
          >
            Confirm same person
          </Button>
          <Button type="button" secondary disabled={pending} onClick={() => decide('reject')}>Keep separate</Button>
        </div>
      ) : null}
      {statusBanner ? <Banner kind="ok">{statusBanner}</Banner> : null}
      {data.status === 'confirmed' ? (
        <div className="row">
          <Button type="button" secondary disabled={pending} onClick={() => setDialog('unmerge')}>Undo merge</Button>
        </div>
      ) : null}
      {error ? <Banner kind="error">{error}</Banner> : null}
      {dialog === 'confirm' ? (
        <ConfirmDialog
          title="Merge these records?"
          body={selectedCandidate
            ? `The new record will merge into ${personLabel(selectedCandidate.person)} and be retired. This does not run a new match.`
            : 'The existing record keeps the identifiers. The new record is retired. This does not run a new match.'}
          confirmLabel="Merge"
          pending={pending}
          onConfirm={() => decide('confirm')}
          onCancel={() => { if (!pending) setDialog(null); }}
        />
      ) : null}
      {dialog === 'unmerge' ? (
        <ConfirmDialog
          title="Undo this merge?"
          body="The previously merged records will be separated again. Identifiers that moved go back to the retired record, and that record becomes active again."
          confirmLabel="Undo merge"
          pending={pending}
          onConfirm={() => decide('unmerge')}
          onCancel={() => { if (!pending) setDialog(null); }}
        />
      ) : null}
    </div>
  );
}
