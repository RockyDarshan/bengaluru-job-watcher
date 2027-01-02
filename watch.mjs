import { writeFileSync } from "node:fs";

const LOCATIONS =
  /bengaluru|bangalore|karnataka|india|anywhere|worldwide|\bremote\b/i;
const EXCLUDE =
  /assistant|sales|marketing|recruiter|writer|support|account|hr\b|designer|manager|us\s+based|amer\b|emea\b|remote\s+(us|usa|uk|eu|europe|france|germany|canada)/i;

const ROLES =
  /react|next\.?js|typescript|node\.?js|java\b|spring|full[- ]?stack|front[- ]?end|back[- ]?end|software\s+(engineer|developer)|web\s+developer|\bai\b|\bllm\b|agent/i;
const LEVEL =
  /intern|fresher|trainee|junior|entry|0-1|0-2|2026|2027|associate|engineer/i;

function buildUrl(parts, path) {
  const u = new URL("https://example.com");
  u.hostname = parts.join(".");
  u.pathname = path;
  return u.toString();
}

async function fetchHNHiring() {
  try {
    const searchUrl = new URL(
      buildUrl(["hn", "algolia", "com"], "/api/v1/search_by_date"),
    );
    searchUrl.searchParams.set("tags", "story,author_whoishiring");
    searchUrl.searchParams.set("hitsPerPage", "1");

    const search = await fetch(searchUrl).then((r) => r.json());
    const storyId = search.hits?.[0]?.objectID;
    if (!storyId) return [];

    const item = await fetch(
      buildUrl(
        ["hacker-news", "firebaseio", "com"],
        `/v0/item/${storyId}.json`,
      ),
    ).then((r) => r.json());

    const commentIds = (item.kids || []).slice(0, 150);
    const comments = await Promise.all(
      commentIds.map((id) =>
        fetch(
          buildUrl(["hacker-news", "firebaseio", "com"], `/v0/item/${id}.json`),
        ).then((r) => r.json()),
      ),
    );

    return comments
      .filter(
        (c) =>
          c?.text &&
          !EXCLUDE.test(c.text.slice(0, 120)) &&
          LOCATIONS.test(c.text) &&
          ROLES.test(c.text) &&
          LEVEL.test(c.text),
      )
      .slice(0, 8)
      .map((c) => {
        const postUrl = new URL(
          buildUrl(["news", "ycombinator", "com"], "/item"),
        );
        postUrl.searchParams.set("id", String(c.id));
        return `- [HN Startup Post #${c.id}](${postUrl.toString()})`;
      });
  } catch (e) {
    console.error("HN fetch error:", e.message);
    return [];
  }
}

async function fetchRemotive() {
  try {
    const remotiveUrl = new URL(
      buildUrl(["remotive", "com"], "/api/remote-jobs"),
    );
    remotiveUrl.searchParams.set("category", "software-dev");
    const data = await fetch(remotiveUrl).then((r) => r.json());

    return (data.jobs || [])
      .filter(
        (j) =>
          !EXCLUDE.test(j.title) &&
          LOCATIONS.test(j.candidate_required_location || "") &&
          ROLES.test(j.title),
      )
      .slice(0, 6)
      .map(
        (j) =>
          `- **[${j.title}](${j.url})** — ${j.company_name} (${j.candidate_required_location})`,
      );
  } catch (e) {
    console.error("Remotive fetch error:", e.message);
    return [];
  }
}

async function fetchArbeitnow() {
  try {
    const apiUrl = new URL(
      buildUrl(["www", "arbeitnow", "com"], "/api/job-board-api"),
    );
    const data = await fetch(apiUrl).then((r) => r.json());
    return (data.data || [])
      .filter(
        (j) =>
          !EXCLUDE.test(j.title) &&
          LOCATIONS.test(`${j.location} ${j.title}`) &&
          ROLES.test(j.title),
      )
      .slice(0, 5)
      .map(
        (j) =>
          `- **[${j.title}](${j.url})** — ${j.company_name} (${j.location})`,
      );
  } catch (e) {
    console.error("Arbeitnow fetch error:", e.message);
    return [];
  }
}

const matches = [
  ...(await fetchHNHiring()),
  ...(await fetchRemotive()),
  ...(await fetchArbeitnow()),
];

const body = matches.length
  ? `@RockyDarshan Daily Bengaluru / India Tech Matches (${new Date().toLocaleDateString("en-IN")}):\n\n${matches.join("\n")}`
  : "";

writeFileSync("matches.md", body);
console.log(body || "No new matches today.");
