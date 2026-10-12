import { useCallback, useEffect, useMemo, useRef, useState, type SubmitEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api, errorMessage } from "~/client/api";
import { FamilyHeader, useFamily } from "~/client/components/FamilyNav";
import {
  Alert,
  Avatar,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Icon,
  PageSkeleton,
  lifeSpan,
  plural,
  useBusy,
} from "~/client/components/ui";
import type { DirectoryPerson } from "~/client/network";

interface Edge {
  id: string;
  parentPersonId: string;
  childPersonId: string;
}

const NODE_W = 142;
const NODE_H = 104;
const H_GAP = 20;
const V_GAP = 72;
const STEP = NODE_W + H_GAP;
const PAD = 28;

interface Graph {
  parentsOf: Map<string, string[]>;
  childrenOf: Map<string, string[]>;
}

function buildGraph(people: DirectoryPerson[], edges: Edge[]): Graph {
  const ids = new Set(people.map((p) => p.id));
  const parentsOf = new Map<string, string[]>();
  const childrenOf = new Map<string, string[]>();
  for (const edge of edges) {
    if (!ids.has(edge.parentPersonId) || !ids.has(edge.childPersonId)) continue;
    parentsOf.set(edge.childPersonId, [
      ...(parentsOf.get(edge.childPersonId) ?? []),
      edge.parentPersonId,
    ]);
    childrenOf.set(edge.parentPersonId, [
      ...(childrenOf.get(edge.parentPersonId) ?? []),
      edge.childPersonId,
    ]);
  }
  return { parentsOf, childrenOf };
}

/**
 * Generation levels, then an ordering and x position per person. This is
 * presentation only: the stored model stays the explicit parent-child edges
 * (RULE-TREE-06). Ordering runs barycenter sweeps to keep lines from crossing,
 * then x positions are pulled towards each person's relatives and pushed apart
 * again so nodes never overlap.
 */
function layoutTree(people: DirectoryPerson[], graph: Graph) {
  const { parentsOf, childrenOf } = graph;
  const byId = new Map(people.map((p) => [p.id, p]));
  const level = new Map<string, number>();
  const visiting = new Set<string>();

  function depth(id: string): number {
    const known = level.get(id);
    if (known !== undefined) return known;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const parents = parentsOf.get(id) ?? [];
    const value = parents.length === 0 ? 0 : 1 + Math.max(...parents.map(depth));
    visiting.delete(id);
    level.set(id, value);
    return value;
  }
  people.forEach((person) => depth(person.id));

  // Someone who married in has no recorded parents, so pull them down beside
  // their children's other parent instead of leaving them in generation one.
  for (const person of people) {
    const children = childrenOf.get(person.id) ?? [];
    if ((parentsOf.get(person.id) ?? []).length === 0 && children.length > 0) {
      level.set(person.id, Math.min(...children.map((c) => level.get(c) ?? 0)) - 1);
    }
  }

  const connected = people.filter((p) => parentsOf.has(p.id) || childrenOf.has(p.id));
  const unconnected = people.filter((p) => !parentsOf.has(p.id) && !childrenOf.has(p.id));

  const levels = new Map<number, string[]>();
  for (const person of connected) {
    const l = level.get(person.id) ?? 0;
    levels.set(l, [...(levels.get(l) ?? []), person.id]);
  }
  const rows = [...levels.entries()].sort(([a], [b]) => a - b);
  for (const [, ids] of rows) {
    ids.sort((a, b) => {
      const pa = byId.get(a)!;
      const pb = byId.get(b)!;
      return (
        (pa.dateOfBirth ?? "9999").localeCompare(pb.dateOfBirth ?? "9999") ||
        pa.name.localeCompare(pb.name)
      );
    });
  }

  const index = new Map<string, number>();
  const reindex = () => {
    for (const [, ids] of rows) ids.forEach((id, i) => index.set(id, i));
  };
  reindex();

  const meanOf = (ids: string[]) =>
    ids.length === 0 ? null : ids.reduce((sum, id) => sum + (index.get(id) ?? 0), 0) / ids.length;

  for (let sweep = 0; sweep < 4; sweep += 1) {
    const order = sweep % 2 === 0 ? rows : [...rows].reverse();
    for (const [, ids] of order) {
      const key = new Map<string, number>();
      ids.forEach((id, i) => {
        const neighbours = sweep % 2 === 0 ? parentsOf.get(id) ?? [] : childrenOf.get(id) ?? [];
        key.set(id, meanOf(neighbours) ?? i);
      });
      ids.sort((a, b) => (key.get(a) ?? 0) - (key.get(b) ?? 0));
      reindex();
    }
  }

  const x = new Map<string, number>();
  for (const [, ids] of rows) ids.forEach((id, i) => x.set(id, i * STEP));

  const xMeanOf = (ids: string[]) =>
    ids.length === 0 ? null : ids.reduce((sum, id) => sum + (x.get(id) ?? 0), 0) / ids.length;

  function settle(ids: string[], desired: Map<string, number>) {
    let previous = -Infinity;
    for (const id of ids) {
      const want = desired.get(id) ?? x.get(id) ?? 0;
      const placed = Math.max(want, previous + STEP);
      x.set(id, placed);
      previous = placed;
    }
  }

  for (let pass = 0; pass < 6; pass += 1) {
    const order = pass % 2 === 0 ? [...rows].reverse() : rows;
    for (const [, ids] of order) {
      const desired = new Map<string, number>();
      for (const id of ids) {
        const relatives = pass % 2 === 0 ? childrenOf.get(id) ?? [] : parentsOf.get(id) ?? [];
        const target = xMeanOf(relatives);
        if (target !== null) desired.set(id, target);
      }
      settle(ids, desired);
    }
  }

  // Centre every generation under the widest one, then anchor the result at the
  // left padding so the canvas is exactly as wide as the drawing.
  const spans = rows.map(([, ids]) => {
    const positions = ids.map((id) => x.get(id) ?? 0);
    return { ids, first: Math.min(...positions), last: Math.max(...positions) };
  });
  const widest = Math.max(...spans.map((span) => span.last - span.first), 0);
  for (const span of spans) {
    const shift = (widest - (span.last - span.first)) / 2 - span.first;
    for (const id of span.ids) x.set(id, (x.get(id) ?? 0) + shift);
  }
  const minX = Math.min(...x.values());
  for (const [id, value] of x) x.set(id, value - minX + PAD);
  const maxX = Math.max(...x.values());

  return {
    generations: rows.map(([value, ids], rowIndex) => ({
      level: value,
      y: PAD + rowIndex * (NODE_H + V_GAP),
      people: ids.map((id) => ({ person: byId.get(id)!, x: x.get(id) ?? PAD })),
    })),
    unconnected,
    width: maxX + NODE_W + PAD,
    height: PAD * 2 + rows.length * (NODE_H + V_GAP) - V_GAP,
  };
}

