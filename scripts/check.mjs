import handler from "../api/weekly-agent.js";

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
  console.error(chunks.join(""));
  process.exit(1);
}
const body = chunks.join("");
const parsed = JSON.parse(body);
if (parsed.agent_sessions_upstream?.short_version !== "4.2") {
  throw new Error(`unexpected upstream version: ${parsed.agent_sessions_upstream?.short_version}`);
}
console.log(JSON.stringify({
  statusCode: response.statusCode,
  upstream: parsed.agent_sessions_upstream,
  local_snapshot: parsed.local_snapshot
}, null, 2));
