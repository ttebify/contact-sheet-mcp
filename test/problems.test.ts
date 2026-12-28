import assert from "node:assert/strict";
import { test } from "node:test";
import { connect, fakeFetch, json, openverseItem, openverseSite, photo } from "./helpers.ts";

const find = { queries: ["x"], orientation: "portrait" };
const isLogin = (url: URL) => url.pathname.endsWith("/auth_tokens/token/");
const account = { OPENVERSE_CLIENT_ID: "id", OPENVERSE_CLIENT_SECRET: "secret" };
const keys = {
  pixabay: { PIXABAY_API_KEY: "PIXKEY123" },
  unsplash: { UNSPLASH_ACCESS_KEY: "UNSKEY456" },
  pexels: { PEXELS_API_KEY: "PEXKEY789" },
};

/** What the agent reads when every request gets the same reply. */
async function reply(env: Record<string, string>, make: (url: URL) => Response) {
  const { call } = await connect({ ...fakeFetch(make), env });
  const result = await call("find_photos", find);
  assert.equal(result.isError, true);
  return result.text;
}

test("a refused key says where the right one is, and that a restart is needed", async () => {
  // These are the sites' real replies to a wrong key.
  const cases = [
    [
      keys.pixabay,
      () => new Response("[ERROR 400] Invalid or missing API key (https://pixabay.com/api/docs/).", { status: 400 }),
      /PIXABAY_API_KEY.*pixabay\.com\/api\/docs/,
    ],
    [
      keys.unsplash,
      () => json({ errors: ["OAuth error: The access token is invalid"] }, { status: 401 }),
      /UNSPLASH_ACCESS_KEY.*unsplash\.com\/oauth\/applications.*not the Secret Key/,
    ],
    [
      keys.pexels,
      () => json({ status: 401, code: "Unauthorized", message: "Invalid API key" }, { status: 401 }),
      /PEXELS_API_KEY.*pexels\.com\/api/,
    ],
    [
      account,
      () => json({ error: "invalid_client" }, { status: 401 }),
      /OPENVERSE_CLIENT_ID and OPENVERSE_CLIENT_SECRET/,
    ],
  ] as const;
  for (const [env, make, expected] of cases) {
    const text = await reply(env, make);
    assert.match(text, /^Tell the user:\n- /);
    assert.match(text, expected);
    assert.match(text, /MCP settings, then restart the agent/);
  }
});

test("a reached limit says when to try again", async () => {
  const limited =
    (headers: Record<string, string> = {}) =>
    () =>
      new Response("", { status: 429, headers });
  assert.match(await reply(keys.pixabay, limited({ "x-ratelimit-reset": "42" })), /Try again in a minute\./);
  assert.match(await reply(keys.pixabay, limited()), /Try again in a minute\./);
  assert.match(await reply({}, limited({ "retry-after": "1500" })), /Try again in 25 minutes\./);
  assert.match(await reply({}, limited({ "retry-after": "20000" })), /Try again in about 6 hours\./);
  assert.match(await reply({}, limited()), /Try again tomorrow\..*free Pixabay or Unsplash key/);
  assert.match(await reply(keys.unsplash, limited()), /within the hour/);
  assert.match(await reply(keys.pexels, limited()), /20,000 a month/);
  // A date, or anything else that isn't a number of seconds, is ignored.
  for (const value of ["1798478003", "-5", "Mon, 28 Dec 2026 17:13:22 GMT"])
    assert.match(await reply({}, limited({ "retry-after": value })), /Try again tomorrow\./);
  const verify = await reply(account, (url) =>
    isLogin(url) ? json({ access_token: "TOKEN123", expires_in: 36000 }) : limited()(),
  );
  assert.match(verify, /click the link Openverse emailed/);
});

