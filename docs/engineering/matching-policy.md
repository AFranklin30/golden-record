# Matching policy

Baseline as of 2026-11-22. Decision 5B, on 2026-11-20, added the one-edit surname search. Decision 3, Decision 6, the first-name conflict, nickname retrieval, and exact-name retrieval when a birthday is missing are what the resolver does. This document describes the resolver in `src/modules/resolverEngine.js` and `src/modules/probabilisticMatcher.js`. It is the reference for later matching changes.

Nothing here is a proposal. The system does not merge two people on its own. A review waits for a person. The merge happens only when someone confirms it.

A missing birthday is not a conflict. A birthday conflict exists only when both records have a birthday and those birthdays differ.

## How a resolution runs

A call has one singular identifier, plus any extra fields sent with it.

The first step is an exact lookup for a live person who already holds that same identifier. A hit is a hard match: the existing person is returned, and their identifier is marked as seen again. Email and name are the exceptions below. Every other identifier type returns on that hit before the birthday is read.

If the lookup misses, the resolver searches people who share an exact email, an exact guardian email, the same last name and the same birthday, the same first name, the same birthday, and a surname within one edit, the same exact full name, or a listed nickname and the same surname. Those people are scored. The exact full name is retrieved even when a birthday is missing or the birthdays differ. The nickname is retrieved even when the birthdays differ. Neither retrieval is a hard match. A birthday conflict on a scored person rejects that person before any other agreement is counted. An email disagreement, a name disagreement, or a ZIP disagreement lowers the score. It does not reject the person by itself. Finding a person with one of these searches does not make them the same person.

```mermaid
flowchart TD
  lookup[Exact singular lookup]
  emailName{Email or name and both birthdays differ}
  review[Pending review]
  hard[PATH A hard match]
  block[Email, guardian email, same last name and birthday, or one-edit surname]
  score[Score remaining candidates]
  lookup --> emailName
  emailName -->|yes| review
  emailName -->|no and a row exists| hard
  emailName -->|no row| block --> score
```

The diagram is the lookup before the later holds. An exact name with either birthday missing goes to review. An exact name with both birthdays equal and no incoming email goes to review. An exact name with both birthdays equal and an incoming email present stays a hard match. Present means the incoming email is non-missing. It does not have to equal the stored email. An exact email with two populated first names that are not the same and not a listed nickname also goes to review, including when a birthday is missing.

## One-edit surname

Decision 5B. This is a search rule. It does not decide that two records are the same person.

The search runs only after the exact identifier lookup misses. It returns a live person when all three are true:

- The first word of the normalized name is the same.
- The birthday is present on both records and is the same.
- The raw Levenshtein distance between the normalized surnames is 0 or 1.

The surname is the last word. The distance is the Levenshtein function the scorer already uses. A distance of 0 is the exact surname. That person is also returned by the last-name-and-birthday search, and the two results are one candidate.

A person found this way is scored with the existing rules. The result can be a review or a new person. It is not a hard match from this search. An exact email, or an exact full name, is still decided before this search runs.

The bound of 1 comes from the four CO-2 surname typos: Bramley/Bramly, Ostler/Ostlar, Quinlan/Quinlen, and Sutcliffe/Sutclife. Each is one edit. A replaced surname is several edits and is not returned by this key. An exact email can still find a person whose surname was replaced.

The same first name and birthday can belong to many people. The distance is applied before the cap of 50. Only people who already pass the three conditions count toward that cap. If more than 50 do, that whole group is dropped and none of them are scored. People who share the first name and birthday but fail the surname distance are not part of that count, and they do not cause the group to be dropped.

Tests live in `tests/modules/decision5b.surnameRetrieval.test.js`.

What this search does not do:

- It does not match a different first name. The last-name-and-birthday search still can, when the surname and birthday are exact.
- It does not match a different birthday, or a missing birthday.
- It does not match a one-word name. There is no separate surname.
- It does not match a transposition. Smith and Smtih are two edits.
- It does not match a replaced surname.
- It does not change scores, thresholds, nickname groups, or the hard-match rules.
- A short full name can be found and still stored as a new person. Bo Xu and Bo Yu are one surname edit, and the existing full-name comparison does not call that spelling close enough to open a review.

## What each identifier does

