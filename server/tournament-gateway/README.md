# Tournament Write Gateway — isolated phase1

No client, Rules or production configuration changes. There was no HTTP backend in main512511f; this is a standalone Node22 / Firebase HTTP Functions v2 package, not wired into a root firebase.json. The application stays v4.51.159. PR113/114 are untouched.

Default disabled. Both the binding and core restrict execution to `poolcitadlo-test` and its exact europe-west1 RTDB URL; even enabling the flag in the production project cannot execute database requests. No deployment command is part of this phase.

## Contract

`PUT /tournaments/{id}`, `Authorization: Bearer <Firebase ID token>`, exact `If-Match` from an earlier authorized GET. Body example: `{"changes":{"name":"Updated","groups":[{"matches":[{"score1":5}]}]}}` for an existing compatible structure.

- Admin Auth verifies signature/project, expiry, revocation and disabled user (`verifyIdToken(token,true)`); verified email is required. No client role is trusted.
- RTDB GET and PUT use the **same user's Firebase ID token**, never a service-account database credential. Published Rules therefore enforce their real role/owner/manager policy and validation at the actual server write, including a permission revocation between GET and PUT. Private administrative exceptions are not copied into public code. The local restore copy was available; current published production Rules were not read or assumed identical.
- GET must return an existing matching tournament and ETag. Client ETag must match it, then the **single PUT carries If-Match**. Atomic concurrency protection is Firebase REST CAS, not an Admin GET followed by an unconditional PUT.
- `changes` is a non-destructive recursive merge. Omitted server fields survive, including nested unknown fields. Existing object containers cannot be replaced by scalars/null, array lengths and existing element IDs cannot change. This is **not** JSON Merge Patch/full snapshot replacement. Structural reseeding/removal requires later explicit design; unsupported input is rejected without PUT.
- Owner/ACL/id changes are frozen even for administrators in this phase. All other permissions remain bounded by the user's RTDB Rules; there is no privileged bypass. No creation, DELETE, root writes or multiple-domain workflow.
- `COMMITTED` is direct successful HTTP acknowledgement; JSON/body cleanup cannot negate it. `REJECTED` is a known rejected write/identity, `CONFLICT` is 412, `NOT_COMMITTED` means no PUT was attempted. Network loss/5xx after dispatch is `UNKNOWN`, even if the server may have committed. No retry, rollback or GET-based proof.
- Tokens exist only in memory and the outgoing RTDB auth query, as required by Firebase ID-token REST authentication. No application request/error logging, credentials or service keys. Before any hosted use, verify that infrastructure/proxy tracing does not capture outbound query credentials.

## Isolated checks

`cd server/tournament-gateway` then `npm ci --ignore-scripts` and `npm test`. Tests use injected Auth and RTDB responses only, including CAS wire contract/race, permission rejection, protected fields, unknown fields, missing target and lost ACK. They are **not** live Auth/Rules or RTDB-engine verification. Importing the disabled official Functions binding makes no Auth/RTDB call. Local runtime and counts are recorded in the PR; target runtime is Node22.

## Before actual use

Separate approval and isolated real Auth/Rules/CAS tests; verify current Rules/revision, choose a dedicated runtime identity with only Auth-user lookup needed for revocation checks, no RTDB admin role and no downloaded keys. Project configuration, CORS/client integration, deployment configuration and release-policy coverage of an activated production entry are still pending.

**This phase does not block legacy clients.** If Rules later deny ordinary direct user writes, this token-forwarding handler is denied too. A separately reviewed gateway-only authorization channel/server policy is required before that cutover; do not silently substitute Admin writes or remove Rules checks. Keep PR114 durable UNKNOWN/export semantics during future integration and rollback. Never restore broad old grants as an automatic fallback.

No cloud resources were created. Future Functions deployment requires Blaze/billing; minimum instances0 avoids a permanently warm instance but does not guarantee zero build, Artifact Registry, execution or egress charges. Maximum instances1 is not a spending cap. Sources: [Functions setup](https://firebase.google.com/docs/functions/get-started), [pricing](https://firebase.google.com/pricing), [ID-token REST authorization](https://firebase.google.com/docs/database/rest/auth), [conditional writes](https://firebase.google.com/docs/database/rest/save-data#section-conditional-requests).
