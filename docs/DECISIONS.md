# Decisions

One line per decision. Newest at the bottom. D-001 to D-141, the v1.0 build, are in `DECISIONS-v0.md`.

| ID | Date | Decision | Why |
|---|---|---|---|
| D-142 | 2026-12-13 | **v1.x ships in four minor releases.** v1.1: the four fixes before v2 (D-035), FAQ and Related tools. v1.2: new PDF tools. v1.3: new image tools. v1.4: formats and engines. | The user's call. Sets the order that `ROADMAP.md` left open. |
| D-143 | 2026-12-13 | **The v1.0 build plan is kept as `plans/PLAN-v0.md`, and `plans/PLAN.md` is the v1 plan.** A `PLAN.md` step named in an earlier row is in `PLAN-v0.md`. | The user's call. `AGENTS.md` sends readers to `PLAN.md` for the current work. |
| D-144 | 2026-12-13 | **No analytics.** Cloudflare Web Analytics is removed, and the CSP lists no host but the site. Revises D-011. | The user's call. No success metrics are set (D-015), and the beacon weakened the promise that nothing leaves. |
| D-145 | 2026-12-13 | **The credits page lists six parts in plain words, and every license text is in `/licenses.txt`.** The build fails if shipped code is in no part. Revises the page of D-125. | The user's call. Package names and long license boxes meant nothing to visitors. |
| D-146 | 2026-12-13 | **The decision log is split like the plan:** `DECISIONS-v0.md` holds D-001 to D-141, and `DECISIONS.md` continues from D-142. | The user's call. A new reader needs the live decisions, not 141 build records. |
