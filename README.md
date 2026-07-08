# Agent CLI Weekly Cloud Agent

Cloud-side companion for the local Mac `agent-cli-weekly-dashboard`.

What it does:

- runs every Monday at `06:00 UTC` in GitHub Actions;
- checks the public AgentSessions Sparkle appcast;
- writes `reports/latest.json`, `reports/latest.md`, and timestamped history;
- keeps local Mac truth separate: local versions and session roots are collected by `~/.local/bin/agent-cli-weekly-dashboard` under `launchd`.

Local cloud-function endpoint code is also present in `api/weekly-agent.js`; it was prepared for Vercel/Worker style deployment, but Vercel was blocked by billing and Cloudflare auth was not usable in this non-interactive session.
