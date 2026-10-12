# Invariants

These properties must remain true regardless of UI behavior.

## INV-FAMILY-01 — Exactly one creator

**Statement:** Every active Family has exactly one active Creator membership.

**Scope:** Family, FamilyMembership

**Enforced by:**

- transactional family creation/ownership transfer
- database uniqueness where feasible
- service-layer validation

**Verification:** integration tests for create, transfer, member removal.

## INV-AUTHZ-01 — Family isolation

**Statement:** An account must never read or mutate private data belonging to a family without an active membership, except narrowly scoped invitation flows.

**Enforced by:**

- server authorization policy
- family-scoped repository queries
- API integration tests

**Verification:** negative cross-family tests.

## INV-AUTHZ-02 — Friendship is not access

**Statement:** Friendship alone must never authorize access to another account's family-private data.

**Verification:** friend-without-membership API tests.

## INV-PERSON-01 — Person belongs to one family

**Statement:** Each Person belongs to exactly one Family.

**Verification:** foreign-key and service tests.

## INV-PERSON-02 — Valid life dates

**Statement:** If both dates are present, `date_of_death >= date_of_birth`.

**Enforced by:** database CHECK where feasible + validation.

## INV-PERSON-03 — Contact details belong to the living

For every person with a non-null `date_of_death`, the family directory and help
request suggestions must return `email: null`, `phone: null` and
`openToHelp: false`, and must never offer them as a helper.

Enforced in `src/modules/network/service.ts`; covered by `tests/network.test.ts`.

## INV-HELP-01 — Help requests are family-scoped

A help request and its replies are readable and writable only by accounts with
an active membership in the request's family. A request id from another family
must behave as if it does not exist.

Enforced by `assertCanViewFamily` plus a family-scoped lookup on every help
route; covered by negative tests for outsiders, removed members and
cross-family ids.

## INV-HELP-02 — Only the asker changes an ask

`status`, `title` and tags of a help request may be changed only by the account
that created it. Creator moderation extends to deletion only.

## INV-TREE-01 — No self edges

**Statement:** `parent_person_id != child_person_id`.

**Enforced by:** database CHECK + service validation.

## INV-TREE-02 — No duplicate edges

**Statement:** A given `(family_id, parent_person_id, child_person_id)` edge is unique.

**Enforced by:** UNIQUE constraint.

## INV-TREE-03 — Acyclic ancestry

**Statement:** The parent/child graph inside one family must remain acyclic.

**Enforced by:** transactional cycle detection before edge insertion/update.

**Verification:**

- direct cycle
- multi-hop cycle
- concurrent insertion tests

## INV-TREE-04 — Same-family edges

**Statement:** Parent and child in an ancestry edge belong to the edge's Family.

**Enforced by:** service transaction and database design.

## INV-MEMBER-01 — One membership per family/account

**Statement:** An account has at most one active membership row per family.

**Enforced by:** UNIQUE `(family_id, account_id)`.

## INV-MEMBER-02 — Optional person link is one-to-one per family

**Statement:** At most one active family membership may be linked to a given Person.

**Reason:** A family-tree person should not be claimed by two application accounts.

## INV-FRIEND-01 — No self-friendship

**Statement:** An Account cannot have a friendship or friend request with itself.

## INV-FRIEND-02 — Unique symmetric friendship

**Statement:** There is at most one accepted friendship for an unordered pair of accounts.

**Enforced by:** canonical account pair ordering + UNIQUE constraint.

## INV-POST-01 — Post author was authorized at creation

**Statement:** A post can be created only by an active member of its family.

## INV-MEDIA-01 — Media ownership is explicit

**Statement:** Every application media object must have a database metadata record tying it to an owner and purpose before it becomes referenced by visible content.

## INV-MEDIA-02 — Family media is never served outside the family

**Statement:** Media with a `familyId` is returned only to its owner or an active member of that family.

**Enforced by:** `getContent` in `src/modules/media/service.ts`; tests in `tests/production.test.ts` (non-member and friend both get `404`).

## INV-AUDIT-01 — Sensitive structural changes are traceable

**Statement:** Role, ownership, destructive person/tree, and family-deletion operations must produce an audit event on success.

## Current compliance

Project is greenfield and unimplemented. Therefore all implementation-dependent invariants are currently **NOT YET ENFORCED**, not "violated by an existing system".

## Direct Google authentication (October 11, 2026)

Production sign-in uses Google's authorization-code OAuth flow with PKCE,
state and nonce, and verified ID tokens. Banyan stores hashed opaque sessions
in D1 and revokes them on logout. Accounts use stable `google:`-prefixed
subjects, distinct from family-tree people. Email never grants or links family
access. Sessions expire after seven days. New migrations add `oauth_attempts`
and `auth_sessions`. Google OAuth is deployed.

## Username/password accounts (October 11, 2026)

Google OAuth and username/password sign-in coexist. New accounts can register
with a display name, a unique case-insensitive username (3–32 ASCII characters,
starting with a letter, then letters/digits/underscores), and a password of
12–128 characters. Passwords are not trimmed. Family-tree profiles stay separate
from accounts, and registering never grants family access.

An authenticated Google account can add credentials to its existing account
within ten minutes of signing in with Google. This does not create a second
account or change family memberships. No account is linked by email or by a
username entered at sign-in. Existing credentials can be changed only after
verifying the current password; changes require a new password. Credential
mutations are audited without usernames or passwords in the audit summary.

Passwords use independently salted scrypt (N=16384, r=8, p=5, 32-byte output).
Password routes use same-origin JSON requests and persistent D1 attempt limits:
30 per IP and 15 per normalized username in 15 minutes. Failed logins use a
generic error and perform a real KDF for unknown usernames too. Credential
changes invalidate all earlier app sessions, including Google sessions, through
an incrementing version, and issue a replacement cookie for the current browser.
Raced logins with older credential versions cannot authenticate. Password hashes
are never returned by the API. Password recovery is not implemented in this slice.
