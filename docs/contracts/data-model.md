# Data Model Contract

PostgreSQL is the canonical transactional data store.

All primary identifiers are opaque UUIDs unless an external authentication subject is explicitly referenced.

## Account

```text
accounts
- id UUID PK
- auth_subject TEXT UNIQUE NOT NULL
- display_name TEXT NOT NULL
- avatar_media_id UUID NULL
- created_at TIMESTAMPTZ NOT NULL
- updated_at TIMESTAMPTZ NOT NULL
```

`auth_subject` comes from the configured identity provider.

## Family

```text
families
- id UUID PK
- name TEXT NOT NULL
- description TEXT NULL
- created_at TIMESTAMPTZ NOT NULL
- updated_at TIMESTAMPTZ NOT NULL
- deleted_at TIMESTAMPTZ NULL
```

Ownership is represented through Creator membership, not duplicated as a conflicting owner field.

## FamilyMembership

```text
family_memberships
- id UUID PK
- family_id UUID FK families NOT NULL
- account_id UUID FK accounts NOT NULL
- person_id UUID FK people NULL
- role ENUM('CREATOR','EDITOR','VIEWER') NOT NULL
- joined_at TIMESTAMPTZ NOT NULL
- removed_at TIMESTAMPTZ NULL

UNIQUE active (family_id, account_id)
UNIQUE active (family_id, person_id) where person_id is not null
```

Exactly-one-Creator behavior requires transactional application logic plus the strongest feasible database constraint.

## FamilyInvitation

```text
family_invitations
- id UUID PK
- family_id UUID FK families NOT NULL
- created_by_account_id UUID FK accounts NOT NULL
- invited_email TEXT NULL
- role ENUM('EDITOR','VIEWER') NOT NULL
- token_hash TEXT UNIQUE NOT NULL
- expires_at TIMESTAMPTZ NOT NULL
- accepted_at TIMESTAMPTZ NULL
- accepted_by_account_id UUID FK accounts NULL
- revoked_at TIMESTAMPTZ NULL
- created_at TIMESTAMPTZ NOT NULL
```

Never store invitation token plaintext.

## Person

```text
people
- id UUID PK
- family_id UUID FK families NOT NULL
- name TEXT NOT NULL
- gender TEXT NOT NULL
- date_of_birth DATE NULL
- date_of_death DATE NULL
- height_cm NUMERIC NULL
- weight_kg NUMERIC NULL
- address TEXT NULL
- email TEXT NULL
- phone TEXT NULL
- occupation TEXT NULL
- organization TEXT NULL
- work_field TEXT NULL
- city TEXT NULL
- education_degree TEXT NULL
- education_institution TEXT NULL
- skills TEXT NOT NULL DEFAULT '[]'        -- JSON array of short tags
- help_topics TEXT NOT NULL DEFAULT '[]'   -- JSON array of short tags
- open_to_help INTEGER NOT NULL DEFAULT 0  -- boolean
- biography TEXT NULL
- profile_media_id UUID FK media_assets NULL
- created_by_account_id UUID FK accounts NOT NULL
- created_at TIMESTAMPTZ NOT NULL
- updated_at TIMESTAMPTZ NOT NULL
- deleted_at TIMESTAMPTZ NULL
```

Constraint:

`date_of_death IS NULL OR date_of_birth IS NULL OR date_of_death >= date_of_birth`

Height and weight units are canonicalized to metric in storage.

`work_field` holds one of the application's fields of work (`SOFTWARE`,
`ENGINEERING`, `MEDICINE`, `LAW`, `GOVERNMENT`, `EDUCATION`, `FINANCE`,
`BUSINESS`, `MEDIA_ARTS`, `SCIENCE`, `AGRICULTURE`, `DEFENCE`, `HOSPITALITY`,
`REAL_ESTATE`, `HOME_CARE`, `STUDENT`, `RETIRED`, `OTHER`) or NULL. Display
labels live in the client; the key is the stored value.

`skills` and `help_topics` are JSON arrays of at most 20 trimmed tags of at most
40 characters each, de-duplicated case-insensitively at the API boundary.

`open_to_help` is the person's own "you may ask me" flag. The directory and help
request suggestions report it as false for anyone with a `date_of_death`, and
never return `email` or `phone` for them (see `domain/invariants.md`
INV-PERSON-03).

## HelpRequest

```text
help_requests
- id UUID PK
- family_id UUID FK families NOT NULL
- author_account_id UUID FK accounts NOT NULL
- title TEXT NOT NULL
- details TEXT NULL
- work_field TEXT NULL
- skill TEXT NULL
- city TEXT NULL
- status TEXT NOT NULL DEFAULT 'OPEN'   -- OPEN | RESOLVED
- created_at TIMESTAMPTZ NOT NULL
- updated_at TIMESTAMPTZ NOT NULL
- resolved_at TIMESTAMPTZ NULL
- deleted_at TIMESTAMPTZ NULL

INDEX(family_id, status, created_at)
```

A help request belongs to exactly one family and is visible only to that
family's active members. Deletion is a soft delete.

## HelpReply

```text
help_replies
- id UUID PK
- help_request_id UUID FK help_requests NOT NULL
- author_account_id UUID FK accounts NOT NULL
- body TEXT NOT NULL
- is_offer INTEGER NOT NULL DEFAULT 0   -- boolean: an offer to help, not a comment
- created_at TIMESTAMPTZ NOT NULL
- deleted_at TIMESTAMPTZ NULL

INDEX(help_request_id)
```

