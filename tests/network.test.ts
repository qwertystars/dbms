import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { and, eq, sql } from "drizzle-orm";
import { db } from "~/lib/db";
import * as schema from "~/db/schema";
import { setup } from "./setup";
import { apiRequest, getTestToken } from "./helpers";

beforeAll(setup);

async function clean() {
  for (const table of [
    schema.helpReplies,
    schema.helpRequests,
    schema.postMedia,
    schema.reactions,
    schema.comments,
    schema.posts,
    schema.parentChildRelationships,
    schema.familyInvitations,
    schema.familyMemberships,
    schema.people,
    schema.auditEvents,
    schema.friendships,
    schema.friendRequests,
    schema.mediaAssets,
    schema.families,
    schema.accounts,
  ]) {
    await db.run(sql`DELETE FROM ${table}`);
  }
}

beforeEach(clean);
// Other test files share this database and do not know about help tables.
afterAll(clean);

async function createFamily(token: string, name = "The Iyers") {
  const { body } = await apiRequest("POST", "/api/v1/families", { name }, token);
  return body.family.id as string;
}

async function join(creatorToken: string, familyId: string, subject: string, role: string) {
  const { body } = await apiRequest(
    "POST",
    `/api/v1/families/${familyId}/invitations`,
    { role },
    creatorToken,
  );
  const token = await getTestToken(subject, subject);
  await apiRequest("POST", `/api/v1/invitations/${body.token}/accept`, {}, token);
  return token;
}

async function addPerson(token: string, familyId: string, person: Record<string, unknown>) {
  const res = await apiRequest("POST", `/api/v1/families/${familyId}/people`, person, token);
  expect(res.status).toBe(201);
  return res.body.person;
}

async function seedFamily() {
  const creator = await getTestToken("creator", "Meena");
  const familyId = await createFamily(creator);
  const editor = await join(creator, familyId, "editor", "EDITOR");
  const viewer = await join(creator, familyId, "viewer", "VIEWER");
  const priya = await addPerson(creator, familyId, {
    name: "Priya Iyer",
    gender: "female",
    occupation: "Engineering manager",
    organization: "Infosys",
    workField: "SOFTWARE",
    city: "Bengaluru",
    skills: ["Hiring", "Cloud"],
    helpTopics: ["Referrals", "Interview prep"],
    openToHelp: true,
    email: "priya@example.com",
    phone: "+91 90000 00001",
  });
  const arun = await addPerson(creator, familyId, {
    name: "Dr. Arun Iyer",
    gender: "male",
    occupation: "Orthopaedic surgeon",
    workField: "MEDICINE",
    city: "Chennai",
    skills: ["Orthopaedics"],
    openToHelp: false,
  });
  const lakshmi = await addPerson(creator, familyId, {
    name: "லட்சுமி Iyer",
    gender: "female",
    dateOfBirth: "1930-01-01",
    dateOfDeath: "2001-05-05",
    occupation: "Teacher",
    workField: "EDUCATION",
    city: "Chennai",
    openToHelp: true,
    email: "old@example.com",
  });
  return { creator, editor, viewer, familyId, priya, arun, lakshmi };
}

describe("Networking profile fields", () => {
  it("stores, normalises and returns the who-does-what fields", async () => {
    const { creator, familyId } = await seedFamily();
    const person = await addPerson(creator, familyId, {
      name: "Kavya",
      gender: "female",
      organization: "  High Court of Madras ",
      workField: "LAW",
      educationDegree: "LLB",
      educationInstitution: "NLSIU",
      skills: ["Property law", "property LAW", "Contracts"],
    });
    expect(person.organization).toBe("High Court of Madras");
    expect(person.skills).toEqual(["Property law", "Contracts"]);
    expect(person.helpTopics).toEqual([]);
    expect(person.openToHelp).toBe(false);

    const updated = await apiRequest(
      "PATCH",
      `/api/v1/families/${familyId}/people/${person.id}`,
      { openToHelp: true, helpTopics: ["House purchase"], city: "" },
      creator,
    );
    expect(updated.status).toBe(200);
    expect(updated.body.person.openToHelp).toBe(true);
    expect(updated.body.person.helpTopics).toEqual(["House purchase"]);
    expect(updated.body.person.city).toBeNull();
    expect(updated.body.person.workField).toBe("LAW");
  });

  it("rejects unknown fields of work, oversized tags and too many tags", async () => {
    const { creator, familyId } = await seedFamily();
    const base = { name: "X", gender: "other" };
    for (const extra of [
      { workField: "ASTROLOGY" },
      { skills: ["x".repeat(41)] },
      { skills: Array.from({ length: 21 }, (_, i) => `skill ${i}`) },
      { openToHelp: "yes" },
    ]) {
      const res = await apiRequest(
        "POST",
        `/api/v1/families/${familyId}/people`,
        { ...base, ...extra },
        creator,
      );
      expect(res.status).toBe(400);
    }
  });

  it("does not let a Viewer edit networking fields", async () => {
    const { viewer, familyId, priya } = await seedFamily();
    const res = await apiRequest(
      "PATCH",
      `/api/v1/families/${familyId}/people/${priya.id}`,
      { openToHelp: false },
      viewer,
    );
    expect(res.status).toBe(403);
  });
});

