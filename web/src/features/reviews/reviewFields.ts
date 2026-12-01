export type Person = {
  name?: string[];
  email?: string[];
  dob?: string[];
  zip?: string[];
  phone?: string[];
};

export const COMPARE_FIELDS = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'dob', label: 'Birthday' },
  { key: 'zip', label: 'ZIP' },
  { key: 'phone', label: 'Phone' },
] as const;

const SIGNAL_LABELS: Record<string, string> = {
  email_similarity: 'Email',
  name_plus_dob: 'Name and birthday',
  name_plus_zip: 'Name and ZIP',
  guardian_email: 'Guardian email',
  device_id: 'Device',
  name_alone: 'Name',
  dob_veto: 'Birthday conflict',
  first_name_conflict: 'First name conflict',
  exact_name_missing_birthday: 'Exact name, missing birthday',
  exact_name_missing_email: 'Exact name, missing email',
  nickname_birthday_conflict: 'Nickname, birthday conflict',
};

const DISPOSITION_LABELS: Record<string, string> = {
  vetoed_dob_conflict: 'Birthday conflict (held for review)',
  would_match: 'Would have matched (held because another candidate had a birthday conflict)',
  needs_review: 'Needs review',
  not_eligible: 'Not enough shared fields',
};

export const REVIEW_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Merged',
  rejected: 'Kept separate',
  unmerged: 'Merge undone',
};

export function reviewStatusLabel(status: string): string {
  return REVIEW_STATUS_LABELS[status] || status;
}

export function formatScore(score: string | number | null | undefined, notScored?: boolean): string {
  if (notScored || score === null || score === undefined || score === '') return 'Not scored';
  return String(score);
}

export function confidenceLabel(score: string | number | null | undefined, notScored?: boolean): string {
  if (notScored || score === null || score === undefined || score === '') return 'Not scored';
  const numeric = Number(score);
  if (Number.isNaN(numeric)) return 'Not scored';
  if (numeric >= 0.85) return 'High confidence';
  if (numeric >= 0.60) return 'Medium confidence';
  return 'Low confidence';
}

const SUMMARY_FIELD_NAMES: Record<string, string> = {
  name: 'name',
  email: 'email',
  dob: 'birthday',
  zip: 'ZIP',
  phone: 'phone',
};

function joinList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function lowerFirst(text: string): string {
  if (!text) return '';
  if (text.startsWith('ZIP')) return text;
  return text[0].toLowerCase() + text.slice(1);
}

export function reviewSummaryLine({
  score,
  signalsMatched,
  personA,
  personB,
  status,
  hasCandidates,
}: {
  score: string | number | null | undefined;
  signalsMatched?: unknown;
  personA?: Person;
  personB?: Person;
  status?: string;
  hasCandidates?: boolean;
}): string {
  const confidence = confidenceLabel(score);
  const tail = status === 'pending' ? ' A person should decide.' : '';

  if (hasCandidates) {
    return `Possible match (${confidence}): multiple existing records share this exact name.${tail}`;
  }

  const sameFields: string[] = [];
  const diffFields: string[] = [];
  if (status !== 'confirmed') {
    for (const field of COMPARE_FIELDS) {
      const left = fieldText(personA, field.key);
      const right = fieldText(personB, field.key);
      const state = fieldState(left, right);
      const label = SUMMARY_FIELD_NAMES[field.key] || field.label.toLowerCase();
      if (state === 'match') sameFields.push(label);
      else if (state === 'differ') diffFields.push(label);
    }
  }

  const signals = signalLabels(signalsMatched).map(lowerFirst);

  if (sameFields.length > 0 && diffFields.length > 0) {
    return `Possible match (${confidence}): same ${joinList(sameFields)}, but different ${joinList(diffFields)}.${tail}`;
  }
  if (sameFields.length > 0) {
    return `Possible match (${confidence}): same ${joinList(sameFields)}.${tail}`;
  }
  if (diffFields.length > 0 && signals.length > 0) {
    return `Possible match (${confidence}): flagged on ${joinList(signals)}, with different ${joinList(diffFields)}.${tail}`;
  }
  if (diffFields.length > 0) {
    return `Possible match (${confidence}): different ${joinList(diffFields)}.${tail}`;
  }
  if (signals.length > 0) {
    return `Possible match (${confidence}): matched on ${joinList(signals)}.${tail}`;
  }
  return `Possible match (${confidence}).${tail}`;
}

export function dispositionLabel(disposition: string, vetoTriggered?: boolean): string {
  if (vetoTriggered && !DISPOSITION_LABELS[disposition]) return 'Birthday conflict (held for review)';
  return DISPOSITION_LABELS[disposition] || disposition;
}

export function fieldText(person: Person | undefined, key: string): string {
  const value = person?.[key as keyof Person];
  if (!Array.isArray(value)) return '';
  const seen = new Set<string>();
  const distinct: string[] = [];
  for (const item of value) {
    if (!item) continue;
    const normalized = item.trim().toLowerCase();
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    distinct.push(item);
  }
  return distinct.join(', ');
}

export function fieldState(left: string, right: string): 'match' | 'differ' | 'one-sided' {
  if (!left || !right) return 'one-sided';
  return left === right ? 'match' : 'differ';
}

export function personLabel(person: Person | undefined): string {
  return fieldText(person, 'name') || fieldText(person, 'email') || 'Unnamed person';
}

export function reviewMatches(people: string, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return people.toLowerCase().includes(needle);
}

export function signalLabels(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const key = typeof item === 'string'
      ? item
      : item && typeof item === 'object' && 'signal' in item && typeof item.signal === 'string'
        ? item.signal
        : '';
    if (!key) return [];
    return [SIGNAL_LABELS[key] || key];
  });
}
