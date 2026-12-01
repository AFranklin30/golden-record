import { describe, expect, test } from 'vitest';
import {
  confidenceLabel,
  fieldState,
  fieldText,
  reviewMatches,
  reviewStatusLabel,
  reviewSummaryLine,
  signalLabels,
} from './reviewFields';

describe('review fields', () => {
  test('a field on both sides is marked only when the text differs', () => {
    expect(fieldState('Ada Lovelace', 'Ada Lovelace')).toBe('match');
    expect(fieldState('Ada Lovelace', 'A. Lovelace')).toBe('differ');
    expect(fieldState('', 'Ada Lovelace')).toBe('one-sided');
  });

  test('fieldText shows each distinct value once', () => {
    expect(fieldText({ name: ['lily walsh', 'lily walsh'] }, 'name')).toBe('lily walsh');
    expect(fieldText({ name: ['Lily Walsh', 'lily walsh', 'L. Walsh'] }, 'name')).toBe('Lily Walsh, L. Walsh');
  });

  test('the queue filter uses the loaded names and emails', () => {
    expect(reviewMatches('Ada Lovelace ada@example.com', 'ada@')).toBe(true);
    expect(reviewMatches('Ada Lovelace ada@example.com', 'bob')).toBe(false);
    expect(reviewMatches('Ada Lovelace', '  ')).toBe(true);
  });

  test('signal names are the labels the server stored', () => {
    expect(signalLabels([{ signal: 'name_plus_dob', adjusted_score: 0.7 }])).toEqual(['Name and birthday']);
    expect(signalLabels('email_similarity')).toEqual([]);
  });

  test('confidenceLabel translates stored score to plain words without recalculating', () => {
    expect(confidenceLabel(0.3)).toBe('Low confidence');
    expect(confidenceLabel('0.300')).toBe('Low confidence');
    expect(confidenceLabel(0.65)).toBe('Medium confidence');
    expect(confidenceLabel(0.9)).toBe('High confidence');
    expect(confidenceLabel(null)).toBe('Not scored');
    expect(confidenceLabel(0.9, true)).toBe('Not scored');
  });

  test('reviewStatusLabel uses plain words for stored statuses', () => {
    expect(reviewStatusLabel('pending')).toBe('Pending');
    expect(reviewStatusLabel('confirmed')).toBe('Merged');
    expect(reviewStatusLabel('rejected')).toBe('Kept separate');
    expect(reviewStatusLabel('unmerged')).toBe('Merge undone');
  });

  test('reviewSummaryLine builds one plain-language line from fields and stored confidence', () => {
    const line = reviewSummaryLine({
      score: '0.300',
      signalsMatched: [{ signal: 'name_plus_dob' }],
      personA: { name: ['Lily Walsh'], email: ['lily.1@example.com'], dob: ['1974-11-14'], zip: ['60601'] },
      personB: { name: ['Lily Walsh'], email: ['lily.2@example.com'], dob: ['1974-11-14'], zip: ['55401'] },
      status: 'pending',
    });
    expect(line).toBe(
      'Possible match (Low confidence): same name and birthday, but different email and ZIP. A person should decide.',
    );
  });
});