describe("Family directory", () => {
  it("lists living relatives with facets and supports every filter", async () => {
    const { viewer, familyId } = await seedFamily();
    const url = `/api/v1/families/${familyId}/directory`;

    const all = await apiRequest("GET", url, undefined, viewer);
    expect(all.status).toBe(200);
    expect(all.body.people.map((p: any) => p.name)).toEqual(["Dr. Arun Iyer", "Priya Iyer"]);
    expect(all.body.total).toBe(2);
    expect(all.body.facets.openToHelp).toBe(1);
    expect(all.body.facets.cities.map((c: any) => c.label).sort()).toEqual([
      "Bengaluru",
      "Chennai",
    ]);
    expect(all.body.facets.fields).toEqual(
      expect.arrayContaining([
        { field: "SOFTWARE", count: 1 },
        { field: "MEDICINE", count: 1 },
      ]),
    );

    const names = async (query: string) =>
      (await apiRequest("GET", `${url}?${query}`, undefined, viewer)).body.people.map(
        (p: any) => p.name,
      );
    expect(await names("field=MEDICINE")).toEqual(["Dr. Arun Iyer"]);
    expect(await names("city=chennai")).toEqual(["Dr. Arun Iyer"]);
    expect(await names("skill=referral")).toEqual(["Priya Iyer"]);
    expect(await names("organization=infosys")).toEqual(["Priya Iyer"]);
    expect(await names("openToHelp=true")).toEqual(["Priya Iyer"]);
    expect(await names("q=surgeon%20chennai")).toEqual(["Dr. Arun Iyer"]);
    expect(await names("q=nobody")).toEqual([]);
  });

  it("hides contact details and help offers for people who have died", async () => {
    const { viewer, familyId } = await seedFamily();
    const res = await apiRequest(
      "GET",
      `/api/v1/families/${familyId}/directory?includeDeceased=true`,
      undefined,
      viewer,
    );
    const lakshmi = res.body.people.find((p: any) => p.name === "லட்சுமி Iyer");
    expect(lakshmi).toBeDefined();
    expect(lakshmi.email).toBeNull();
    expect(lakshmi.phone).toBeNull();
    expect(lakshmi.openToHelp).toBe(false);
    const priya = res.body.people.find((p: any) => p.name === "Priya Iyer");
    expect(priya.email).toBe("priya@example.com");
  });

  it("rejects invalid filters", async () => {
    const { viewer, familyId } = await seedFamily();
    const res = await apiRequest(
      "GET",
      `/api/v1/families/${familyId}/directory?field=WIZARDRY`,
      undefined,
      viewer,
    );
    expect(res.status).toBe(400);
  });

  it("is closed to non-members, including friends of members", async () => {
    const { creator, familyId } = await seedFamily();
    const outsider = await getTestToken("outsider", "Outsider");
    const outsiderMe = await apiRequest("GET", "/api/v1/me", undefined, outsider);
    await apiRequest(
      "POST",
      "/api/v1/friends/requests",
      { accountId: outsiderMe.body.id },
      creator,
    );
    const requests = await apiRequest("GET", "/api/v1/friends/requests", undefined, outsider);
    await apiRequest(
      "POST",
      `/api/v1/friends/requests/${requests.body.requests[0].id}/accept`,
      {},
      outsider,
    );
    expect(
      (await apiRequest("GET", "/api/v1/friends", undefined, outsider)).body.friends,
    ).toHaveLength(1);

    const res = await apiRequest(
      "GET",
      `/api/v1/families/${familyId}/directory`,
      undefined,
      outsider,
    );
    expect(res.status).toBe(403);
    const anon = await apiRequest("GET", `/api/v1/families/${familyId}/directory`);
    expect(anon.status).toBe(401);
  });
});

