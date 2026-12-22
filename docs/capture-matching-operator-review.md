# Capture matching operator review — 16 December 2026

## Observed in the actual panel

The in-app browser opened the existing 00ESEA legacy-sample matching view at approximately 700 px width. Its old layout stacked the current capture above the candidates, leaving the comparison/actions offscreen. A previous “Created tree” banner remained while moving to another capture. “Skip / Next” advanced the index without explaining whether a decision was stored. An empty candidate view still showed an empty proximity-score placeholder and repeated new-tree controls.

The first real “Skip / Next” interaction advanced to Capture 2, then the expired Keycloak session redirected to sign-in. Browser control was handed to the user for authentication. **Post-change browser acceptance remains pending until sign-in/control is returned and the matching service is reloaded. Automated tests are not a substitute for this remaining check.**

## Implemented improvements

- Default task: compare observations that actually have eligible earlier trees. Separate tasks cover no-candidate review and all unmatched observations. Each explains oldest-first order; no-candidate is never labelled proof of a new physical tree.
- The owner applies exactly the same organization/distance/date/history criteria to task filtering and candidate detail. A selected project filters incoming queue captures only; candidate tree history may span projects within the organization. The Admin API forwards the task choice. An older owner that ignores task filtering is identified in the UI rather than being presented as a filtered queue.
- Current and candidate photos stay side by side in a narrow desktop pane. One candidate is shown at a time, with navigation, first/latest dates, observation count and distance-only proximity score. Photos can be enlarged together, including historical observations. Missing photos have explicit guidance.
- A selected candidate remains visible if background candidate order changes. Changing the viewed candidate clears selection; changed capture/tree versions require review again. Dragging or clicking selects only; explicit confirmation remains required.
- Optional notes are collapsed by default. Decision/navigation controls stay together near the comparison. “Next without saving” explicitly stores nothing. Full identifiers and imported-batch provenance remain in capture details.
- Successful saves advance to the next relevant observation without returning to an earlier skipped row. A brief toast and visit counter replace the persistent UUID banner. An open audit refreshes after saved decisions.
- A saved decision followed by a failed queue refresh is identified as saved and cannot be submitted again. Uncertain retries of the same command retain their request UUID. Source/ownership validation, token gates, human review, versions and owner audit remain in place.

## Validation and browser exercise

Component tests cover task defaults/empty state, selection, enlarged comparison, true no-candidate confirmation, drag payload validation, stale source/candidate changes, selection during background reorder, skip/save advancement, retry identity and saved-but-refresh-failed handling. The proxy test checks task forwarding. The owning PostgreSQL fixture checks filtered-task membership against actual candidate eligibility and rolls back. Production client build and lint are checked separately.

For browser saves, a dedicated **Demo · Matching workflow check** project uses five synthetic approved observations with known A/B/C identities. It reuses the fictional Matching 4 Demo ESEA account and two different fixture photos. Register baseline A in no-candidate review, compare the first later A with true A and distractor B, inspect both choices and enlarged/history photos, explicitly match the correct tree, and verify advancement/audit. Follow-up A and unrelated C remain for additional manual use. Imported real observations must not be assigned speculative physical-tree identities to create a test result.

Project UUID: `3db81122-f3b9-459a-8c21-6294da0a3c18`. Synthetic batch: `operator-matching-review-20261216-v1`. Seed preparation and rollback rehearsal are documented in the companion Admin API `dev/fixtures/operator-matching-review.cjs`. Actual UI decisions must use the signed-in operator and normal matching endpoint; test setup does not grant permissions or change Keycloak.

The local matching process needs a restart to load owner changes; frontend HMR and the local API's compiled-domain reload already load their changes. This remains the existing direct-Node local setup, not Docker. Hosted deployment is separate.