**Email.** Evidence of a person, and one email belongs to one person in an organization (household rows are the exception). A review opens when every stored birthday differs from the inbound birthday. A review also opens when both first names are populated, they are not the same, and the pair is not on the approved nickname list. The original person keeps the email. The incoming record does not receive a second copy. One stored birthday that matches keeps the hard match, even if another stored birthday on that person differs, unless that first-name conflict is present. A missing birthday on either side keeps the hard match when the first names agree, when one first name is missing, or when the names are a listed nickname pair. A different email lowers a score only after some other key already found the person.

Example: `ada@example.com`, born 1990-04-02, then the same email born 1991-04-02. Review. Ada keeps the email.

**Name.** Evidence, and many people may share it. A review opens when every stored birthday differs from the inbound birthday. Both people keep the name. One stored birthday that matches keeps the hard match when an incoming email is present, even if another stored birthday on that person differs. Present means the incoming email is non-missing. It does not have to equal the stored email. A missing birthday on either side opens a review. An exact name with both birthdays equal also opens a review when the incoming row has no email. The lookup uses the exact normalized name. A nickname or a close spelling is scored only when a search key already found that person. The one-edit surname search above is one of those keys. The nickname-and-surname search below is another. Neither changes how the name is scored.

Example: Jane Doe, born 1990-04-02, then Jane Doe, born 1991-05-06, and neither row has an email. Review. Both records keep the name Jane Doe. The search by last name plus birthday does not find her, because the birthdays differ. The review still names her, because the exact-name lookup did.

When several live people share that exact normalized full name and at least one has a populated birthday that conflicts with the incoming birthday (D-023 / Decision 2), the resolver escalates the record to Path D review before any hard match (including an exact email match). All qualifying exact-name candidates are preserved with their score, signals, disposition (`would_match`, `vetoed_dob_conflict`, `needs_review`, or `not_eligible`), and veto-trigger flag inside the `conflict_queue` record (D-026 Option A). Never-scored holds store `confidence_score = NULL` and `not_scored: true` rather than `0` (D-027, `migration_023.sql`). When the D-023 condition does not apply, exact identifier lookups use a deterministic order (`first_seen_at ASC, fan_id ASC, id ASC`).

**Phone.** A CSV import stores a phone after the match is chosen. The matcher does not read it, so a phone on a file cannot find a person and cannot be compared with a birthday. A direct resolve call can send the phone as the singular identifier. That call hard-matches the existing person and does not read the birthday. A second person cannot store the same phone. The first person is already saved, so the second write fails. That failure is not a review.

**Guardian email.** A household key. Children are expected to share it and to have different birthdays. An import does not use it as the singular identifier. When it arrives beside a card id, the children are retrieved, a different birthday rejects that child, and the result is a separate person with no review. A direct resolve call that sends the guardian email as the singular identifier hard-matches one child and does not read birthdays. If more than one child shares it, which child is returned is not ordered. A guardian email shared by more than 50 live people is dropped, and nobody in that group is scored.

**Guardian phone.** Stored for a household. It is not a search key and it is not a score. As the singular identifier on a direct resolve call, it is a hard match.

**Card and account ids.** An NFC id, an NBA id, or a Ticketmaster id is treated as that account. An exact id is a hard match, including when the same call carries a different birthday. After a merge, a tap of the old card resolves to the surviving person.

**Birthday and ZIP.** Many people may share either value. As the singular identifier on a direct resolve call, an arbitrary live person with that value is a hard match. The lookup has no set order. The other fields on the call are not read. The same unordered choice applies when several people share an exact name. An import does not send birthday or ZIP as the singular identifier. ZIP can lower or raise a score only after some other key already found the person. A ZIP disagreement subtracts a small penalty.

**Device id.** Evidence that a device was present. It is not stored as an identifier, and it cannot start a match. It can add to a score only after some other key already found the person.

## Several people on one call

After the exact lookup misses, the search can return more than one person. The highest score is the one considered. An equal score keeps the person returned first. A birthday conflict scores zero and loses to any higher score. A name and the same birthday can still open a review when the score is low, unless another person already scores high enough for review.

An email birthday review, or a name birthday review, replaces that winner. The person from the exact lookup is the one reviewed, even when someone else on the same call scored higher.

Inside one scored pair, a birthday conflict is decided before email, name, ZIP, guardian email, or device evidence. Those agreements cannot override it. A disagreement is counted only when both records have that field. Phone, guardian phone, and device id are not disagreement fields.

## Exact name — Decision 3 and Decision 6

Implemented. Decision 3 is the more specific exception. Decision 6 governs an exact name when either birthday is missing. The name section above is what the resolver does.

