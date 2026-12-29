import { writeFileSync } from "node:fs";

const LOCATIONS = /bengaluru|bangalore|india|remote/i;
const ROLES =
  /react|next\.?js|typescript|node\.?js|java|spring|full[- ]?stack|frontend|ai|llm|agent/i;
const LEVEL = /intern|fresher|trainee|junior|entry|0-1|2026|associate/i;

async function fetchHNHiring() {
  try {
    const search = await fetch("https://algolia.com").then((r) => r.json());
    const storyId = search.hits?.[0]?.objectID;
    if (!storyId) return [];

    const item = await fetch(`https://firebaseio.com{storyId}.json`).then((r) =>
      r.json(),
    );
    const commentIds = (item.kids || []).slice(0, 120);
    const comments = await Promise.all(
      commentIds.map((id) =>
        fetch(`https://firebaseio.com{id}.json`).then((r) => r.json()),
      ),
    );

    return comments
      .filter(
        (c) =>
          c?.text &&
          LOCATIONS.test(c.text) &&
          ROLES.test(c.text) &&
          LEVEL.test(c.text),
      )
      .slice(0, 8)
      .map(
        (c) => `- [HN Startup Post #${c.id}](https://ycombinator.com{c.id})`,
      );
  } catch (e) {
    console.error("HN fetch error:", e.message);
    return [];
  }
}

async function fetchArbeitnow() {
  try {
    const data = await fetch("https://arbeitnow.com").then((r) => r.json());
    return (data.data || [])
      .filter(
        (j) =>
          LOCATIONS.test(`${j.location} ${j.title}`) &&
          ROLES.test(`${j.title} ${j.tags?.join(" ")}`),
      )
      .slice(0, 6)
      .map(
        (j) =>
          `- **[${j.title}](${j.url})** — ${j.company_name} (${j.location})`,
      );
  } catch (e) {
    console.error("Arbeitnow fetch error:", e.message);
    return [];
  }
}

const matches = [...(await fetchHNHiring()), ...(await fetchArbeitnow())];
const body = matches.length
  ? `@RockyDarshan Daily Bengaluru / India Tech Matches (${new Date().toLocaleDateString("en-IN")}):\n\n${matches.join("\n")}`
  : "";

writeFileSync("matches.md", body);
console.log(body || "No new matches today.");
