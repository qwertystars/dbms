import { readFile } from "node:fs/promises";

// Local-only demo seed for the "who does what" slice: a fictional family with
// varied occupations, cities, skills and a few open asks. It refuses to run
// against anything but a local development server, and only ever touches the
// two demo accounts' own family.
const base = process.env.BANYAN_BASE_URL ?? "http://localhost:3000";
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) {
  throw new Error(`Refusing to seed ${base}: this script is for local development only.`);
}

const PASSWORD = "banyan-local-demo-2026";
const dataset = JSON.parse(
  await readFile(new URL("./demo/iyer-network.json", import.meta.url), "utf8"),
);

async function call(session, method, path, body) {
  const response = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Origin: base,
      ...(session.cookie ? { Cookie: session.cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = response.headers.get("set-cookie");
  const match = setCookie?.match(/banyan_session=[^;]+/);
  if (match) session.cookie = match[0];
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

async function signIn(account) {
  const session = { cookie: "" };
  const registered = await call(session, "POST", "/api/auth/password/register", {
    username: account.username,
    password: PASSWORD,
    displayName: account.displayName,
  });
  if (registered.status !== 200 && registered.status !== 201) {
    const login = await call(session, "POST", "/api/auth/password/login", {
      username: account.username,
      password: PASSWORD,
    });
    if (login.status !== 200) {
      throw new Error(`Could not sign in ${account.username}: ${JSON.stringify(login.data)}`);
    }
  }
  const me = await call(session, "GET", "/api/v1/me");
  return { ...session, accountId: me.data.id, username: account.username };
}

function expect(result, label) {
  if (result.status >= 400) throw new Error(`${label} failed: ${JSON.stringify(result.data)}`);
  return result.data;
}

const sessions = {};
for (const account of dataset.accounts) sessions[account.key] = await signIn(account);
const creator = sessions[dataset.accounts[0].key];

const families = expect(await call(creator, "GET", "/api/v1/families"), "list families");
let family = families.families.find((item) => item.family.name === dataset.name)?.family;
if (!family) {
  family = expect(
    await call(creator, "POST", "/api/v1/families", {
      name: dataset.name,
      description: dataset.description,
    }),
    "create family",
  ).family;
}
const familyPath = `/api/v1/families/${family.id}`;

for (const account of dataset.accounts.slice(1)) {
  const session = sessions[account.key];
  const members = expect(await call(creator, "GET", `${familyPath}/members`), "list members");
  if (members.members.some((member) => member.accountId === session.accountId)) continue;
  const invitation = expect(
    await call(creator, "POST", `${familyPath}/invitations`, { role: "EDITOR" }),
    "create invitation",
  );
  expect(
    await call(session, "POST", `/api/v1/invitations/${invitation.token}/accept`, {}),
    "accept invitation",
  );
}

const tree = expect(await call(creator, "GET", `${familyPath}/tree`), "load tree");
const ids = new Map(tree.people.map((person) => [person.name, person.id]));
for (const person of dataset.people) {
  const { key, ...fields } = person;
  let id = ids.get(person.name);
  if (!id) {
    id = expect(await call(creator, "POST", `${familyPath}/people`, fields), `add ${person.name}`)
      .person.id;
    ids.set(person.name, id);
  }
  ids.set(key, id);
}

const existingEdges = new Set(
  tree.edges.map((edge) => `${edge.parentPersonId}:${edge.childPersonId}`),
);
for (const [parentKey, childKey] of dataset.edges) {
  const parentPersonId = ids.get(parentKey);
  const childPersonId = ids.get(childKey);
  if (existingEdges.has(`${parentPersonId}:${childPersonId}`)) continue;
  expect(
    await call(creator, "POST", `${familyPath}/relationships/parent-child`, {
      parentPersonId,
      childPersonId,
    }),
    `link ${parentKey} to ${childKey}`,
  );
}

const posts = expect(await call(creator, "GET", `${familyPath}/posts`), "load posts");
for (const post of dataset.posts ?? []) {
  if (posts.posts.some((existing) => existing.body === post.body)) continue;
  expect(
    await call(sessions[post.author], "POST", `${familyPath}/posts`, { body: post.body }),
    "post",
  );
}

const asks = expect(
  await call(creator, "GET", `${familyPath}/help-requests?status=all`),
  "load asks",
);
const askByTitle = new Map(asks.requests.map((request) => [request.title, request]));
for (const ask of dataset.asks) {
  const author = sessions[ask.author];
  let request = askByTitle.get(ask.title);
  if (!request) {
    request = expect(
      await call(author, "POST", `${familyPath}/help-requests`, {
        title: ask.title,
        details: ask.details ?? null,
        workField: ask.workField ?? null,
        skill: ask.skill ?? null,
        city: ask.city ?? null,
      }),
      `ask "${ask.title}"`,
    ).request;
    for (const reply of ask.replies ?? []) {
      expect(
        await call(
          sessions[reply.author],
          "POST",
          `${familyPath}/help-requests/${request.id}/replies`,
          {
            body: reply.body,
            offer: Boolean(reply.offer),
          },
        ),
        "reply",
      );
    }
  }
  if (ask.status === "RESOLVED" && request.status !== "RESOLVED") {
    expect(
      await call(author, "PATCH", `${familyPath}/help-requests/${request.id}`, {
        status: "RESOLVED",
      }),
      "resolve ask",
    );
  }
}

const directory = expect(await call(creator, "GET", `${familyPath}/directory`), "load directory");
const finalAsks = expect(
  await call(creator, "GET", `${familyPath}/help-requests?status=all`),
  "reload asks",
);
console.log(
  JSON.stringify(
    {
      familyId: family.id,
      directoryUrl: `${base}/app/families/${family.id}/people`,
      livingRelatives: directory.total,
      openToHelp: directory.facets.openToHelp,
      asks: finalAsks.requests.length,
      signIn: { usernames: dataset.accounts.map((a) => a.username), password: PASSWORD },
    },
    null,
    2,
  ),
);
