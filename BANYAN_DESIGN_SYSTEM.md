# Banyan 2.0 — Product and Design System

**Status:** proposed design, not implemented.  
**Repository inspected:** `qwertystars/dbms` (default branch `main`, 19 October 2026).  
**Design premise:** Private, multi-generational family social network with an interactive family graph at its center. This proposal deliberately does not reuse the repository's existing design documents or visual specifications. Current source code is used only to establish implementation reality.

## 1. Product definition

Banyan has three primary jobs:

1. **Know your people.** Understand exactly who someone is, how they are related, and whether their person record is linked to a real account.
2. **Preserve stories.** Upload photos, record memories, add dates and places, and connect memories to people.
3. **Stay connected.** See family updates, celebrate important dates, communicate, and manage a private family space.

The **graph is the differentiator**. The feed supports the family rather than dominating navigation. A person profile is both a biographical record and an optionally claimed social identity. A dead or non-account-holding relative can still have a person record; that record is never mistaken for a live authenticated account.

Audience: adult relatives, older family members with low technology familiarity, younger users, and family historians. Assume multilingual names, incomplete dates, nontraditional families, and large families spanning countries.

Do not optimize engagement at the expense of family privacy. No public follower counts, streaks, infinite-scroll pressure, or popularity leaderboards.

## 2. Visual direction

**Concept name:** Living Archive. Warm, uncluttered, calm, and recognizably modern. Main surfaces are ivory/white; the family tree uses faint graph-paper dots and curved lines. Photography is the visual focus. Different lineage clusters may use distinguishable muted accent colors. Do **not** use color to encode gender or claim biological relationships.

### 2.1 Color tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `canvas` | `#F6F8F4` | `#101A15` | App background |
| `surface` | `#FFFFFF` | `#1B2921` | Cards, dialogs, navigation |
| `surface-muted` | `#EDF4EE` | `#283A2E` | Selected states, muted areas |
| `text-primary` | `#20332B` | `#F2F7F1` | Core text |
| `text-secondary` | `#52675A` | `#C0CDC3` | Supporting text |
| `text-tertiary` | `#728078` | `#A4B5A8` | Less prominent labels |
| `brand` | `#285E4A` | `#82C8A0` | Actions, focused person outline |
| `brand-hover` | `#194B38` | `#ACDFBA` | Hover states |
| `border` | `#DFE7E1` | `#385046` | Dividers, card edges |
| `focus-ring` | `#7B64B0` | `#C4B0FF` | Keyboard focus |
| `danger` | `#AB4138` | `#F6A399` | Destructive action |
| `success` | `#276E50` | `#8FD9A9` | Confirmation |
| `lineage-blue` | `#A8B9DA` | `#90AEDC` | Optional branch grouping |
| `lineage-ochre` | `#E6C691` | `#D0AC64` | Optional branch grouping |
| `lineage-lilac` | `#CBAFE3` | `#B79BD9` | Optional branch grouping |
| `lineage-clay` | `#D9AAA4` | `#D99891` | Optional branch grouping |

The branch accents are decorative; textual labels and line styles express semantic relationships. Any important control must meet WCAG 2.2 AA contrast targets. On light accents use dark text, not white. Show both light and dark themes, and test actual rendered pairings.

### 2.2 Type system

Prefer **Inter** (UI and navigation), with **Newsreader** or Georgia for high-impact human-facing titles. Use Noto Sans Bengali, Tamil, Devanagari and other necessary Unicode fonts for names and long text. Do not force Latin typefaces onto Indic scripts. Default body should remain readable at 100–200% browser zoom.

| Role | Size / line-height | Weight |
|---|---|---|
| Page heading | 32 / 40 px | 600 (serif optional) |
| Section heading | 22 / 30 px | 650 |
| Card heading | 17 / 24 px | 650 |
| Body | 15 / 24 px | 400 |
| UI control | 14 / 20 px | 600 |
| Caption | 12 / 18 px | 450 |
| Graph person name | 13 / 18 px | 700 |
| Graph metadata | 11 / 16 px | 450 |

Avoid microtext for older users: graph detail may be small only at overview zoom; selecting a person always reveals full-sized text in the accessible details pane.