describe("Help requests", () => {
  it("lets any member ask, suggests relevant living relatives, and collects offers", async () => {
    const { viewer, editor, familyId, priya } = await seedFamily();
    const created = await apiRequest(
      "POST",
      `/api/v1/families/${familyId}/help-requests`,
      {
        title: "Need a referral at Infosys",
        details: "Applying for a backend role.",
        workField: "SOFTWARE",
        city: "Bengaluru",
      },
      viewer,
    );
    expect(created.status).toBe(201);
    const request = created.body.request;
    expect(request.status).toBe("OPEN");
    expect(request.author.displayName).toBe("viewer");

    const detail = await apiRequest(
      "GET",
      `/api/v1/families/${familyId}/help-requests/${request.id}`,
      undefined,
      editor,
    );
    expect(detail.status).toBe(200);
    expect(detail.body.suggestions[0].id).toBe(priya.id);
    expect(detail.body.suggestions[0].matchedOn).toEqual(
      expect.arrayContaining(["field", "city", "organization", "open"]),
    );
    // Someone who has died is never suggested.
    expect(detail.body.suggestions.map((s: any) => s.name)).not.toContain("லட்சுமி Iyer");
    expect(detail.body.canManage).toBe(false);

    const reply = await apiRequest(
      "POST",
      `/api/v1/families/${familyId}/help-requests/${request.id}/replies`,
      { body: "I'll ask Priya to call you.", offer: true },
      editor,
    );
    expect(reply.status).toBe(201);
    expect(reply.body.reply.isOffer).toBe(true);

    const list = await apiRequest(
      "GET",
      `/api/v1/families/${familyId}/help-requests`,
      undefined,
      viewer,
    );
    expect(list.body.requests).toHaveLength(1);
    expect(list.body.requests[0].replyCount).toBe(1);
    expect(list.body.requests[0].offerCount).toBe(1);
  });

  it("only the asker can edit or resolve; resolving is audited and closes replies", async () => {
    const { viewer, creator, editor, familyId } = await seedFamily();
    const { body } = await apiRequest(
      "POST",
      `/api/v1/families/${familyId}/help-requests`,
      { title: "Anyone know a good orthopaedic surgeon in Chennai?", city: "Chennai" },
      viewer,
    );
    const path = `/api/v1/families/${familyId}/help-requests/${body.request.id}`;

    for (const token of [creator, editor]) {
      const res = await apiRequest("PATCH", path, { status: "RESOLVED" }, token);
      expect(res.status).toBe(403);
    }

    const resolved = await apiRequest("PATCH", path, { status: "RESOLVED" }, viewer);
    expect(resolved.status).toBe(200);
    expect(resolved.body.request.status).toBe("RESOLVED");
    expect(resolved.body.request.resolvedAt).not.toBeNull();

    const audit = await db
      .select()
      .from(schema.auditEvents)
      .where(
        and(
          eq(schema.auditEvents.targetId, body.request.id),
          eq(schema.auditEvents.action, "HELP_REQUEST_RESOLVED"),
        ),
      );
    expect(audit).toHaveLength(1);

    const late = await apiRequest("POST", `${path}/replies`, { body: "Try Dr. Arun" }, editor);
    expect(late.status).toBe(409);

    const open = await apiRequest(
      "GET",
      `/api/v1/families/${familyId}/help-requests?status=open`,
      undefined,
      viewer,
    );
    expect(open.body.requests).toHaveLength(0);
    const reopened = await apiRequest("PATCH", path, { status: "OPEN" }, viewer);
    expect(reopened.body.request.status).toBe("OPEN");
    expect(reopened.body.request.resolvedAt).toBeNull();
  });

  it("validates request and reply bodies", async () => {
    const { viewer, familyId } = await seedFamily();
    const url = `/api/v1/families/${familyId}/help-requests`;
    expect((await apiRequest("POST", url, { title: "x" }, viewer)).status).toBe(400);
    expect(
      (await apiRequest("POST", url, { title: "Valid title", workField: "MAGIC" }, viewer)).status,
    ).toBe(400);
    const { body } = await apiRequest("POST", url, { title: "Valid title" }, viewer);
    expect((await apiRequest("PATCH", `${url}/${body.request.id}`, {}, viewer)).status).toBe(400);
    expect(
      (await apiRequest("POST", `${url}/${body.request.id}/replies`, { body: "  " }, viewer))
        .status,
    ).toBe(400);
  });

  it("keeps requests inside the family: outsiders get 403 and foreign ids 404", async () => {
    const { viewer, familyId } = await seedFamily();
    const { body } = await apiRequest(
      "POST",
      `/api/v1/families/${familyId}/help-requests`,
      { title: "Help with a visa appointment" },
      viewer,
    );
    const requestPath = `/api/v1/families/${familyId}/help-requests/${body.request.id}`;

    const outsider = await getTestToken("outsider", "Outsider");
    expect((await apiRequest("GET", requestPath, undefined, outsider)).status).toBe(403);
    expect(
      (await apiRequest("GET", `/api/v1/families/${familyId}/help-requests`, undefined, outsider))
        .status,
    ).toBe(403);
    expect(
      (
        await apiRequest(
          "POST",
          `/api/v1/families/${familyId}/help-requests`,
          { title: "Sneaky request" },
          outsider,
        )
      ).status,
    ).toBe(403);
    expect(
      (await apiRequest("POST", `${requestPath}/replies`, { body: "hi" }, outsider)).status,
    ).toBe(403);
    expect((await apiRequest("DELETE", requestPath, undefined, outsider)).status).toBe(403);

    // The outsider's own family cannot be used to reach another family's request.
    const otherFamily = await createFamily(outsider, "Other family");
    const crossed = await apiRequest(
      "GET",
      `/api/v1/families/${otherFamily}/help-requests/${body.request.id}`,
      undefined,
      outsider,
    );
    expect(crossed.status).toBe(404);

    const dashboard = await apiRequest("GET", "/api/v1/help-requests/open", undefined, outsider);
    expect(dashboard.body.requests).toHaveLength(0);
    const mine = await apiRequest("GET", "/api/v1/help-requests/open", undefined, viewer);
    expect(mine.body.requests).toHaveLength(1);
    expect(mine.body.requests[0].familyName).toBe("The Iyers");
  });

  it("removed members lose access to the family's requests", async () => {
    const { creator, viewer, familyId } = await seedFamily();
    const members = await apiRequest(
      "GET",
      `/api/v1/families/${familyId}/members`,
      undefined,
      creator,
    );
    const viewerMembership = members.body.members.find((m: any) => m.role === "VIEWER");
    await apiRequest(
      "DELETE",
      `/api/v1/families/${familyId}/members/${viewerMembership.id}`,
      undefined,
      creator,
    );
    const res = await apiRequest(
      "GET",
      `/api/v1/families/${familyId}/help-requests`,
      undefined,
      viewer,
    );
    expect(res.status).toBe(403);
  });

  it("deletes are limited to the author or the Creator, and moderation is audited", async () => {
    const { viewer, editor, creator, familyId } = await seedFamily();
    const url = `/api/v1/families/${familyId}/help-requests`;
    const { body } = await apiRequest("POST", url, { title: "Help buying a flat" }, viewer);
    const reply = await apiRequest(
      "POST",
      `${url}/${body.request.id}/replies`,
      { body: "Call my builder friend" },
      editor,
    );
    const replyPath = `/api/v1/families/${familyId}/help-replies/${reply.body.reply.id}`;

    expect((await apiRequest("DELETE", replyPath, undefined, viewer)).status).toBe(403);
    expect(
      (await apiRequest("DELETE", `${url}/${body.request.id}`, undefined, editor)).status,
    ).toBe(403);

    expect((await apiRequest("DELETE", replyPath, undefined, creator)).status).toBe(200);
    expect(
      (await apiRequest("DELETE", `${url}/${body.request.id}`, undefined, creator)).status,
    ).toBe(200);
    expect((await apiRequest("GET", `${url}/${body.request.id}`, undefined, viewer)).status).toBe(
      404,
    );

    const actions = (
      await db.select().from(schema.auditEvents).where(eq(schema.auditEvents.familyId, familyId))
    ).map((e) => [e.action, (e.summary as any).moderated]);
    expect(actions).toEqual(
      expect.arrayContaining([
        ["HELP_REPLY_DELETED", true],
        ["HELP_REQUEST_DELETED", true],
      ]),
    );
  });
});
