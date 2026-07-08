import fs from "node:fs";
import path from "node:path";
import handler from "../api/weekly-agent.js";

async function runHandler() {
  const chunks = [];
  const response = {
    headers: {},
    statusCode: 200,
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(body) {
      chunks.push(String(body));
    },
    json(body) {
      this.setHeader("content-type", "application/json; charset=utf-8");
      chunks.push(JSON.stringify(body, null, 2));
    }
  };
  await handler({ url: "/api/weekly-agent?format=json", headers: { accept: "application/json" } }, response);
  if (response.statusCode !== 200) {
    throw new Error(chunks.join(""));
  }
  return JSON.parse(chunks.join(""));
}

const report = await runHandler();
const reportsDir = path.join(process.cwd(), "reports");
const historyDir = path.join(reportsDir, "history");
fs.mkdirSync(historyDir, { recursive: true });

const stamp = new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
const upstream = report.agent_sessions_upstream;
const markdown = `# Weekly Agent CLI Cloud Report

- generated_at: \`${report.generated_at}\`
- AgentSessions upstream: \`${upstream.short_version}\` build \`${upstream.build}\`
- published: \`${upstream.published}\`
- appcast: ${upstream.appcast_url}
- release: ${upstream.release_url}
- local snapshot: ${report.local_snapshot.configured ? "configured" : "not configured; local Mac collector is authoritative"}

## JSON

\`\`\`json
${JSON.stringify(report, null, 2)}
\`\`\`
`;

fs.writeFileSync(path.join(reportsDir, "latest.json"), JSON.stringify(report, null, 2) + "\n");
fs.writeFileSync(path.join(reportsDir, "latest.md"), markdown);
fs.writeFileSync(path.join(historyDir, `${stamp}.json`), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({
  wrote: ["reports/latest.json", "reports/latest.md", `reports/history/${stamp}.json`],
  upstream_version: upstream.short_version,
  upstream_build: upstream.build
}, null, 2));
