# SYMBIOTYC CLOUD

Public product interface: https://platform.symbiotyc.net/

## Product contract

SYMBIOTYC CLOUD lets a visitor select one server type and one lease term, then request it with a single rental action. A SYMBIOTYC account is not required for temporary rentals.

### Server types

- `linux-terminal` — isolated Linux server with shell/CLI and SSH access; no graphical desktop.
- `ubuntu-gui` — Ubuntu desktop with browser-based remote GUI access.
- `windows-gui` — Windows desktop through a protected remote desktop gateway, on a licensed Windows host.
- `macos-gui` — macOS desktop on compatible Apple hardware, subject to Apple virtualization and software licensing requirements.

### Lease terms

- `day` — 1 day (86,400 seconds)
- `week` — 7 days (604,800 seconds)
- `month` — 30 days (2,592,000 seconds)
- `year` — 365 days (31,536,000 seconds)
- `forever` — no automatic expiry; paid rental only

The four fixed-duration terms are the no-payment options. `forever` must never be provisioned without a confirmed payment. The final price, currency and payment terms must be shown before payment confirmation; no price is hard-coded in the static website.

## Rental flow

1. The visitor selects exactly one `machineType` and one `leaseTerm`.
2. One **Rent server** action submits the selection with a UUID `idempotencyKey` to the rental control plane.
3. Capacity is checked against a compatible, healthy, enrolled host. A missing host returns `capacity_unavailable`; no lease is created and no payment is taken.
4. Fixed terms receive a server-calculated UTC `expiresAt`. `forever` has `expiresAt: null` and enters the paid checkout flow first.
5. For paid perpetual rentals, provision only after the payment provider confirms the transaction through a verified webhook. Never accept payment status from the browser.
6. After provisioning, issue a per-rental remote-access capability and connection details for the selected operating system.
7. On expiry or explicit stop, revoke remote access, stop the workload and apply the published data-retention policy.

The intended public API is `POST /v1/rentals` with `{ machineType, leaseTerm, idempotencyKey }`. This route is a target contract, **not a deployed endpoint yet**. It must validate the enums, origin/CSRF controls, idempotency, capacity and payment state server-side. Never send arbitrary client TTLs.

## Intended architecture

- **Web:** Cloudflare Pages static site at `platform.symbiotyc.net`.
- **Rental control plane:** Cloudflare Worker API, with a public anonymous admission path distinct from private owner/engineering routes.
- **Anonymous identity:** server-issued opaque HttpOnly capability, stored hashed server-side. Do not use Cloudflare Access, email login or browser fingerprint as the renter's required identity.
- **Compute registry:** healthy host inventory and capacity must be recorded per machine type. A host is eligible only after authenticated enrollment, heartbeat, capability and isolation checks.
- **Linux Terminal / Ubuntu GUI:** isolated Linux hosts or VMs; GUI access must use a per-rental protected gateway, not a shared VNC port.
- **Windows GUI:** licensed Windows compute, isolated per renter, with a protected RDP/web gateway and lifecycle cleanup.
- **macOS GUI:** compatible Apple hardware and an approved virtualization/hosting model; do not represent generic Linux VMs as macOS hosts.
- **Payment:** hosted checkout and verified provider webhooks for `forever`; payment secrets stay server-side and outside browser code.
- **Service connectivity:** per-rental HTTPS tunnel and optional SSH endpoint; revoke all routes when the rental ends.

## Existing infrastructure boundary

The current `api.symbiotyc.net/v1/browser-sessions` Broker is not a public rental API. It handles a separate, temporary six-hour Ubuntu browser session, with Cloudflare Access on the human admission route and GitHub Actions OIDC for runner operations. It does not support `machineType`, Windows, macOS, Linux Terminal rentals, 1/7/30/365-day leases or paid perpetual rentals. Do not point the public rental button at this endpoint or remove its authentication gates to simulate the new product.

## Current verified blocker (2027-01-02)

The Worker Registry/control-plane implementation exists, but production has no enrolled public host pool verified for the four rental types. The six-hour Ubuntu desktop is an owner-only ephemeral GitHub Actions preview; it is not a public rental host and cannot satisfy the requested rental durations. The public UI therefore exposes all four choices and five terms, but reports that capacity is unavailable and does not claim to create a rental.

Cloudflare Pages is suitable for the static portal. Persistent compute, Windows licensing, Apple hardware, a payment provider and the public rental control plane are separate requirements. Do not enable paid infrastructure or silently add billing without an approved budget.

## Acceptance gate

1. Cloudflare Pages deploys the SYMBIOTYC CLOUD identity and responsive rental catalogue.
2. Anonymous temporary rental creation works without Cloudflare Access, email or a SYMBIOTYC login.
3. All four machine types have separately enrolled, healthy, compatible hosts before being marked available.
4. The one-button request creates exactly one idempotent rental for each valid `machineType` + `leaseTerm` pair.
5. `day`, `week`, `month` and `year` expiry is calculated server-side and tested at boundaries.
6. `forever` requires a server-verified payment confirmation and has no automatic expiry.
7. No capacity means a clear error, no lease and no charge.
8. Remote access, data isolation, stop/expiry revocation and retention are tested per operating system.
9. A real end-to-end rental is verified on every OS type; a CI-only desktop preview is not accepted as proof.
