// Vercel serverless function: builds /sitemap.xml from the published articles in Firestore.
// vercel.json rewrites /sitemap.xml to /api/sitemap.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const firebaseConfig = require("../firebase-applet-config.json");

const SITE = "https://baayan-omega.vercel.app";
const MAX_URLS = 1000;

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function urlEntry(loc, lastmod, changefreq, priority) {
  return (
    "  <url>\n" +
    `    <loc>${escapeXml(loc)}</loc>\n` +
    (lastmod ? `    <lastmod>${escapeXml(lastmod)}</lastmod>\n` : "") +
    `    <changefreq>${changefreq}</changefreq>\n` +
    `    <priority>${priority}</priority>\n` +
    "  </url>\n"
  );
}

async function fetchPublishedArticles() {
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || "(default)";
  const endpoint =
    `https://firestore.googleapis.com/v1/projects/${projectId}` +
    `/databases/${encodeURIComponent(databaseId)}/documents:runQuery`;

  const body = {
    structuredQuery: {
      from: [{ collectionId: "articles" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "autoStatus" },
          op: "EQUAL",
          value: { stringValue: "published" },
        },
      },
      select: { fields: [{ fieldPath: "updatedAt" }] },
      limit: MAX_URLS,
    },
  };

  const response = await fetch(`${endpoint}?key=${encodeURIComponent(firebaseConfig.apiKey)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Firestore returned ${response.status}`);
  }

  const rows = await response.json();
  const articles = [];
  for (const row of rows) {
    const doc = row && row.document;
    if (!doc || !doc.name) continue;
    const id = doc.name.split("/").pop();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) continue;
    const updated =
      (doc.fields && doc.fields.updatedAt && doc.fields.updatedAt.timestampValue) ||
      doc.updateTime ||
      doc.createTime ||
      "";
    articles.push({ id, lastmod: updated ? updated.slice(0, 10) : "" });
  }
  return articles;
}

export function buildSitemap(articles) {
  const today = new Date().toISOString().slice(0, 10);
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  xml += urlEntry(`${SITE}/`, today, "hourly", "1.0");
  for (const a of articles) {
    xml += urlEntry(`${SITE}/a/${a.id}`, a.lastmod, "monthly", "0.7");
  }
  xml += "</urlset>\n";
  return xml;
}

export default async function handler(req, res) {
  try {
    const articles = await fetchPublishedArticles();
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    res.status(200).send(buildSitemap(articles));
  } catch (error) {
    // Fall back to a homepage-only sitemap so the URL never returns an error page.
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=300");
    res.status(200).send(buildSitemap([]));
  }
}
