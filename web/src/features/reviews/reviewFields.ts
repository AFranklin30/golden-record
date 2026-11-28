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

export function formatScore(score: string | number | null | undefined, notScored?: boolean): string {
  if (notScored || score === null || score === undefined || score === '') return 'Not scored';
  return String(score);
}

export function dispositionLabel(disposition: string, vetoTriggered?: boolean): string {
  if (vetoTriggered && !DISPOSITION_LABELS[disposition]) return 'Birthday conflict (held for review)';
  return DISPOSITION_LABELS[disposition] || disposition;
}

export function fieldText(person: Person | undefined, key: string): string {
  const value = person?.[key as keyof Person];
  if (!Array.isArray(value)) return '';
  return value.filter(Boolean).join(', ');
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
