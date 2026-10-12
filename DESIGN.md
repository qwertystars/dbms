# Banyan design system

The implementation contract for every screen in `src/client/`. The brand source
of truth is `docs/product/banyan-spec.md` §3 (colour jobs, type, shape, motion,
voice). This file records how that brand is built in this codebase: Vite +
React 19 + one plain stylesheet (`src/client/styles.css`), no CSS framework.

## 0. Research log

- **Reference:** the Banyan brand kit (`docs/product/banyan-spec.md` §3, §5, §6) is
  the concrete visual reference. It fixes the palette, typefaces, radii, motion
  budget and voice, so no external style reference was adopted.
- **Product direction:** the app is rebuilt around "who does what" in one
  extended family. The closest real-world pattern is a warm address book or
  a printed family register, not a professional network. Cards lead with a
  person's face, name and what they do; there are no follower counts,
  endorsements or ranking.
- **Skipped lanes:** external screen research and generated concept drafts were
  skipped because the brand kit already fixes the visual direction, and the
  stack must stay as it is (no Tailwind or shadcn).

## 1. Concept

"The family register, come alive." Paper surfaces, ink for facts, pencil for
secondary or uncertain information, the red pen only where the eye should go
next, and the highlighter only for celebration. The slate theme is the same
register on a blackboard.

## 2. Colour tokens

Brand tokens `--bn-*` live on `:root` (Notebook) and `[data-theme="slate"]`
and follow the OS when no choice is stored. Components never use raw hex
values; they read these semantic aliases:

| Alias                            | Maps to                                | Job                                |
| -------------------------------- | -------------------------------------- | ---------------------------------- |
| `--bg`                           | `--bn-bg`                              | App background behind sheets       |
| `--surface`                      | `--bn-surface`                         | Cards, sheets, popovers            |
| `--surface-sunk`                 | mix of bg and surface                  | Wells, chips, inputs at rest       |
| `--text`                         | `--bn-ink`                             | Facts, headings, body              |
| `--text-muted`                   | `--bn-pencil`                          | Secondary text, meta, placeholders |
| `--primary` / `--primary-text`   | `--bn-primary` / `--bn-on-primary`     | Primary buttons, links, focus ring |
| `--wash`                         | 8% primary over surface                | Hover and selected washes          |
| `--wash-strong`                  | 14% primary over surface               | Pressed and active washes          |
| `--pen` / `--pen-wash`           | `--bn-pen` / `--bn-pen-wash`           | "Look here", errors, open asks     |
| `--highlight` / `--on-highlight` | `--bn-highlight` / `--bn-on-highlight` | Birthdays and "open to help"       |
| `--success`                      | `--bn-success`                         | Resolved, saved                    |
| `--border` / `--border-strong`   | `--bn-rule` / `--bn-rule-strong`       | Hairlines / input edges (3:1)      |

"Open to help" uses the highlighter because it is a generous, celebratory
signal. It never marks anyone who has died. Selected state is a wash plus a
glyph or a weight change, never a coloured side border.

## 3. Typography

- Family: Anek Latin with Anek Tamil and Anek Devanagari in the same stack
  (`--font-sans`), so Tamil and Latin names sit side by side as siblings.
  Kavivanar (`--font-hand`) is used only for red-pen annotations of four words
  or fewer.
- Ramp (rem at 100% text scale): xs 0.75/1.0, sm 0.875/1.25, base 1/1.5,
  lg 1.125/1.6, h3 1.3125/1.35, h2 1.5/1.3, h1 clamp(1.75, 4vw, 2.25)/1.15,
  display clamp(2.25, 6vw, 3.25)/1.05.
- Widths: page titles use `font-stretch: 112.5%` at weight 700, headings 100%
  at 650, body 400/500, names in tree nodes 87.5% at 600.
- Indian scripts: `:lang(ta)`, `:lang(hi)` and `.native-name` raise
  line-height by about 0.25 so vowel signs are never clipped.
- No all-caps labels anywhere. Eyebrows are sentence case in pencil.

## 4. Space, shape and texture

- Spacing scale (px): 4, 8, 12, 16, 24, 32, 48, 64 (`--s-1` ... `--s-8`).
- Radii: pills, chips and avatars 999px; sheets and cards 16px; buttons and
  inputs 10px; tooltips 6px. Nested corners step down (16 to 10 to 6).
- Cards sit flat with a 1px rule. Only floating layers (bottom nav, menus,
  sticky search, toasts) take `--shadow`, which is tinted with ink.
- The dot grid (24px pitch) appears on the tree canvas, empty states and the
  sign-in backdrop, and nowhere behind forms or the feed.

## 5. Primitives (`src/client/components/ui.tsx`)

`Button` styles (`.btn`, `.btn-primary`, `.btn-ghost`, `.btn-danger`, sizes
`sm`/`lg`), `Card`, `PageHeader`, `Field`, `Input`/`Select`/`Textarea`
classes, `Chip` (filter toggle with `aria-pressed`), `Tag` (read-only skill
tag), `Avatar` (photo or initials; pencil ring for people who have died),
`RoleBadge`, `OpenToHelpBadge`, `FieldIcon`, `Skeleton`, `EmptyState` (dot grid,
ink line illustration, next action), `ErrorState`, `Alert`, `Toast`,
`Segmented` (tabs inside a page). Family screens share `FamilyHeader` and the
app shell (`AppLayout`) with a desktop top bar and a phone bottom nav.

## 6. Motion

- Durations: 120ms state changes, 200ms enter/exit, 320ms sheets; easing
  `cubic-bezier(0.2, 0.8, 0.2, 1)`.
- Signature: the red-pen underline draws itself (stroke-dashoffset, 450ms) under
  the active family tab and under search hits.
- Cards fade and rise 6px on arrival, staggered by at most 40ms per item and
  capped at 8 items.
- Press feedback: buttons and chips scale to 0.98 on `:active`.
- Only `transform`, `opacity` and `stroke-dashoffset` animate.
- `prefers-reduced-motion: reduce` replaces movement with an instant state and
  turns staggering off; skeleton shimmer stops.
- Nothing about a person who has died animates beyond a fade.

## 7. Layout and responsive behaviour

- Mobile first. Below 768px a fixed bottom nav (safe-area aware) carries the
  primary destinations; inside a family it switches to People, Asks, Tree, Feed
  and Home. The top bar collapses to brand, theme switch and avatar.
- At 768px and above a sticky top bar carries the main navigation, and family
  pages show a tab row under the family header.
- Content width: `--container` 1180px; prose measure about 68ch.
- Directory: one column of cards at 390px, two at 768px, three at 1180px;
  filters become a horizontally scrolling chip row on phones and a sidebar on
  desktop.
- One scroll owner per region: the page scrolls, and the only nested scroller
  is the tree canvas (both axes, with an edge fade cue).

## 8. Accessibility constraints and accepted debt

- WCAG AA contrast in both themes (verified pairs in the brand spec);
  `--border-strong` keeps control edges at 3:1 or more.
- Every interactive element has a visible `:focus-visible` ring (2px primary,
  2px offset). Touch targets are at least 44px on phones.
- Icon-only buttons carry `aria-label` and `title`. Filter chips use
  `aria-pressed`. Live regions announce loading and saved states.
- Status never relies on colour alone: "Open to help" has a glyph and a label,
  resolved asks show a check and the word.
- Accepted debt: no text-size setting UI yet (the `--bn-text-scale` hook
  exists); no PullCord or Blob pieces from FeralUI; the tree is a generation
  layout with connector lines, not the spec's pan-and-zoom canvas with a
  minimap; no Playwright or axe runs in CI.