function walk(start: string, next: Map<string, string[]>) {
  const seen = new Set<string>([start]);
  const queue = [start];
  while (queue.length > 0) {
    for (const id of next.get(queue.shift()!) ?? []) {
      if (seen.has(id)) continue;
      seen.add(id);
      queue.push(id);
    }
  }
  return seen;
}

export function TreePage() {
  const { familyId } = useParams<{ familyId: string }>();
  const family = useFamily(familyId);
  const [tree, setTree] = useState<{ people: DirectoryPerson[]; edges: Edge[] } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<"tree" | "list">("tree");
  const [query, setQuery] = useState("");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  const [busy, run] = useBusy();
  const nodeRefs = useRef(new Map<string, HTMLAnchorElement>());
  const scrollRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const res = await api("GET", `/api/v1/families/${familyId}/tree`);
    if (res.status === 200) setTree({ people: res.body.people ?? [], edges: res.body.edges ?? [] });
    else setLoadError(errorMessage(res, "Could not load the family tree."));
  }, [familyId]);

  useEffect(() => {
    setTree(null);
    setLoadError(null);
    void load();
  }, [load]);

  const graph = useMemo(() => (tree ? buildGraph(tree.people, tree.edges) : null), [tree]);
  const layout = useMemo(
    () => (tree && graph ? layoutTree(tree.people, graph) : null),
    [tree, graph],
  );

  const hits = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term || !tree) return new Set<string>();
    return new Set(
      tree.people
        .filter((person) =>
          [person.name, person.occupation, person.organization, person.city, ...person.skills]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(term)),
        )
        .map((person) => person.id),
    );
  }, [query, tree]);

  useEffect(() => {
    if (hits.size === 0 || view !== "tree") return;
    const first = [...hits][0];
    nodeRefs.current.get(first)?.scrollIntoView({ block: "center", inline: "center" });
  }, [hits, view]);

  // The canvas is wider than the viewport on a phone, so open in the middle of
  // the tree rather than at its left edge.
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || view !== "tree") return;
    scroller.scrollLeft = Math.max(0, (scroller.scrollWidth - scroller.clientWidth) / 2);
  }, [view, tree]);

  const lineage = useMemo(() => {
    if (!focusId || !graph) return null;
    const up = walk(focusId, graph.parentsOf);
    const down = walk(focusId, graph.childrenOf);
    return { up, down, all: new Set([...up, ...down]) };
  }, [focusId, graph]);

  if (family.error || loadError) {
    return (
      <ErrorState
        title="Could not open this family"
        message={family.error ?? loadError ?? ""}
        onRetry={() => {
          setLoadError(null);
          void family.reload();
          void load();
        }}
      />
    );
  }
  if (!family.data || !tree || !layout || !graph) return <PageSkeleton />;

  const role = family.data.membership.role;
  const canEdit = role === "CREATOR" || role === "EDITOR";
  const people = tree.people;
  const nameOf = new Map(people.map((p) => [p.id, p.name]));

  async function addEdge(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const parentPersonId = String(form.get("parentPersonId") ?? "");
    const childPersonId = String(form.get("childPersonId") ?? "");
    if (!parentPersonId || !childPersonId) return;
    if (parentPersonId === childPersonId) {
      setError("A person cannot be their own parent.");
      return;
    }
    const res = await run(() =>
      api("POST", `/api/v1/families/${familyId}/relationships/parent-child`, {
        parentPersonId,
        childPersonId,
      }),
    );
    if (!res || res.status !== 201) {
      setError(res ? errorMessage(res, "Could not add that link.") : null);
      return;
    }
    formEl.reset();
    setError(null);
    setNotice(`${nameOf.get(parentPersonId)} is now a parent of ${nameOf.get(childPersonId)}.`);
    await load();
  }

  function renderNode(node: { person: DirectoryPerson; x: number }, y: number) {
    const { person } = node;
    const inLineage = lineage?.all.has(person.id) ?? false;
    const classes = ["tree-node"];
    if (person.dateOfDeath) classes.push("is-deceased");
    if (lineage && !inLineage) classes.push("is-dim");
    if (inLineage) classes.push("is-lineage");
    if (hits.has(person.id)) classes.push("is-hit");
    const meta = person.occupation || lifeSpan(person);
    return (
      <Link
        key={person.id}
        ref={(element) => {
          if (element) nodeRefs.current.set(person.id, element);
          else nodeRefs.current.delete(person.id);
        }}
        to={`/app/families/${familyId}/people/${person.id}`}
        className={classes.join(" ")}
        style={{ left: node.x, top: y, width: NODE_W, height: NODE_H }}
        onMouseEnter={() => setFocusId(person.id)}
        onMouseLeave={() => setFocusId(null)}
        onFocus={() => setFocusId(person.id)}
        onBlur={() => setFocusId(null)}
        title={[person.name, person.occupation, person.city].filter(Boolean).join(" · ")}
      >
        {person.openToHelp && (
          <span className="tree-node-open" aria-label="Open to help" title="Open to help" />
        )}
        <Avatar
          name={person.name}
          size="sm"
          mediaId={person.profileMediaId}
          deceased={Boolean(person.dateOfDeath)}
        />
        <span className="tree-node-name">{person.name}</span>
        {meta && <span className="tree-node-meta">{meta}</span>}
      </Link>
    );
  }

  const positions = new Map<string, { x: number; y: number }>();
  for (const row of layout.generations) {
    for (const node of row.people) positions.set(node.person.id, { x: node.x, y: row.y });
  }

  return (
    <>
      <FamilyHeader familyId={familyId!} family={family.data.family} role={role} />

      <div className="stack">
        {error && <Alert onClose={() => setError(null)}>{error}</Alert>}
        {notice && (
          <Alert kind="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}

        <div className="tree-toolbar">
          <label className="search-field">
            <span className="visually-hidden">Find someone in the tree</span>
            <Icon name="search" size={20} />
            <input
              className="input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a name, a job or a city"
              autoComplete="off"
            />
          </label>
          <div className="segmented" role="group" aria-label="Tree view">
            <button type="button" aria-pressed={view === "tree"} onClick={() => setView("tree")}>
              <Icon name="tree" size={16} />
              Tree
            </button>
            <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>
              <Icon name="list" size={16} />
              Generations
            </button>
          </div>
          {canEdit && people.length >= 2 && (
            <button type="button" className="btn btn-sm" onClick={() => setLinking(!linking)}>
              <Icon name="link" size={16} />
              Link parent and child
            </button>
          )}
        </div>

        {query.trim() && (
          <p className="muted small" aria-live="polite" style={{ marginTop: -12 }}>
            {hits.size === 0
              ? "Nobody matches that."
              : `${plural(hits.size, "match", "matches")} circled in red.`}
          </p>
        )}

        {canEdit && linking && (
          <Card
            title="Link a parent and a child"
            description="Banyan refuses loops, duplicates and self-links."
            actions={
              <button
                type="button"
                className="icon-btn"
                aria-label="Close"
                onClick={() => setLinking(false)}
              >
                <Icon name="x" size={20} />
              </button>
            }
          >
            <form onSubmit={addEdge} className="form">
              <div className="form-grid">
                <Field label="Parent">
                  <select className="select" name="parentPersonId" required defaultValue="">
                    <option value="" disabled>
                      Select a person…
                    </option>
                    {people.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Child">
                  <select className="select" name="childPersonId" required defaultValue="">
                    <option value="" disabled>
                      Select a person…
                    </option>
                    {people.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? "Linking…" : "Add link"}
                </button>
              </div>
            </form>
          </Card>
        )}

        {layout.generations.length === 0 ? (
          <div className="card">
            <EmptyState
              art="tree"
              title="Start with you"
              action={
                canEdit ? (
                  <Link className="btn btn-primary" to={`/app/families/${familyId}?add=1`}>
                    <Icon name="plus" size={18} />
                    Add a relative
                  </Link>
                ) : null
              }
            >
              {people.length < 2
                ? "Add yourself, then your parents. Two people and one link make a tree."
                : canEdit
                  ? "Link a parent and a child above and the tree draws itself."
                  : "Editors of this family can link parents and children."}
            </EmptyState>
          </div>
        ) : view === "tree" ? (
          <div className="tree-shell">
            <div className="tree-scroll" ref={scrollRef}>
              <div
                className="tree-canvas"
                style={{ width: layout.width, height: layout.height }}
                role="group"
                aria-label="Family tree"
              >
                <svg
                  className={`tree-edges${lineage ? " is-focused" : ""}`}
                  width={layout.width}
                  height={layout.height}
                  aria-hidden="true"
                >
                  {tree.edges.map((edge) => {
                    const parent = positions.get(edge.parentPersonId);
                    const child = positions.get(edge.childPersonId);
                    if (!parent || !child) return null;
                    const x1 = parent.x + NODE_W / 2;
                    const y1 = parent.y + NODE_H;
                    const x2 = child.x + NODE_W / 2;
                    const y2 = child.y;
                    const mid = (y1 + y2) / 2;
                    const isLineage =
                      lineage !== null &&
                      ((lineage.up.has(edge.parentPersonId) &&
                        lineage.up.has(edge.childPersonId)) ||
                        (lineage.down.has(edge.parentPersonId) &&
                          lineage.down.has(edge.childPersonId)));
                    return (
                      <path
                        key={edge.id}
                        className={isLineage ? "is-lineage" : undefined}
                        d={`M${x1} ${y1} C${x1} ${mid}, ${x2} ${mid}, ${x2} ${y2}`}
                      />
                    );
                  })}
                </svg>
                {layout.generations.map((row, rowIndex) => (
                  <div
                    key={row.level}
                    className="gen-band"
                    style={{ top: row.y - V_GAP / 2, height: NODE_H + V_GAP / 2 }}
                  >
                    <span className="gen-label">Generation {rowIndex + 1}</span>
                  </div>
                ))}
                {layout.generations.map((row) => row.people.map((node) => renderNode(node, row.y)))}
              </div>
            </div>
            <div className="tree-legend">
              <span>
                <span className="legend-swatch" aria-hidden="true" />
                Hover or focus a person to trace their line
              </span>
              <span>
                <span className="legend-dot" aria-hidden="true" />
                Open to help
              </span>
              <span>
                <span className="legend-ring" aria-hidden="true" />
                Has died
              </span>
            </div>
          </div>
        ) : (
          <div className="gen-list">
            {layout.generations.map((row, rowIndex) => (
              <section key={row.level}>
                <h2>Generation {rowIndex + 1}</h2>
                <ul className="list card" style={{ overflow: "hidden" }}>
                  {row.people.map(({ person }) => (
                    <li key={person.id}>
                      <Link
                        className="list-item"
                        to={`/app/families/${familyId}/people/${person.id}`}
                      >
                        <Avatar
                          name={person.name}
                          mediaId={person.profileMediaId}
                          deceased={Boolean(person.dateOfDeath)}
                        />
                        <div className="list-item-main">
                          <div className="list-item-title">{person.name}</div>
                          <div className="list-item-meta">
                            {[
                              person.occupation,
                              person.city,
                              (graph.parentsOf.get(person.id) ?? [])
                                .map((id) => nameOf.get(id))
                                .filter(Boolean)
                                .join(" & "),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </div>
                        <span className="chevron">
                          <Icon name="chevronRight" size={18} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        {layout.unconnected.length > 0 && (
          <Card
            title="Not linked yet"
            description="These relatives have no parent or child on record."
          >
            <div className="people-grid">
              {layout.unconnected.map((person) => (
                <Link
                  key={person.id}
                  className="kin"
                  to={`/app/families/${familyId}/people/${person.id}`}
                >
                  <Avatar
                    name={person.name}
                    size="sm"
                    mediaId={person.profileMediaId}
                    deceased={Boolean(person.dateOfDeath)}
                  />
                  <span style={{ minWidth: 0 }}>
                    <span className="kin-name">{person.name}</span>
                    <span className="kin-meta" style={{ display: "block" }}>
                      {person.occupation || lifeSpan(person) || "No details yet"}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
