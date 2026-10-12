import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "~/lib/db";
import {
  accounts,
  auditEvents,
  families,
  familyMemberships,
  helpReplies,
  helpRequests,
  people,
  type HelpRequestStatus,
  type WorkField,
} from "~/db/schema";
import { Errors } from "~/lib/errors";
import type { Account } from "~/lib/context";
import { auditValues } from "~/modules/audit/service";
import { assertCanViewFamily, type Membership } from "~/modules/auth/policy";

// "Who does what": the family directory and help requests. Everything here is
// scoped to one family and requires an active membership in it. Friendship
// never grants access (INV-AUTHZ-02).

type PersonRow = typeof people.$inferSelect;

export interface DirectoryFilters {
  q?: string;
  field?: WorkField;
  skill?: string;
  city?: string;
  organization?: string;
  openToHelp?: boolean;
  includeDeceased?: boolean;
}

const norm = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();

function isLiving(person: PersonRow) {
  return !person.dateOfDeath;
}

/** Public directory shape. Contact details are only shared for living people. */
export function toDirectoryEntry(person: PersonRow) {
  const living = isLiving(person);
  return {
    id: person.id,
    name: person.name,
    gender: person.gender,
    dateOfBirth: person.dateOfBirth,
    dateOfDeath: person.dateOfDeath,
    profileMediaId: person.profileMediaId,
    occupation: person.occupation,
    organization: person.organization,
    workField: person.workField,
    city: person.city,
    educationDegree: person.educationDegree,
    educationInstitution: person.educationInstitution,
    skills: person.skills ?? [],
    helpTopics: person.helpTopics ?? [],
    openToHelp: living && person.openToHelp,
    email: living ? person.email : null,
    phone: living ? person.phone : null,
  };
}

export type DirectoryEntry = ReturnType<typeof toDirectoryEntry>;

function matchesText(person: PersonRow, q: string) {
  const haystack = [
    person.name,
    person.occupation,
    person.organization,
    person.city,
    person.educationDegree,
    person.educationInstitution,
    ...(person.skills ?? []),
    ...(person.helpTopics ?? []),
  ]
    .map(norm)
    .join(" \u0000 ");
  return q
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => haystack.includes(term));
}