### 2.3 Spacing and geometry

- Spacing scale: 4, 8, 12, 16, 20, 24, 32, 48, 64 px. Base 4px.
- Control heights: 36px compact, **44px default**, 48px prominent. Minimum touch target 44×44px for mobile.
- Border radii: 8px input, 10px buttons, 14px cards, 18px major surfaces, 999px avatars/chips.
- Shadows: restrained; outline with borders. `0 4px 22px rgba(25, 52, 38, .06)` for floating panes.
- Desktop app rail/sidebar: 224–240px. Right inspector 300–340px. Graph uses remaining space and may expand fullscreen.
- Main content max width: 1260–1440px for social screens. Graph screens intentionally consume the full available viewport width.
- Breakpoints: compact <640px; tablet 640–1023px; desktop >=1024px.
- Motion: 120–200ms for hover/taps; 180–260ms for pane transitions; always respect `prefers-reduced-motion`.

### 2.4 Icons, imagery and graphic identity

Use one outlined icon family consistently (Lucide is suitable). Person portraits are circular in the tree and rectangular on profile pages. Uploads must support crop, rotate, alt text, changed photo, remove photo and initials fallback. Use a small, unobtrusive muted ring for memorialized people. Avoid gender-colored avatars. Show a distinct verified-linked-account indicator when an account claim is confirmed.

No illustrations or gradients should compete with actual family photos. Decorative images are allowed in empty states only.

## 3. Application information architecture

### Desktop sidebar

**Home** · **Family tree** · **Memories** · **People** · **Events** · **Messages** (future), followed by family switcher and Settings. Global search in top bar. A user may belong to multiple independent families; switching must make family context unambiguous.

### Mobile bottom navigation

**Home** · **Tree** · **Memories** · **People** · **More**. The More sheet exposes Events, Requests, Settings and Account. Tree controls should float above the map; person details appear as a draggable bottom sheet. Search is accessible from Home, People and Tree without squeezing a permanent field into a narrow header.

### Primary routes (proposed)

- `/app`: combined activity, upcoming birthdays, unresolved family edits and latest memories
- `/app/families/:familyId/tree`: immersive map, focus and generation modes
- `/app/families/:familyId/memories`: feed, stories and albums
- `/app/families/:familyId/people`: people directory, search, filters, invited/claimed status
- `/app/families/:familyId/people/:personId`: human profile page
- `/app/families/:familyId/events`: events and milestone calendar
- `/app/families/:familyId/settings`: permissions, invitations, audit and family export
- `/app/account`: global account identity, privacy, preferences

Preserve existing paths during migration with redirects; do not break invitation links.

## 4. Family graph: the signature experience

### 4.1 Two graph modes, one underlying truth

