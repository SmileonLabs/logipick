---
name: Logipick web workflow restart timeout
description: The logipick frontend workflow needs extra time to restart
---

The `artifacts/logipick: web` workflow times out with the default 60s restart timeout but succeeds with 90s. Vite itself starts in ~250ms, but there is some overhead in the Replit workflow runner detecting the port.

**Why:** Unknown platform-level delay in port detection for this artifact.

**How to apply:** Always use `restart_workflow("artifacts/logipick: web", workflow_timeout=90)` when restarting this workflow.
