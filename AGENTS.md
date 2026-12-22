<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Committing

When a change is done and the checks pass, commit it and push straight to `main`; no branch or pull request is needed. It goes live about 15 minutes later, once CI passes on it, and not at all if CI fails (DEPLOY.md, "Deploys wait for CI"): fix a red run forward. CI runs one commit of `main` at a time: a commit pushed during a run waits for the next, and a later push may cancel that waiting run and carry the commit, which is not a failure.

The scooter cache deploys at any hour when a file listed in `server/deploy-watch-paths.txt` changed. `[skip cd]` in a commit message holds it back, but only while **every** commit since `production-cache` says so, docs-only ones included: the first one without it that passes CI releases them all. So before any push run `git fetch && git log origin/production-cache..HEAD --format='%h %s' | grep -v '\[skip c[di]\]'`: any commit it prints means the push releases the held changes. The website deploys either way.

# iOS tests

Run the simulator tests with `-parallel-testing-enabled NO`, or `-parallel-testing-worker-count 2` at most (ios/README.md, "Tests"): the scheme otherwise clones the shared simulator, and five clones once filled the Mac's disk in ten minutes.

# Map layers

Draw shapes on the map with SVG (`L.svg`), not `L.canvas`. leaflet-rotate 0.2.4 patches `L.Renderer.prototype.onAdd` to read the map it is handed, and Leaflet 1.9.4's canvas calls it without one, so adding a canvas layer throws.

# Use counters

A change that adds something riders see or use counts, in the same change, how often it is shown and how often it is used, on the website and in each app, with a panel on Grafana's "ScootRadar — Feature use" dashboard (docs/analytics.md, "Feature use"); its report links the panel. Bug, translation and speed fixes need none.