Replies are reachable only through their request, so family scoping is enforced
by resolving the request first.

## ParentChildRelationship

```text
parent_child_relationships
- id UUID PK
- family_id UUID FK families NOT NULL
- parent_person_id UUID FK people NOT NULL
- child_person_id UUID FK people NOT NULL
- created_by_account_id UUID FK accounts NOT NULL
- created_at TIMESTAMPTZ NOT NULL

CHECK parent_person_id <> child_person_id
UNIQUE(family_id, parent_person_id, child_person_id)
```

Cross-row cycle prevention is enforced transactionally.

## Post

```text
posts
- id UUID PK
- family_id UUID FK families NOT NULL
- author_account_id UUID FK accounts NOT NULL
- body TEXT NOT NULL
- created_at TIMESTAMPTZ NOT NULL
- updated_at TIMESTAMPTZ NOT NULL
- deleted_at TIMESTAMPTZ NULL
```

V1 visibility is always family-private.

## PostMedia

```text
post_media
- post_id UUID FK posts NOT NULL
- media_asset_id UUID FK media_assets NOT NULL
- sort_order INT NOT NULL
PRIMARY KEY(post_id, media_asset_id)
```

## Comment

```text
comments
- id UUID PK
- post_id UUID FK posts NOT NULL
- author_account_id UUID FK accounts NOT NULL
- body TEXT NOT NULL
- created_at TIMESTAMPTZ NOT NULL
- updated_at TIMESTAMPTZ NOT NULL
- deleted_at TIMESTAMPTZ NULL
```

## Reaction

```text
reactions
- post_id UUID FK posts NOT NULL
- account_id UUID FK accounts NOT NULL
- type ENUM('LIKE','LOVE','LAUGH','SAD') NOT NULL
- created_at TIMESTAMPTZ NOT NULL
PRIMARY KEY(post_id, account_id)
```

One current reaction per account/post. Updating a reaction replaces the type.

## FriendRequest

```text
friend_requests
- id UUID PK
- sender_account_id UUID FK accounts NOT NULL
- receiver_account_id UUID FK accounts NOT NULL
- status ENUM('PENDING','ACCEPTED','REJECTED','CANCELLED') NOT NULL
- created_at TIMESTAMPTZ NOT NULL
- resolved_at TIMESTAMPTZ NULL

CHECK sender_account_id <> receiver_account_id
```

Service logic prevents two pending requests for the same unordered pair.

## Friendship

```text
friendships
- account_low_id UUID FK accounts NOT NULL
- account_high_id UUID FK accounts NOT NULL
- created_at TIMESTAMPTZ NOT NULL
PRIMARY KEY(account_low_id, account_high_id)

CHECK account_low_id <> account_high_id
```

Application canonicalizes the pair before insert.

## MediaAsset

```text
media_assets
- id UUID PK
- owner_account_id UUID FK accounts NOT NULL
- family_id UUID FK families NULL
- purpose ENUM('ACCOUNT_AVATAR','PERSON_PROFILE','POST_ATTACHMENT') NOT NULL
- object_key TEXT UNIQUE NOT NULL
- mime_type TEXT NOT NULL
- byte_size BIGINT NOT NULL
- sha256 TEXT NULL
- status ENUM('PENDING','READY','DELETING','DELETED') NOT NULL
- created_at TIMESTAMPTZ NOT NULL
- ready_at TIMESTAMPTZ NULL
```

## AuditEvent

```text
audit_events
- id UUID PK
- family_id UUID FK families NULL
- actor_account_id UUID FK accounts NULL
- action TEXT NOT NULL
- target_type TEXT NOT NULL
- target_id UUID NULL
- summary JSONB NOT NULL
- request_id TEXT NOT NULL
- created_at TIMESTAMPTZ NOT NULL
```

Audit summaries must avoid unnecessary sensitive values.

## Indexing baseline

At minimum index:

- `family_memberships(account_id, removed_at)`
- `people(family_id, deleted_at)`
- `parent_child_relationships(parent_person_id)`
- `parent_child_relationships(child_person_id)`
- `posts(family_id, created_at DESC)`
- `comments(post_id, created_at)`
- `friend_requests(receiver_account_id, status)`
- `audit_events(family_id, created_at DESC)`

## Migration policy

Schema changes are made only through versioned migrations.

Destructive migrations require:

- compatibility assessment
- backup/rollback plan
- deployment sequencing notes

## Authentication persistence

`oauth_attempts`: state_hash (PK), nonce, verifier, return_to, expires_at (Unix
seconds). Single-use, 10-minute lifetime; DELETE RETURNING claims callbacks.
`auth_sessions`: token_hash (PK), subject, display_name, expires_at (Unix seconds).
Stores no raw browser session token or Google tokens; seven-day fixed lifetime.
Migration: `0001_busy_stepford_cuckoos.sql`.

## Password credentials and authentication throttles

Migration `0002_first_madame_masque.sql` adds `account_credentials` (one row per
account, cascade-delete FK; unique normalized username and auth subject; salted
password hash, credential version, Unix update time) and `login_attempts`
(hashed throttle key, count, Unix expiry). `auth_sessions` gains
`credential_version` (default 0) and `created_at` (Unix seconds, default 0).
Old Google sessions remain valid but must reauthenticate before initial password
setup. Credential changes atomically update the hash/version, revoke prior
session rows, and insert an audit record. A conditional non-null audit action
rolls back a failed optimistic credential update. Session-version checks also
reject a stale login that races with credential revocation.
