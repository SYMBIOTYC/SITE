# SYMBIOTYC Platform

Public product interface: https://platform.symbiotyc.net/

## Product contract

The platform is designed to let any visitor launch an isolated Ubuntu desktop/browser workspace. A SYMBIOTYC account is optional and must not be required for anonymous use.

Supported lease terms:
- `hour` — 1 hour
- `day` — 1 day
- `month` — 1 calendar month
- `year` — 1 calendar year

The public user price target is zero. Provisioning must fail closed when no eligible host or free capacity exists; the interface must never claim that a machine has started before the provider confirms it.

## Intended architecture

- **Web:** Cloudflare Pages static site, connected to this repository and served on `platform.symbiotyc.net`.
- **Admission/API:** Cloudflare Worker at `api.symbiotyc.net`; a public route will be separate from the private Cloudflare Access beta route.
- **Anonymous identity:** server-issued random HttpOnly capability cookie, hashed before storage. Do not use a browser fingerprint as authentication. Device/IP signals are only abuse-control inputs; add a free Turnstile challenge and bounded per-device/per-IP quotas before public create admission.
- **Persistent compute:** `SYMBIOTYC/UBUNTU-TIME` agent enrolled as a real Ubuntu host in the deployed Worker Registry in `SYMBIOTYC/CLOUD-COMPUTE`. A persistent host—not a GitHub-hosted Actions job—owns the user's desktop, browser, filesystem and service processes.
- **Short CI tasks:** `SYMBIOTYC/UBUNTU-RUNNER` remains an ephemeral GitHub Actions executor. It is not the provider for month/year desktop leases.
- **Remote access:** private, per-workspace capability + authenticated WebSocket/noVNC proxy. Never expose raw VNC or an unauthenticated shared desktop port.
- **Service connectivity:** separate per-workspace HTTPS tunnel and optional SSH endpoint. Bind each route to the workspace lease and revoke it on stop/expiry.

## Lease semantics

The API accepts only the enumerated `leaseTerm` values; it computes `expiresAt` server-side using UTC calendar arithmetic for month/year. Clients cannot choose an arbitrary TTL. A lease is renewed only through explicit user action and within the published free-use quotas. Expiry stops the host workload, revokes remote access and removes temporary credentials. Persistent workspace data needs a separately stated retention policy.

## Public safety and abuse controls

- No OAuth/email identity requirement for anonymous visitors.
- Use a random, opaque, HttpOnly device capability; never treat IP address or browser fingerprint as a credential.
- Validate `Origin`, `Sec-Fetch-Site`, CSRF token, request schema and Turnstile server-side.
- Hash capability identifiers and client IPs before persistence.
- Enforce per-device and per-IP create limits, active-workspace limits, global capacity and compute resource quotas atomically.
- Network isolation between workspaces; block cloud metadata/private control-plane ranges and restrict outbound abuse vectors.
- Per-session access token with revocation, short lifetime and no sensitive data in URLs or logs.
- No public SSH/VNC endpoints until transport and authorization are tested.

## Current verified blocker (2027-01-02)

The Worker Registry/control-plane implementation exists and its lifecycle tests passed, but production contains **no enrolled or online persistent Ubuntu host**. An owner-only temporary preview is backed by a six-hour GitHub-hosted Ubuntu Runner through the `ubuntu-time-desktop` Cloudflare Tunnel. Its randomized noVNC hostname is transferred to the owner browser through a URL fragment, immediately removed from the address bar, and kept only in that tab’s `sessionStorage`; it is never embedded in public HTML or repository source. The preview is not a persistent host and does not count toward public host-pool capacity; the Runner VM is destroyed when the job ends and cannot satisfy a one-day, one-month or one-year public lease.

Cloudflare Pages is suitable for the static public portal at no cost. Cloudflare Containers currently has no free compute allocation; its published Containers usage is included only with the Workers Paid plan, which has a $5/month base charge plus usage. Do not enable this runtime or add billing in this project without a user-approved budget. Until a zero-cost persistent host is enrolled and verified, keep workspace creation disabled and show the real capacity state.

## Acceptance gate

1. Cloudflare Pages deploy succeeds and `platform.symbiotyc.net` resolves with valid HTTPS.
2. Anonymous create path issues a secure device capability; no Cloudflare Access/OAuth redirect.
3. Negative tests reject missing/forged device token, wrong origin, invalid Turnstile, oversized input and rate-limit bypass attempts.
4. An enrolled real Ubuntu host is online and passes authenticated heartbeat and fenced lease lifecycle tests.
5. Workspace provides Chromium/noVNC access and a live per-workspace HTTPS endpoint.
6. Stop/expiry revokes SSH, browser and tunnel access; all related processes are stopped.
7. All four lease terms are verified against real host lifecycle, restart, persistence and expiry tests.
8. Public users can exercise the feature within free resource quotas; no paid service is enabled or silently upgraded.
