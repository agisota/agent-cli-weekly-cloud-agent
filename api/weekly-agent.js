const APPCAST_URL = "https://jazzyalex.github.io/agent-sessions/appcast.xml";
const LOCAL_SNAPSHOT_URL = process.env.LOCAL_SNAPSHOT_URL || "";

function textBetween(source, tag) {
  const match = source.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  return match ? match[1].trim() : null;
}

function attr(source, name) {
  const match = source.match(new RegExp(`${name}="([^"]+)"`));
  return match ? match[1] : null;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function getAgentSessionsUpstream() {
  const response = await fetch(APPCAST_URL, {
    headers: {
      "user-agent": "agent-cli-cloud-weekly-agent/1.0"
    }
  });
  if (!response.ok) {
    throw new Error(`appcast fetch failed: ${response.status}`);
  }
  const xml = await response.text();
  const item = textBetween(xml, "item") || xml;
  const enclosure = item.match(/<enclosure\s+[^>]*>/)?.[0] || "";
  const description = textBetween(item, "description") || "";
  const release = description.match(/https:\/\/github\.com\/jazzyalex\/agent-sessions\/releases\/tag\/[^\s"<]+/)?.[0] || null;
  return {
    appcast_url: APPCAST_URL,
    title: textBetween(item, "title"),
    published: textBetween(item, "pubDate"),
    short_version: textBetween(item, "sparkle:shortVersionString"),
    build: textBetween(item, "sparkle:version"),
    download_url: attr(enclosure, "url"),
    download_length: Number(attr(enclosure, "length") || 0) || null,
    release_url: release
  };
}

async function getLocalSnapshot() {
  if (!LOCAL_SNAPSHOT_URL) {
    return {
      configured: false,
      note: "LOCAL_SNAPSHOT_URL is not configured; local Mac versions are checked by launchd collector."
    };
  }
  const response = await fetch(LOCAL_SNAPSHOT_URL, {
    headers: {
      "user-agent": "agent-cli-cloud-weekly-agent/1.0"
    }
  });
  if (!response.ok) {
    return { configured: true, ok: false, status: response.status };
  }
  return { configured: true, ok: true, data: await response.json() };
}

function renderHtml(report) {
  const upstream = report.agent_sessions_upstream;
  const local = report.local_snapshot;
  const localText = local.configured
    ? local.ok ? "local snapshot fetched" : `local snapshot fetch failed: ${local.status}`
    : local.note;
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cloud weekly agent report</title>
<style>
body{margin:0;background:#101317;color:#edf2f7;font-family:ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;line-height:1.5}
main{width:min(1100px,calc(100vw - 32px));margin:0 auto;padding:26px 0 40px}
h1{font-size:clamp(28px,4vw,44px);margin:0 0 10px}
p{color:#a8b2bf}
.facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:18px 0}
.fact,details{background:#171b21;border:1px solid #303946;border-radius:8px;padding:14px}
.fact b{display:block;color:#a8b2bf;font-size:13px}.fact strong{font-size:24px}
.map{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:18px 0}
.node{background:#1f252d;border:1px solid #303946;border-left:5px solid #5aa9ff;border-radius:8px;padding:14px}
summary{cursor:pointer;font-weight:700}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#0c1015;border:1px solid #303946;border-radius:8px;padding:12px}
a{color:#5aa9ff}@media(max-width:800px){.facts,.map{grid-template-columns:1fr}}
</style>
</head>
<body><main>
<h1>Cloud weekly agent report</h1>
<p>Generated ${escapeHtml(report.generated_at)}. Cloud проверяет публичные источники; локальные Mac версии проверяет launchd collector.</p>
<section class="facts">
<div class="fact"><b>AgentSessions upstream</b><strong>${escapeHtml(upstream.short_version)} / ${escapeHtml(upstream.build)}</strong></div>
<div class="fact"><b>Appcast</b><strong>OK</strong><span>${escapeHtml(upstream.published)}</span></div>
<div class="fact"><b>Local snapshot</b><strong>${escapeHtml(local.configured ? (local.ok ? "OK" : "FAIL") : "local")}</strong></div>
</section>
<section class="map">
<div class="node"><b>Upstream</b><p>${escapeHtml(upstream.release_url || upstream.appcast_url)}</p></div>
<div class="node"><b>Local collector</b><p>${escapeHtml(localText)}</p></div>
<div class="node"><b>Next action</b><p>Compare cloud upstream with local collector dashboard weekly.</p></div>
</section>
<details open><summary>Full JSON</summary><pre>${escapeHtml(JSON.stringify(report, null, 2))}</pre></details>
</main></body></html>`;
}

export default async function handler(request, response) {
  try {
    const report = {
      generated_at: new Date().toISOString(),
      agent_sessions_upstream: await getAgentSessionsUpstream(),
      local_snapshot: await getLocalSnapshot()
    };
    const wantsJson = request.url.includes("format=json") || request.headers.accept?.includes("application/json");
    if (wantsJson) {
      response.setHeader("content-type", "application/json; charset=utf-8");
      response.status(200).send(JSON.stringify(report, null, 2));
      return;
    }
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.status(200).send(renderHtml(report));
  } catch (error) {
    response.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : String(error)
    });
  }
}