**Explore view (default): progressive disclosure is mandatory.** Do not render every family member on first load. Start with one focus/root person (prefer the signed-in person's verified profile; otherwise use a chosen or nearest verified root). Each person with known children gets a compact `+N` control. Clicking it reveals only that person's immediate children, adds relationship connectors, and shows the same `+N` control on each revealed child that has children. Repeat one generation at a time. Use a short, subtle node-entry animation; never make expansion change stored family data. A `−N`/collapse action hides that branch's descendants. The number is the count of immediate children, not all descendants. Keep a person canonical and render them only once even if multiple relationships reach them. Partners can appear as labeled linked nodes when the relevant family branch is expanded, but must not be mistaken for children. Clicking a person selects them and opens the profile inspector without expanding their branch. Zoom, pan, fit view, focus search result, reset orientation and open fullscreen. Search should reveal only the path needed to reach a matching hidden person, not expand the entire family.

**Generations view:** conventional genealogical layered DAG with oldest known generation toward top, descendants below. Helpful for printing, tracing two parental lines and verifying exact relationships.

A genealogy **is not a simple tree**. A child may have two or more parental relationships, partners can change over time, people can have several partners, and relatives can reappear in merged branches. Never duplicate a person to make the layout easier: a person has one canonical identity. Keep stable IDs and use visibly coherent junctions for partner/family relationships.

### 4.2 Person node specification

| Property | Specification |
|---|---|
| Normal dimensions | 152×72px (at 100% zoom) |
| Focused dimensions | 180×86px; 2px brand outline and soft ring |
| Photo | 44×44px circle (52px focused) |
| Primary | Person name, max 2 lines if needed |
| Secondary | Birth/death years or explicitly set relationship hint |
| Indicators | Claimed/verified, memorialized, pending fact suggestion |
| Interaction | Select; expandable-count affordance separate from select |
| Missing photo | Initials with deterministic neutral background |
| Accessibility | Keyboard-focusable, descriptive relation+name+status label |

At overview zoom, offer a compact avatar-only level of detail for high-density graphs and a readable inspector at any zoom. Do not hide nodes solely because an image failed to load.

### 4.3 Relationship visualization

- **Known parental connection:** solid curved line.
- **Adoptive / guardian / step relationship:** explicit type label in inspector; visually distinct when that type is supported by data. Do not infer from dates or surnames.
- **Partner/marriage connection:** separate line connecting partner nodes or a union junction; do not render as parent-child.
- **Proposed/unverified:** dashed line and visible `Pending verification` label.
- **Unknown:** no invented connection.
- **Multiple parents:** show all asserted connections without overwriting an existing one.

Use a visible Legend. Color and line style together, with text alternatives and a high-contrast mode. Expand/collapse is local view state, not an edit to the genealogy. Initial state should be sparse: one focus node and its expand affordance, not the whole family. Expand only one generation per click; collapse hides descendants without deleting relationships.

### 4.4 Graph workspace layout

Top: breadcrumbs, family switcher, `Invite`, and `Add person`. Below: `Family map / Timeline` segmented view, search, and `Add connection`. Main: infinite pannable canvas with neutral dot grid. Right: contextual inspector with photo, name, life dates, linked-account status, parents, partners, children, memory counts and `View full profile`. Bottom/right: zoom controls and fit. Mobile: graph canvas plus bottom-sheet inspector.

When viewing a large tree, start focused on the user's claimed profile where available; otherwise on the nearest verified person or a manually chosen starting node. Render only the focus node at first, with `+N` controls for branches that have children. Load immediate descendants on demand; do not fetch or mount every person up front. A user may choose a different default focus. Store zoom/expanded-state locally by account and family.

### 4.5 Interactions and failures

- Clicking a person must not automatically edit them. Selecting and editing are separate.
- Long-press/right-click: `View`, `Add relation`, `Suggest correction`, `Copy profile link`.
- `Add connection` asks first for a relationship type and then the second person. Preview the line before saving; validate cycle and duplicate errors from the server.
- Show a list view for assistive technology and low-power devices. Tree features must not be required to discover a person.
- Show explicit `No relationship recorded` rather than fabricate missing links.
- For large families use progressive expansion, virtualization/culling and lazy-fetch adjacent generations. Maintain positional stability across edits.
- Tree export: printable PDF and high-resolution PNG/SVG with appropriate visibility filtering; clearly mark relationship types and date precision.

**Implementation candidate:** `@xyflow/react` for the canvas, custom React nodes and edges, and `elkjs` for layered DAG layout. This combination suits pan/zoom and nontrivial multiple-parent graphs better than forcing a DOM list into a mind-map appearance. Evaluate bundle and performance costs against an in-house SVG renderer for small graphs.

## 5. Key application screens

### 5.1 Home: the family briefing

Greeting should be secondary. Primary modules: `From your family` (latest posts, grouped by family), `Upcoming` (birthdays, anniversaries, memorials), `Recently added` (people or relationships), `Keep the archive growing` (actionable incomplete profiles), and `Continue exploring` (resume focused tree). For users with multiple families, clearly scope every card. The feed is chronological by default and should never mix private family audiences without labels.

### 5.2 Person profile

Large photo header, name, year/place summary, account-linked status, relationship breadcrumb (`Your mother's brother`, only if derivable with typed data), quick `See in tree` action. Tabs: **Story**, **Photos**, **Family**, **Timeline**. The story is a human-readable biography, not a raw database record. Private data (phone, address, complete birthday, exact location) is in a deliberately gated `Private details` panel. Deceased profiles can be memorialized without deleting memories. Include `Suggest edit` for viewers and `Edit` for authorized editors.

### 5.3 Memories and feed

Posts can contain text, photos, tagged relatives (person IDs), occasion/date/place, audience and comments. A full-width visual first post supports photo-first browsing; compact text posts need not be forced into huge photo cards. Albums group event photos. Personal timeline pulls approved memories in which a person is tagged. Avoid auto-playing video/audio and public reaction counts. Viewers should see the audience label (`Kumar family only`). Older relatives must be able to post with one obvious composer button.

### 5.4 People directory

Search names, name variants and known aliases. Toggle grid/list. Filters for `All`, `Linked accounts`, `Memorialized`, `Needs details`, `Unconnected`. Every row shows a thumbnail, name, short contextual relationship when known, and quick `See in tree`. Do not silently merge same-name people.

### 5.5 Calendar and events

Unified birthdays, anniversaries, memorial dates and user-created events. Let members RSVP only to user-created events. Never infer birth years from age display. Account for partially known dates (year-only and month/day-only); store accuracy rather than inventing January 1 as a placeholder. Configure reminders per account.

### 5.6 Family administration and onboarding

Family creation wizard: name → invite a relative → add or claim the first person → create a connection → optionally add a photo. Family invitations must state permission and scope before acceptance. Settings sections: Members, Roles, Invitations, Data and Export, Moderation, Audit, and Privacy. Editors shouldn't receive destructive actions that only a Creator may perform.

## 6. Account-to-person identity: essential UX and backend work

Current schema has `accounts`, `people`, `family_memberships` and a nullable `family_memberships.personId`. New family memberships are initialized to `personId: null`. The inspected routes expose no explicit account-to-person claim operation. The UI must stop implying that a mere membership is equivalent to a known person identity.

**User flow:** After joining a family, show `Which person are you?` with photo-backed search. Options: `This is me`, `I'm not in the tree`, `I'll do this later`. The selected person appears in a review screen with enough non-sensitive facts to disambiguate. Claim submission creates a pending request, and an authorized family verifier accepts or rejects it. The member sees `Pending verification` until confirmation. Claiming must never change parent-child edges automatically. If the selected person was already claimed, show a conflict resolution path.

**Security and consistency:** A person can be unclaimed; one account can belong to several families; a person should have at most one active confirmed claiming account **per family** unless the product has an explicit shared-identity policy. Require the person to belong to the same family. Enforce uniqueness transactionally and re-check it server-side; avoid a client-only claim. Apply a verification/audit trail and revocation procedure. Do not disclose personal fields to a claimant before permissions permit it.

**Proposed API:** `POST /families/:familyId/people/:personId/claim-requests`, `GET /families/:familyId/claim-requests`, `POST /families/:familyId/claim-requests/:id/approve`, `.../reject`, and `DELETE /families/:familyId/me/person-link`. Exact naming may be adapted to existing v1 patterns. A separate claim request table is advisable for status, requester, approver and timestamps. The confirmed association may live in `family_memberships.personId`, subject to uniqueness invariants already present.

Do not authenticate a user merely because they can identify the relative; family identity verification needs a separate trusted action.

## 7. Content model and privacy

| Entity | Current support | Extension required |
|---|---|---|
| Account | Yes | Profiles, accessibility, notification settings |
| Person | Yes | Aliases, date precision, claim state, privacy per field |
| Family membership | Yes | Link/claim workflow and scoped capability permissions |
| Parent-child relation | Yes | Relationship subtype and evidence/verification |
| Partner / union | No separate entity in inspected schema | Add typed union relation; optional effective dates |
| Media asset | Yes | Album tagging, captions, ordering, accessibility alt text |
| Post/comments/reactions | Yes | Explicit audience, tagged people, richer attachments |
| Album/story | Not found as separate entities | Albums, life stories, audio memories |
| Event | Upcoming derived events exist | User-created events, RSVPs and reminders |
| Change proposal | Not found as a workflow | Suggested genealogical edits and approval queue |

**Audience rules:** Family-only is the default. Global profile discoverability should be off unless explicitly enabled. Do not expose full dates of birth, addresses, contacts, or information about minors by default. Photos of living people and children need privacy controls and should never become public just because a family editor uploads them. Family memberships and per-content visibility must be verified on every read, write, export and media download. Files should use authorization checks and short-lived access URLs where appropriate. Removal from a family must revoke access to private media and cached exports.

Protect against unsolicited edits to memorialized profiles; keep edit history and contributor attribution. Provide user-accessible export and data removal processes. Treat provenance and consent as part of the social UX, not an admin-only afterthought.

## 8. Component library

Each component needs default, hover, focus, disabled, loading, empty/error and dark-theme states when applicable.

| Component | Variants and behavior |
|---|---|
| `AppShell` | Desktop rail/sidebar; tablet compact rail; mobile bottom bar |
| `FamilySwitcher` | Active family, readable memberships, invitation entry |
| `PersonAvatar` | Photo, initials, memorial ring, status overlay |
| `PersonNode` | Normal, selected, ancestor, descendant, pending; expandable child count |
| `RelationshipEdge` | Parent, partner, adoptive/guardian, suggested/unverified; accessible label |
| `GraphToolbar` | Search, orientation, fit, zoom, fullscreen, accessibility list toggle |
| `PersonInspector` | Contextual person summary; mobile bottom sheet |
| `ProfileHero` | Cover/profile photo, dates, claim state, contextual action |
| `MemoryCard` | Text-only, photos, milestone, album; comment/reaction controls |
| `MediaPicker` | Drag/drop, progress, validation, crop, caption, failure/retry |
| `TimelineEntry` | Event, memory, life event, date precision |
| `MemberRoleControl` | Creator/Editor/Viewer with current actor checks |
| `ClaimIdentityDialog` | Search → inspect → request → pending/success state |
| `ConfirmRelationDialog` | Type → targets → preview → commit/result |
| `AuditActivity` | Human-readable change events, filter and pagination |
| `EmptyState` | Explain what is missing; provide one relevant action |

### Interaction principles

Every dialog must have a clear cancel path, autofocus the first safe control, trap focus, and restore focus on close. Server mutation controls must prevent double submission and show a useful success/failure state. Graph nodes must expose correct names and relationship details to assistive technologies. Don't use modal confirmation for every routine action; use explicit undo where safe. Destructive operations require confirmation and reason when the impact is broad.

## 9. Accessibility, localization and performance

- Target WCAG 2.2 AA. Test 200% text zoom, keyboard operation, screen-reader list view, RTL layouts where used, and high contrast.
- Family members should be able to use the primary interface at 320px width; avoid pinch-zoom as the only method of interaction.
- Respect reduced motion and avoid scroll-jacking. Provide small visible control labels rather than unlabeled icon-only features.
- Preserve names as Unicode and support scripts without transliteration requirements. Let members provide preferred names and aliases. Never infer relatives based only on matching surnames.
- Use virtualized graph rendering where needed. Avoid transmitting complete private family records if a user only needs two generations near their focus.
- Photos: image format validation, sensible upload size limits, orientation correction, crop, responsive thumbnails, lazy loading and alt text. Separate original access from low-res preview permissions.
- Test the tree with 10, 100, 1000+ people, multiple marriages, adoption/guardianship, unknown parents and intentional disconnected subgraphs.

## 10. Implementation plan mapped to the repo

### Phase 0: preserve and measure (first)

Capture baseline screenshots/tests for `src/client/pages/TreePage.tsx`, `FamilyPage.tsx`, `PersonPage.tsx` and `FeedPage.tsx`. Inventory real production API payloads with PII removed. Add accessibility and visual regression checks. Keep the current tree accessible as a fallback during rollout.

### Phase 1: design tokens, app shell, components

Refactor `src/client/styles.css` into layered tokens, base typography, primitives and screen-specific styles. Build a reusable sidebar, top bar and mobile navigation in `src/client/components/AppLayout.tsx`. Introduce `PersonAvatar`, `FamilySwitcher`, `StatusPill`, `PersonCard`, `MemoryCard`, `ContextPanel` and common loading/empty components. This is a visual refactor, not a data migration.

### Phase 2: interactive genealogy

Replace generation-list-only UI in `src/client/pages/TreePage.tsx` with a graph. Add `src/client/components/tree/PersonNode.tsx`, `RelationshipEdge.tsx`, `TreeCanvas.tsx`, `TreeToolbar.tsx` and `PersonInspector.tsx`. Use `GET /api/v1/families/:familyId/tree?rootPersonId=<personId>&direction=descendants&depth=1` to fetch only the immediate child branch when a `+N` control is activated; use `direction=ancestors&depth=1` for parent expansion. The current unrooted `GET /tree` returns every person and should not power the initial collapsed view. Cache loaded branches and avoid duplicate canonical person nodes. Partner/spouse connections require an explicit relationship model because the current persisted graph only stores parent-child edges. Use `@xyflow/react` + `elkjs` after a performance proof. Continue server cycle/duplicate validation in `src/modules/tree/service.ts`.

### Phase 3: real identity linking

Implement a claim request workflow in `src/db/schema.ts`, family/people services, API routes and the join/people/profile screens. Link after authorized approval. Ensure both API authorization and the UX reflect claim status. Account/profile avatars may remain distinct unless explicitly synchronized.

### Phase 4: relationship types and better media

Extend the schema and relationship services for partner/union edges and typed parental relationships. Add media tagging, albums, crop/alt text and event metadata. Preserve existing data and migrate it as `parent` where the original type is unknown rather than asserting a new subtype. Build profile photo/carousel interfaces around the existing `PERSON_PROFILE` upload behavior.

### Phase 5: social and family operations

Redesign `src/client/pages/FeedPage.tsx` and `src/client/components/PostCard.tsx`. Introduce memories/album pages, creator and editor review queues, clear audience choices, events and notifications. Add audit-friendly editing and optional messages only after permission design is solid.

### Phase 6: refinement

Mobile-first tree gestures, print/export, dark mode, localization, perf budgets, content moderation, edge-case testing and accessibility audit. Use feature flags/route fallback while migrating.

## 11. Acceptance criteria for first production design release

1. A person with a photo appears in the graph with the correct thumbnail; a person without a photo shows initials.
2. Users can zoom, pan, focus, search and open a person profile without changing genealogical data.
3. A family with two known parents renders one child node with both connections; one person is not duplicated to simplify layout.
4. Partner connections are never shown as parent-child.
5. Unlinked family members can request to claim a person; approval binds only an authorized account to the record.
6. A family Viewer cannot use editor mutation operations even if they invoke the API manually.
7. Graph and profiles correctly handle partial DOB, deceased profiles, disconnected people and missing images.
8. Mobile layout remains functional at 320px width; the inspector is a bottom sheet.
9. A keyboard or screen-reader user can browse the same person records in a list view.
10. Photos, posts and exported content cannot be retrieved after family access is revoked.
11. Baseline tests remain green, including relationship cycles, duplicates, media authorization and invitations.
12. Existing user data and invitations continue to work through migration.

## 12. Design handoff

**Deliverable file:** `BANYAN_DESIGN_SYSTEM.md`.  
**Interactive concept:** `banyan-ui-concept.html` with static demonstration data. Its example people are fictional UI placeholders, not imported from the repository, and preview actions do not write to the backend.  
**Visual reference:** NotebookLM's expandable, clickable, zoomable mind-map interaction concept. Banyan must use its own relationship semantics and not reproduce a generic topic mind map verbatim.

**Source code consulted (existing implementation, not design docs):** `src/client/App.tsx`, `src/client/components/AppLayout.tsx`, `FamilyNav.tsx`, `ui.tsx`, `PostCard.tsx`, `src/client/pages/TreePage.tsx`, `FamilyPage.tsx`, `PersonPage.tsx`, `FeedPage.tsx`, `DashboardPage.tsx`, `src/db/schema.ts`, `src/modules/tree/service.ts`, `src/modules/families/service.ts`, `src/modules/people/service.ts`, `src/routes/v1.ts`, `package.json`.