function countBy(values: string[]) {
  const counts = new Map<string, { label: string; count: number }>();
  for (const value of values) {
    const label = value.trim();
    if (!label) continue;
    const key = label.toLowerCase();
    const entry = counts.get(key);
    if (entry) entry.count += 1;
    else counts.set(key, { label, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

async function livePeople(familyId: string) {
  return await db
    .select()
    .from(people)
    .where(and(eq(people.familyId, familyId), isNull(people.deletedAt)));
}

export async function getDirectory(account: Account, familyId: string, filters: DirectoryFilters) {
  await assertCanViewFamily(account, familyId);
  const all = await livePeople(familyId);
  const pool = filters.includeDeceased ? all : all.filter(isLiving);

  const q = norm(filters.q);
  const skill = norm(filters.skill);
  const city = norm(filters.city);
  const organization = norm(filters.organization);
  const matches = pool.filter((person) => {
    if (filters.field && person.workField !== filters.field) return false;
    if (filters.openToHelp && !(isLiving(person) && person.openToHelp)) return false;
    if (city && !norm(person.city).includes(city)) return false;
    if (organization && !norm(person.organization).includes(organization)) return false;
    if (
      skill &&
      ![...(person.skills ?? []), ...(person.helpTopics ?? [])].some((tag) =>
        norm(tag).includes(skill),
      )
    ) {
      return false;
    }
    if (q && !matchesText(person, q)) return false;
    return true;
  });

  matches.sort((a, b) => a.name.localeCompare(b.name));
  const living = all.filter(isLiving);
  return {
    people: matches.map(toDirectoryEntry),
    total: pool.length,
    facets: {
      fields: countBy(living.map((p) => p.workField ?? "")).map(({ label, count }) => ({
        field: label as WorkField,
        count,
      })),
      cities: countBy(living.map((p) => p.city ?? "")),
      organizations: countBy(living.map((p) => p.organization ?? "")),
      skills: countBy(living.flatMap((p) => [...(p.skills ?? []), ...(p.helpTopics ?? [])])).slice(
        0,
        40,
      ),
      openToHelp: living.filter((p) => p.openToHelp).length,
    },
  };
}

export interface HelpRequestInput {
  title: string;
  details?: string | null;
  workField?: WorkField | null;
  skill?: string | null;
  city?: string | null;
}

type HelpRequestRow = typeof helpRequests.$inferSelect;

const STOP_WORDS = new Set([
  "anyone",
  "someone",
  "need",
  "needs",
  "help",
  "with",
  "know",
  "good",
  "about",
  "from",
  "that",
  "this",
  "have",
  "could",
  "would",
  "please",
  "looking",
  "for",
  "the",
  "and",
]);

function keywords(text: string) {
  return [
    ...new Set(
      norm(text)
        .split(/[^\p{L}\p{N}]+/u)
        .filter((word) => word.length >= 4 && !STOP_WORDS.has(word)),
    ),
  ];
}

/**
 * Ranks living relatives who look able to help. Pure presentation: nothing is
 * stored, and the result never leaves the family.
 */
export function suggestHelpers(request: HelpRequestRow, candidates: PersonRow[], limit = 6) {
  const text = `${request.title} ${request.details ?? ""}`;
  const words = keywords(text);
  const lowered = norm(text);
  const skill = norm(request.skill);
  const city = norm(request.city);

  const scored = candidates.filter(isLiving).map((person) => {
    let score = 0;
    const reasons: string[] = [];
    const tags = [...(person.skills ?? []), ...(person.helpTopics ?? [])];

    if (request.workField && person.workField === request.workField) {
      score += 3;
      reasons.push("field");
    }
    if (skill && tags.some((tag) => norm(tag).includes(skill) || skill.includes(norm(tag)))) {
      score += 3;
      reasons.push("skill");
    }
    if (
      city &&
      norm(person.city) &&
      (norm(person.city).includes(city) || city.includes(norm(person.city)))
    ) {
      score += 2;
      reasons.push("city");
    }
    const org = norm(person.organization);
    if (org.length >= 3 && lowered.includes(org)) {
      score += 3;
      reasons.push("organization");
    }
    const profileWords = new Set(
      keywords([person.occupation, ...tags, person.educationDegree].filter(Boolean).join(" ")),
    );
    const overlap = words.filter((word) =>
      [...profileWords].some((p) => p.startsWith(word) || word.startsWith(p)),
    ).length;
    if (overlap > 0) {
      score += Math.min(overlap, 3);
      reasons.push("keywords");
    }
    if (score > 0 && person.openToHelp) {
      score += 1;
      reasons.push("open");
    }
    return { person, score, reasons };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.person.name.localeCompare(b.person.name))
    .slice(0, limit)
    .map((s) => ({ ...toDirectoryEntry(s.person), matchedOn: s.reasons }));
}

async function authorNames(ids: string[]) {
  if (ids.length === 0) return new Map<string, string>();
  const rows = await db
    .select({ id: accounts.id, displayName: accounts.displayName })
    .from(accounts)
    .where(inArray(accounts.id, ids));
  return new Map(rows.map((r) => [r.id, r.displayName]));
}

async function replyCounts(requestIds: string[]) {
  if (requestIds.length === 0) return new Map<string, { replies: number; offers: number }>();
  const rows = await db
    .select({
      requestId: helpReplies.helpRequestId,
      replies: sql<number>`count(*)`,
      offers: sql<number>`sum(case when ${helpReplies.isOffer} then 1 else 0 end)`,
    })
    .from(helpReplies)
    .where(and(inArray(helpReplies.helpRequestId, requestIds), isNull(helpReplies.deletedAt)))
    .groupBy(helpReplies.helpRequestId);
  return new Map(
    rows.map((r) => [r.requestId, { replies: Number(r.replies), offers: Number(r.offers ?? 0) }]),
  );
}

async function decorate(rows: HelpRequestRow[], familyNames?: Map<string, string>) {
  const [names, counts] = await Promise.all([
    authorNames([...new Set(rows.map((r) => r.authorAccountId))]),
    replyCounts(rows.map((r) => r.id)),
  ]);
  return rows.map((row) => ({
    ...row,
    author: names.has(row.authorAccountId)
      ? { id: row.authorAccountId, displayName: names.get(row.authorAccountId)! }
      : null,
    replyCount: counts.get(row.id)?.replies ?? 0,
    offerCount: counts.get(row.id)?.offers ?? 0,
    ...(familyNames ? { familyName: familyNames.get(row.familyId) ?? "" } : {}),
  }));
}

export async function createHelpRequest(
  account: Account,
  familyId: string,
  input: HelpRequestInput,
) {
  // Any active member, including Viewers, may ask the family for help.
  await assertCanViewFamily(account, familyId);
  const now = new Date();
  const row: HelpRequestRow = {
    id: nanoid(),
    familyId,
    authorAccountId: account.id,
    title: input.title,
    details: input.details || null,
    workField: input.workField ?? null,
    skill: input.skill || null,
    city: input.city || null,
    status: "OPEN",
    createdAt: now,
    updatedAt: now,
    resolvedAt: null,
    deletedAt: null,
  };
  await db.insert(helpRequests).values(row);
  return (await decorate([row]))[0];
}

export async function listHelpRequests(
  account: Account,
  familyId: string,
  status: "open" | "resolved" | "all",
  limit: number,
) {
  await assertCanViewFamily(account, familyId);
  const base = and(eq(helpRequests.familyId, familyId), isNull(helpRequests.deletedAt));
  const condition =
    status === "all"
      ? base
      : and(base, eq(helpRequests.status, status === "open" ? "OPEN" : "RESOLVED"));
  const rows = await db
    .select()
    .from(helpRequests)
    .where(condition)
    .orderBy(desc(helpRequests.createdAt), desc(helpRequests.id))
    .limit(limit);
  return await decorate(rows);
}

export async function listOpenHelpRequestsForAccount(account: Account, limit: number) {
  const memberships = await db
    .select({ familyId: familyMemberships.familyId, name: families.name })
    .from(familyMemberships)
    .innerJoin(families, eq(families.id, familyMemberships.familyId))
    .where(
      and(
        eq(familyMemberships.accountId, account.id),
        isNull(familyMemberships.removedAt),
        isNull(families.deletedAt),
      ),
    );
  if (memberships.length === 0) return [];
  const familyNames = new Map(memberships.map((m) => [m.familyId, m.name]));
  const rows = await db
    .select()
    .from(helpRequests)
    .where(
      and(
        inArray(helpRequests.familyId, [...familyNames.keys()]),
        eq(helpRequests.status, "OPEN"),
        isNull(helpRequests.deletedAt),
      ),
    )
    .orderBy(desc(helpRequests.createdAt), desc(helpRequests.id))
    .limit(limit);
  return await decorate(rows, familyNames);
}

async function findRequest(familyId: string, requestId: string) {
  const row = await db.query.helpRequests.findFirst({
    where: and(
      eq(helpRequests.id, requestId),
      eq(helpRequests.familyId, familyId),
      isNull(helpRequests.deletedAt),
    ),
  });
  if (!row) throw Errors.NOT_FOUND("This request no longer exists.");
  return row;
}

export async function getHelpRequest(account: Account, familyId: string, requestId: string) {
  const membership = await assertCanViewFamily(account, familyId);
  const row = await findRequest(familyId, requestId);
  const [decorated] = await decorate([row]);

  const replyRows = await db
    .select()
    .from(helpReplies)
    .where(and(eq(helpReplies.helpRequestId, requestId), isNull(helpReplies.deletedAt)))
    .orderBy(helpReplies.createdAt, helpReplies.id);
  const names = await authorNames([...new Set(replyRows.map((r) => r.authorAccountId))]);
  const replies = replyRows.map((reply) => ({
    ...reply,
    author: names.has(reply.authorAccountId)
      ? { id: reply.authorAccountId, displayName: names.get(reply.authorAccountId)! }
      : null,
  }));

  // The asker's own linked profile is not a useful suggestion.
  const askerPerson = await askerPersonId(row);
  const candidates = (await livePeople(familyId)).filter((p) => p.id !== askerPerson);
  return {
    request: decorated,
    replies,
    suggestions: suggestHelpers(row, candidates),
    canManage: row.authorAccountId === account.id,
    canModerate: row.authorAccountId === account.id || membership.role === "CREATOR",
  };
}

async function askerPersonId(row: HelpRequestRow) {
  const link = await db.query.familyMemberships.findFirst({
    where: and(
      eq(familyMemberships.familyId, row.familyId),
      eq(familyMemberships.accountId, row.authorAccountId),
      isNull(familyMemberships.removedAt),
    ),
  });
  return link?.personId ?? null;
}

export async function updateHelpRequest(
  account: Account,
  familyId: string,
  requestId: string,
  input: Partial<HelpRequestInput> & { status?: HelpRequestStatus },
) {
  await assertCanViewFamily(account, familyId);
  const row = await findRequest(familyId, requestId);
  // Only the asker may edit, resolve or reopen their own request.
  if (row.authorAccountId !== account.id) {
    throw Errors.FORBIDDEN("Only the person who asked can change this request.");
  }
  const now = new Date();
  const values: Partial<HelpRequestRow> = { updatedAt: now };
  if (input.title !== undefined) values.title = input.title;
  if (input.details !== undefined) values.details = input.details || null;
  if (input.workField !== undefined) values.workField = input.workField ?? null;
  if (input.skill !== undefined) values.skill = input.skill || null;
  if (input.city !== undefined) values.city = input.city || null;
  const statusChanged = input.status !== undefined && input.status !== row.status;
  if (statusChanged) {
    values.status = input.status;
    values.resolvedAt = input.status === "RESOLVED" ? now : null;
  }

  const update = db.update(helpRequests).set(values).where(eq(helpRequests.id, requestId));
  if (statusChanged) {
    await db.batch([
      update,
      db.insert(auditEvents).values(
        auditValues({
          actorAccountId: account.id,
          familyId,
          action: input.status === "RESOLVED" ? "HELP_REQUEST_RESOLVED" : "HELP_REQUEST_REOPENED",
          targetType: "HelpRequest",
          targetId: requestId,
          summary: {},
        }),
      ),
    ]);
  } else {
    await update;
  }
  return (await decorate([await findRequest(familyId, requestId)]))[0];
}

export async function deleteHelpRequest(account: Account, familyId: string, requestId: string) {
  const membership = await assertCanViewFamily(account, familyId);
  const row = await findRequest(familyId, requestId);
  assertAuthorOrCreator(row.authorAccountId, account, membership);
  const now = new Date();
  await db.batch([
    db
      .update(helpRequests)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(helpRequests.id, requestId)),
    db.insert(auditEvents).values(
      auditValues({
        actorAccountId: account.id,
        familyId,
        action: "HELP_REQUEST_DELETED",
        targetType: "HelpRequest",
        targetId: requestId,
        summary: { moderated: row.authorAccountId !== account.id },
      }),
    ),
  ]);
  return { deleted: true };
}

export async function createHelpReply(
  account: Account,
  familyId: string,
  requestId: string,
  input: { body: string; offer: boolean },
) {
  await assertCanViewFamily(account, familyId);
  const row = await findRequest(familyId, requestId);
  if (row.status !== "OPEN") throw Errors.CONFLICT("This request has been resolved.");
  const reply = {
    id: nanoid(),
    helpRequestId: requestId,
    authorAccountId: account.id,
    body: input.body,
    isOffer: input.offer,
    createdAt: new Date(),
    deletedAt: null,
  };
  await db.insert(helpReplies).values(reply);
  return { ...reply, author: { id: account.id, displayName: account.displayName } };
}

export async function deleteHelpReply(account: Account, familyId: string, replyId: string) {
  const membership = await assertCanViewFamily(account, familyId);
  const reply = await db.query.helpReplies.findFirst({
    where: and(eq(helpReplies.id, replyId), isNull(helpReplies.deletedAt)),
  });
  // A reply is reachable only through a live request in this family.
  if (!reply) throw Errors.NOT_FOUND();
  await findRequest(familyId, reply.helpRequestId);
  assertAuthorOrCreator(reply.authorAccountId, account, membership);
  await db.batch([
    db.update(helpReplies).set({ deletedAt: new Date() }).where(eq(helpReplies.id, replyId)),
    db.insert(auditEvents).values(
      auditValues({
        actorAccountId: account.id,
        familyId,
        action: "HELP_REPLY_DELETED",
        targetType: "HelpReply",
        targetId: replyId,
        summary: { moderated: reply.authorAccountId !== account.id },
      }),
    ),
  ]);
  return { deleted: true };
}

function assertAuthorOrCreator(authorId: string, account: Account, membership: Membership) {
  if (authorId !== account.id && membership.role !== "CREATOR") throw Errors.FORBIDDEN();
}