test("a site having problems isn't blamed on the user's keys", async () => {
  const down = () => new Response("", { status: 503 });
  for (const env of [{}, account, ...Object.values(keys)]) {
    const text = await reply(env, down);
    assert.match(text, /having problems \(error 503\)/);
    assert.doesNotMatch(text, /didn't accept|restart/);
  }
  const busy = await reply(account, () => new Response("", { status: 429 }));
  assert.match(busy, /limit is reached/);
  assert.doesNotMatch(busy, /didn't accept/);
});

test("an Openverse login that ends early is replaced on the next search", async () => {
  const site = await openverseSite();
  let logins = 0;
  const { call } = await connect({
    ...fakeFetch((url, { headers }) => {
      if (isLogin(url)) return json({ access_token: `TOKEN${++logins}`, expires_in: 36000 });
      return headers.get("authorization") === "Bearer TOKEN1" ? new Response("", { status: 401 }) : site(url);
    }),
    env: account,
  });
  assert.match((await call("find_photos", find)).text, /Search again/);
  assert.equal((await call("find_photos", find)).isError, false);
  assert.equal(logins, 2);
});

test("problems come before the photos, where they aren't missed", async () => {
  const site = await openverseSite();
  const { call } = await connect({
    ...fakeFetch((url) =>
      url.hostname === "api.unsplash.com" ? json({ errors: ["OAuth error"] }, { status: 401 }) : site(url),
    ),
    env: keys.unsplash,
  });
  const { text, isError } = await call("find_photos", { ...find, sources: ["unsplash", "openverse"] });
  assert.equal(isError, false);
  assert.match(text, /^Tell the user:\n- Unsplash didn't accept[^\n]*\n\n"x"[^\n]*\nA1 /);
});

test("a key that was never filled in is mentioned once, and again if that source is asked for", async () => {
  const { call } = await connect({
    ...fakeFetch(await openverseSite()),
    env: { PIXABAY_API_KEY: `$\{PIXABAY_API_KEY}` },
  });
  const expected = /^Tell the user:\n- Pixabay isn't being searched, because PIXABAY_API_KEY still holds a placeholder/;
  assert.match((await call("find_photos", find)).text, expected);
  assert.doesNotMatch((await call("find_photos", find)).text, /Tell the user/);
  assert.match((await call("find_photos", { ...find, sources: ["pixabay", "openverse"] })).text, expected);
  assert.match((await call("find_photos", { ...find, sources: ["pixabay"] })).text, /PIXABAY_API_KEY still holds/);
});

test("half of an Openverse account is noticed", async () => {
  const { call } = await connect({ ...fakeFetch(await openverseSite()), env: { OPENVERSE_CLIENT_ID: "id" } });
  assert.match(
    (await call("find_photos", find)).text,
    /without the account, because OPENVERSE_CLIENT_SECRET is missing/,
  );
  assert.doesNotMatch((await call("find_photos", find)).text, /OPENVERSE_CLIENT_SECRET/);
  assert.match((await call("find_photos", { ...find, sources: ["openverse"] })).text, /OPENVERSE_CLIENT_SECRET/);
});

test("when no photo loads, it stops after one round instead of trying them all", async () => {
  const site = await openverseSite(Array.from({ length: 80 }, (_, i) => openverseItem(i + 1)));
  let tried = 0;
  const { call } = await connect(
    fakeFetch((url) => {
      if (!url.pathname.endsWith("/thumb/")) return site(url);
      tried++;
      return undefined;
    }),
  );
  const { text, isError } = await call("find_photos", { ...find, sheets: 1 });
  assert.equal(isError, true);
  assert.match(text, /none could be loaded/);
  assert.equal(tried, 24);
});

test("nothing extra is said when all is well, or when a key was simply never set", async () => {
  for (const env of [{}, { PIXABAY_API_KEY: "" }]) {
    const { call } = await connect({ ...fakeFetch(await openverseSite()), env });
    assert.doesNotMatch((await call("find_photos", find)).text, /Tell the user|_KEY|restart/);
  }
});

test("photos that can't load are kept for another try, not reported as the end", async () => {
  const site = await openverseSite(Array.from({ length: 40 }, (_, i) => openverseItem(i + 1)));
  let down = false;
  const { call } = await connect(
    fakeFetch((url) => (down && url.pathname.endsWith("/thumb/") ? undefined : site(url))),
  );
  const names = (text: string) => [...text.matchAll(/Creator (\d+) /g)].map((m) => Number(m[1]));
  const first = names((await call("find_photos", { ...find, sheets: 1 })).text);
  down = true;
  const broken = await call("more_photos", { sheet: "A" });
  assert.equal(broken.isError, true);
  assert.match(broken.text, /none could be loaded[\s\S]*Couldn't reach api\.openverse\.org.*firewall/);
  assert.doesNotMatch(broken.text, /everything/);
  down = false;
  const rest = names((await call("more_photos", { sheet: "A" })).text);
  assert.deepEqual(
    [...first, ...rest],
    Array.from({ length: 40 }, (_, i) => i + 1),
  );
});

test("an agent that can't see photos is told to say so, and has page links to give", async () => {
  const image = new Uint8Array(await photo());
  const site = await openverseSite();
  const { call, client } = await connect(
    fakeFetch((url) => (url.pathname.endsWith("/thumb/") ? new Response(image) : site(url))),
  );
  assert.match(
    client.getInstructions()!,
    /can't see the pictures[\s\S]*doesn't accept images[\s\S]*page links from get_photos/,
  );
  await call("find_photos", find);
  const { text } = await call("get_photos", { photos: ["A1", "A2", "A3", "A4", "A5", "A6"] });
  assert.equal(text.match(/^Page: https:\/\/www\.flickr\.com\/photos\/x\/\d+$/gm)?.length, 6);
});

/** Search phrases "a" and "b" find photos numbered from 101 and 201. `broken` says which of them can't load. */
async function twoPhrases(found: { a: number; b: number }, broken: (n: number) => boolean = () => false) {
  const site = await openverseSite();
  return connect(
    fakeFetch((url) => {
      const query = url.searchParams.get("q") as "a" | "b" | null;
      if (query)
        return json({
          results: Array.from({ length: found[query] }, (_, i) => openverseItem((query === "a" ? 101 : 201) + i)),
        });
      const n = Number(/(\d{12})\/thumb/.exec(url.pathname)?.[1]);
      return broken(n) ? new Response("", { status: 500 }) : site(url);
    }),
  );
}
const both = { queries: ["a", "b"], orientation: "portrait" };
const shown = (text: string) => [...text.matchAll(/Creator (\d+) /g)].map((m) => Number(m[1]));

test("a phrase whose photos were all shown isn't reported as finding nothing", async () => {
  const { call } = await twoPhrases({ a: 12, b: 20 });
  await call("find_photos", both);
  const { text } = await call("more_photos", { sheet: "A" });
  assert.match(text, /^"a": all its photos have been shown$/m);
  assert.doesNotMatch(text, /nothing found/);
});

test("a phrase that really finds nothing still says so", async () => {
  const { call } = await twoPhrases({ a: 5, b: 0 });
  assert.match((await call("find_photos", both)).text, /^"b": nothing found$/m);
});

test("a phrase whose photos didn't load says that, and they get another try", async () => {
  let down = true;
  const { call } = await twoPhrases({ a: 10, b: 10 }, (n) => down && n > 200);
  const first = await call("find_photos", both);
  assert.match(first.text, /^"b": photos were found, but couldn't be loaded \(10 more waiting\)$/m);
  down = false;
  assert.deepEqual(
    shown((await call("more_photos", { sheet: "A" })).text),
    Array.from({ length: 10 }, (_, i) => 201 + i),
  );
  assert.match((await call("more_photos", { sheet: "A" })).text, /everything these searches found\./);
});

test("photos that never load are given up on, and counted at the end", async () => {
  const { call } = await twoPhrases({ a: 10, b: 10 }, (n) => n > 200);
  await call("find_photos", both);
  for (let i = 0; i < 2; i++) {
    const { text, isError } = await call("more_photos", { sheet: "A" });
    assert.equal(isError, false);
    assert.match(text, /everything these searches found, apart from 10 photos that couldn't be loaded/);
  }
});

test("a phrase that couldn't be searched isn't reported as finding nothing", async () => {
  const site = await openverseSite();
  const { call } = await connect(
    fakeFetch((url) => (url.searchParams.get("q") === "b" ? new Response("", { status: 429 }) : site(url))),
  );
  const { text } = await call("find_photos", both);
  assert.match(text, /^Tell the user:\n- Openverse's limit/);
  assert.match(text, /^"b": couldn't be searched$/m);
});
