# API Contract

Base path:

`/api/v1`

All private endpoints require an authenticated Account.

Canonical machine-readable schemas should be implemented with Zod and exposed as generated OpenAPI where practical.

## Error envelope

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to perform this action.",
    "requestId": "req_..."
  }
}
```

## Families

### API-FAMILY-01 — Create family

`POST /families`

Body:

```json
{
  "name": "Guchhait Family",
  "description": "Optional"
}
```

Creates Family + Creator membership atomically.

### API-FAMILY-02 — List my families

`GET /families`

### API-FAMILY-03 — Get family

`GET /families/{familyId}`

Role: Creator/Editor/Viewer.

### API-FAMILY-04 — Update family

`PATCH /families/{familyId}`

Role: Creator.

### API-FAMILY-05 — Delete family

`DELETE /families/{familyId}`

Role: Creator.

Requires explicit confirmation token/field to prevent accidental deletion.

## Memberships and invitations

### API-INVITE-01

`POST /families/{familyId}/invitations`

Role: Creator.

Body:

```json
{
  "email": "optional@example.com",
  "role": "EDITOR"
}
```

### API-INVITE-02

`POST /invitations/{token}/accept`

Authenticated account.

### API-MEMBER-01

`GET /families/{familyId}/members`

Role: any family member.

### API-MEMBER-02

`PATCH /families/{familyId}/members/{membershipId}`

Role: Creator.

Used for `EDITOR <-> VIEWER` changes.

Creator transfer uses a dedicated operation.

### API-MEMBER-03

`DELETE /families/{familyId}/members/{membershipId}`

Role: Creator.

### API-MEMBER-04

`POST /families/{familyId}/transfer-ownership`

Role: Creator.

Body:

```json
{
  "newCreatorMembershipId": "..."
}
```

## People

### API-PERSON-01

`POST /families/{familyId}/people`

Role: Creator/Editor.

### API-PERSON-02

`GET /families/{familyId}/people`

Role: any family member.

Supports search/pagination.

### API-PERSON-03

`GET /families/{familyId}/people/{personId}`

Role: any family member.

### API-PERSON-04

`PATCH /families/{familyId}/people/{personId}`

Role: Creator/Editor.

### API-PERSON-05

`DELETE /families/{familyId}/people/{personId}`

Role: Creator only.

Person create/update bodies additionally accept the networking profile:
`organization`, `workField` (one of the field-of-work keys), `city`,
`educationDegree`, `educationInstitution`, `skills` (array, max 20 tags of max
40 characters), `helpTopics` (same shape) and `openToHelp` (boolean). Unknown
field-of-work keys, oversized tags and non-boolean `openToHelp` are rejected
with `400 VALIDATION`.

## Who does what

### API-DIRECTORY-01 — Family directory

`GET /families/{familyId}/directory`

Role: any active family member. Non-members receive `403`.

Optional query: `q` (free text over name, role, organisation, city, education
and tags), `field`, `skill`, `city`, `organization`, `openToHelp=true|false`,
`includeDeceased=true|false` (default excludes people who have died).

Response:

```json
{
  "people": [
    {
      "id": "...",
      "name": "Priya Iyer",
      "occupation": "Engineering manager",
      "organization": "Infosys",
      "workField": "SOFTWARE",
      "city": "Bengaluru",
      "skills": ["Hiring"],
      "helpTopics": ["Referrals at Infosys"],
      "openToHelp": true,
      "email": "priya@example.com",
      "phone": "+91 ..."
    }
  ],
  "total": 14,
  "facets": {
    "fields": [{ "field": "SOFTWARE", "count": 1 }],
    "cities": [{ "label": "Chennai", "count": 6 }],
    "organizations": [{ "label": "Infosys", "count": 1 }],
    "skills": [{ "label": "Hiring", "count": 1 }],
    "openToHelp": 12
  }
}
```

`email`, `phone` and `openToHelp` are always `null`/`false` for a person with a
date of death. Facets are computed over living people in the family, not over
the filtered result, so counts do not move as filters are applied.

### API-HELP-01 — List help requests

`GET /families/{familyId}/help-requests?status=open|resolved|all&limit=1..100`

Role: any active family member. Returns each request with its author display
name, `replyCount` and `offerCount`.

### API-HELP-02 — Create a help request

`POST /families/{familyId}/help-requests`

Role: any active family member, including Viewers.

Body: `title` (3–140 characters, required), `details`, `workField`, `skill`,
`city`. Returns `201`.

### API-HELP-03 — Get a help request

`GET /families/{familyId}/help-requests/{requestId}`

Role: any active family member. Returns the request, its live replies,
`suggestions` (living relatives matched on field, skill, city, organisation
and keywords, each with `matchedOn`), `canManage` (the asker) and `canModerate`
(the asker or the Creator). A request id from another family returns `404`.

### API-HELP-04 — Update, resolve or reopen

`PATCH /families/{familyId}/help-requests/{requestId}`

Role: the asker only. Other members, including the Creator, receive `403`.

Body: any of `title`, `details`, `workField`, `skill`, `city`, `status`
(`OPEN` | `RESOLVED`). An empty body is rejected with `400`. Status changes
write `HELP_REQUEST_RESOLVED` or `HELP_REQUEST_REOPENED` audit events and set
or clear `resolvedAt`.

### API-HELP-05 — Delete a help request

`DELETE /families/{familyId}/help-requests/{requestId}`

Role: the asker, or the family Creator as moderator. Soft deletes the request
and writes `HELP_REQUEST_DELETED` with a `moderated` flag.

### API-HELP-06 — Reply to a help request

`POST /families/{familyId}/help-requests/{requestId}/replies`

Role: any active family member. Body: `body` (1–2000 characters), `offer`
(boolean, default false). Replying to a resolved request returns `409`.

### API-HELP-07 — Delete a reply

`DELETE /families/{familyId}/help-replies/{replyId}`

Role: the reply's author, or the family Creator as moderator. Writes
`HELP_REPLY_DELETED`.

### API-HELP-08 — Open asks across your families

`GET /help-requests/open?limit=1..50`

Role: authenticated. Returns open requests from every family the account is an
active member of, newest first, each with its `familyName`. Families the
account does not belong to never appear.

## Tree

### API-TREE-01 — Get family tree

`GET /families/{familyId}/tree`

Optional query:

- `rootPersonId`
- `direction=ancestors|descendants|both` (default `both`; any other value is `400`)
- `depth` integer 1-100 (default 100), the number of generations to walk from the root

Response contains normalized `people[]` and `edges[]`.

- Without `rootPersonId`: every non-deleted person in the family, including people with no relationships, and every edge between them. `direction` and `depth` are ignored.
- With `rootPersonId`: the root plus its ancestors and/or descendants up to `depth` generations, and the edges between the returned people. Unknown or deleted root is `404`.

### API-TREE-02 — Add parent/child edge

`POST /families/{familyId}/relationships/parent-child`

Role: Creator/Editor.

Body:

```json
{
  "parentPersonId": "...",
  "childPersonId": "..."
}
```

Possible domain errors:

- `PERSON_NOT_IN_FAMILY`
- `TREE_SELF_EDGE`
- `TREE_DUPLICATE_EDGE`
- `TREE_CYCLE`

### API-TREE-03 — Remove parent/child edge

`DELETE /families/{familyId}/relationships/parent-child/{relationshipId}`

Role: Creator/Editor.

## Export

### API-EXPORT-01

`GET /families/{familyId}/export?format=json`

or

`format=csv`

Role: any family member in v1.

Export includes only data visible to the requesting account.

## Family social feed

### API-POST-01

`POST /families/{familyId}/posts`

Role: any family member.

### API-POST-02

`GET /families/{familyId}/posts?cursor=...&limit=...`

Role: any family member.

Cursor pagination required. `limit` defaults to 20 (max 50). The cursor combines the post
timestamp and id, so posts created within the same second are not skipped. Each post
includes `author` (id and displayName), `reactionCounts`, `commentCount`, and the
requesting account's `myReaction`.

### API-POST-03

`PATCH /families/{familyId}/posts/{postId}`

Author, or Creator for moderation where the operation is explicitly supported.

### API-POST-04

`DELETE /families/{familyId}/posts/{postId}`

Author or Creator.

### API-COMMENT-01

`POST /families/{familyId}/posts/{postId}/comments`

### API-COMMENT-02

`PATCH /families/{familyId}/comments/{commentId}`

Author.

### API-COMMENT-03

`DELETE /families/{familyId}/comments/{commentId}`

Author or Creator.

### API-REACT-01

`PUT /families/{familyId}/posts/{postId}/reaction`

Body:

```json
{
  "type": "LIKE"
}
```

### API-REACT-02

`DELETE /families/{familyId}/posts/{postId}/reaction`

## Events

### API-EVENT-01

`GET /events/upcoming?days=45`

Role: any authenticated account.

Returns birthdays and memorial anniversaries from every family the account belongs to,
within the next `days` days (1-365, default 45), sorted by `daysUntil`. Each event includes
`familyId`, `familyName`, `personId`, `personName`, `type` (`birthday` or `memorial`),
`date`, `daysUntil`, and `age` (turning age or years since passing, when known).

## Friends

### API-FRIEND-01

`POST /friends/requests`

Body:

```json
{
  "accountId": "..."
}
```

Returns `201` with `{ request, accepted: false }`. If the receiver already has a pending request to the sender, that request is accepted instead and the response is `{ request, friendship, accepted: true }`. Unknown `accountId` is `404`; sending to yourself is `409 FRIEND_SELF`.

### API-FRIEND-02

`GET /friends/requests`

Pending requests sent or received by the caller. Each request also includes `sender` and `receiver` objects of the form `{ id, displayName }`.

### API-FRIEND-03

`POST /friends/requests/{requestId}/accept`

### API-FRIEND-04

`POST /friends/requests/{requestId}/reject`

### API-FRIEND-05

`POST /friends/requests/{requestId}/cancel`

### API-FRIEND-06

`GET /friends`

Each friendship row also includes `friend: { id, displayName }` for the other account.

### API-FRIEND-07

`DELETE /friends/{accountId}`

## Media

### API-MEDIA-01

`POST /media/upload-intents`

Body includes:

- purpose
- familyId when family-owned
- MIME type
- size

Authorization: `PERSON_PROFILE` requires Creator or Editor of `familyId`; `POST_ATTACHMENT`
requires any active membership of `familyId`; `ACCOUNT_AVATAR` must not carry a `familyId`.
Other callers receive `403`.

Returns `201` with `{ asset, uploadUrl }`. `uploadUrl` is `/api/v1/media/{mediaId}/content`.

### API-MEDIA-02

`PUT /media/{mediaId}/content`

Raw image bytes as the request body. Owner only (`404` for anyone else). The asset must be
`PENDING`. The server checks the file's magic bytes against the declared MIME type, removes
metadata (JPEG APP1/APPn/comments, PNG text/EXIF/time chunks, WebP EXIF/XMP), stores the
object in R2 (`MEDIA_BUCKET`), records the stored size and SHA-256, and marks the asset
`READY`. Returns `{ asset }`. `422 MEDIA_INVALID` for a type mismatch, damaged file, empty
file, oversized file (10 MB) or non-pending asset.

### API-MEDIA-03

`POST /media/{mediaId}/complete`

Owner only. Idempotent for an asset that is already `READY`. For a `PENDING` asset it succeeds
only if the object already exists in storage, otherwise `422`.

### API-MEDIA-04

`GET /media/{mediaId}/content`

Streams a `READY` asset. Readable by its owner, by active members of its family for
family-owned media, and by any signed-in account for account avatars. Every other caller gets
`404`, so ids reveal nothing. Friendship never grants access. Responses carry
`Cache-Control: private, max-age=3600`, a `sandbox` CSP and an `ETag` (the SHA-256);
`If-None-Match` returns `304`.

## Account

### API-ACCOUNT-01

`GET /me` returns the signed-in account.

### API-ACCOUNT-02

`PATCH /me` with `{ displayName }` (1–120 characters after trimming) renames the signed-in
account and returns it.

## Authentication routes (outside `/api/v1`)

- `GET /api/auth/config` returns
  `{ provider: "oidc" | "google", devSignIn: boolean, googleSignIn: boolean }`.
- `GET /api/auth/google?returnTo=...` starts Google authorization with PKCE,
  state and nonce; sets a 10-minute HttpOnly OAuth cookie. Unconfigured: 503.
- `GET /api/auth/google/callback` consumes the attempt once, verifies Google's
  RS256 ID token (issuer, audience, expiry, nonce, subject, verified email),
  and creates a seven-day opaque session. Invalid state: 400; provider failure:
  redirect to `/sign-in?error=google`. Only local return paths are allowed.
- `POST /api/auth/logout` revokes the D1 session and clears cookies; cross-site
  requests: 403. Successful logout redirects to `/sign-in`.

Production APIs authenticate the HttpOnly `banyan_session` cookie against its
hashed D1 record and expiry. Generic OIDC/dev JWT support remains for existing
local tests; Google mode does not accept arbitrary bearer JWTs. Google proves
identity only; the family authorization matrix above still applies.

## Password authentication and credential settings

Machine-validatable contracts: `passwordLoginSchema`, `passwordRegisterSchema`,
`credentialsSchema`, `usernameSchema`, `passwordSchema` in `src/lib/schemas.ts`.

| Method and route                 | Authorization                                                                                               | Body / response                                                                                               |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| POST /api/auth/password/register | Anonymous, same origin; D1 attempt limits                                                                   | `{ username, password, displayName }`; 201 `{ ok: true }`, session cookie                                     |
| POST /api/auth/password/login    | Anonymous, same origin; D1 attempt limits                                                                   | `{ username, password }`; 200 `{ ok: true }`, session cookie                                                  |
| GET /api/v1/me/credentials       | Signed-in account                                                                                           | 200 `{ username: string or null, hasPassword: boolean }`                                                      |
| PUT /api/v1/me/credentials       | Signed-in account, same origin; initial setup: Google sign-in within 10 minutes; existing: current password | `{ username, password, currentPassword? }`; 200 `{ username, hasPassword: true }`, replacement session cookie |

Validation failures: 400. Invalid login: 401 `INVALID_CREDENTIALS` (generic).
Unauthenticated settings: 401. Wrong current password: 403 `INVALID_PASSWORD`.
Initial setup without recent Google authentication: 403 `REAUTHENTICATION_REQUIRED`.
Cross-site writes: 403. Username collision: 409 `USERNAME_UNAVAILABLE`.
Concurrent modification: 409 `CREDENTIALS_CHANGED`. Throttle: 429 `RATE_LIMITED`.
The password account uses a stable `local:` subject. Google credentials reuse
the existing `google:` subject and account ID; all family permissions are unchanged.