An exact-name candidate stays eligible in every shape. A missing birthday is not a birthday conflict. A conflict exists only when both birthdays are present and they differ.

When an exact-name candidate is found:

1. Both birthdays present and equal, and an incoming email is present: the existing exact-name hard match stays. Present means the incoming email is non-missing. The value does not have to equal the email on the stored person.
2. Both birthdays present and equal, and the incoming email is missing: open a human review. This is Decision 3.
3. Both birthdays present and different: open a human review under the existing birthday-conflict policy. This includes a person retrieved by the exact full name after a different email misses. The disagreement is not stored as a new person with no review.
4. Either birthday missing: open a human review, whichever record is missing the birthday. This is Decision 6. Do not link the records automatically.

The resolver keeps the exact-name lookup. For shapes 2 and 4, it creates a pending review instead of returning that person as a hard match. It does not drop the candidate. It does not change the score thresholds to produce the review. It does not change an exact-email hard match except for the first-name conflict below. A missing birthday still keeps that email hard match, including MB-1, where the email and the name both match and the probe birthday is missing.

When the exact lookup misses, the exact full name is still a retrieval key. A missing birthday on that retrieved person is shape 4 and opens a review. MB-2 is that shape: a new email, the same name, and no inbound birthday. A birthday conflict on that retrieved person is shape 3.

MB-3 and MB-4 are shape 4. They are one observationally indistinguishable class. In both, the stored person has an email and no birthday, and the incoming row has the same name, no email, and a birthday. The synthetic labels say MB-3 is a different person and MB-4 is the same person. Those labels stay. The fields cannot tell the two groups apart, and this policy does not claim the matcher can. Both groups get a human review under Decision 6. The measured import hard-matched both. That measurement is the historical result. It is not this policy.

CA-4 and A-NO-EMAIL are shape 2. Both birthdays match and the incoming email is missing. Both get a human review under Decision 3. The 15 Set A A-NO-EMAIL probes, rows 126–140, keep that same treatment. They are not a separate rule. The measured import hard-matched both groups. CA-4 is labeled a different person. A-NO-EMAIL is labeled the same person. Those labels stay. The columns of one row do not say which label it is.

## Nickname retrieval

Implemented. A recognized nickname pair with the same surname may retrieve a candidate even when the birthdays differ. The recognized pairs are the existing nickname groups in `GIVEN_NAME_GROUPS`. This is retrieval permission only. It does not hard-match and it does not merge. The birthday disagreement stays a conflict. It is not treated as agreement. When that retrieved pair would otherwise be stored as a new person, the resolver opens a review. Decision 5A is unchanged: that rule still requires an exact first name and an exact surname. A nickname is not an exact first name.

CO-1 is the four rows this key retrieves. The birthday swap on those rows stays a conflict.

## First-name conflict

Implemented. This defines the conflicting first name in Decision 1.

Two populated first names are equivalent only when they match exactly, or when the pair is on an explicit list of approved variants. That list includes the approved nicknames. Fuzzy similarity alone does not establish equivalence. The resolver today still treats a full-name similarity of 0.85 as a name match. That scoring behavior is not this rule.

When both first names are populated, they are not an exact match, and the pair is absent from the approved list, the difference is an identity conflict. Send the candidate for human review. Do not automatically link or merge the records.

SFE-2 and SFE-3 are that conflict. The first names are populated, they differ, and they are not a listed nickname pair. Both the missing-birthday email hit and the agreeing-birthday email hit go to review. The email stays on the stored person.

No separate spelling-variant inventory was approved beyond those nickname groups. This policy does not add names to the list. A first name missing on one side is not a conflict. The existing email hard match stays. That is the conservative reading of an undecided case: absence is not disagreement, and a review was not approved for it.

## Still a hard match

These lookups still return the existing person before a contradictory birthday is read:

- Phone, guardian email, guardian phone, NFC id, NBA id, Ticketmaster id, birthday, or ZIP, when that value is the singular identifier.
- The same email when either birthday is missing, and the first names do not conflict. MB-1 stays in this group.
- The same email when one stored birthday matches the inbound birthday, even if another stored birthday differs, and the first names do not conflict.
- The same exact name and the same birthday when an incoming email is present. Present means non-missing. The incoming email does not have to equal the stored email.

A shared guardian email with different birthdays stays two people, and does not open a review, when the guardian email is not the singular identifier.

One email, and one phone, still belong to one person in an organization, outside household rows.
