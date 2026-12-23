# Stripe billing

Stripe is the only payment source of truth. One `SubscriptionSchedule` per active `lesson_agreements` row. No local SEPA/batch stack, no nightly billing cron.

## Invariants (do not reverse)

1. **Webhook fulfills.** `checkout.session.completed` / `setup_intent.succeeded` create the schedule (+ catch-up). Return URLs (`/pay`, logged-in checkout) only **poll** until `stripe_schedule_id` is set — they never create schedules.
2. **Public pay path:** `/pay?agreement=&t=` → `payment-link-info` → `start-payment-checkout` (Checkout setup only). After Stripe return, poll `payment-link-info`.
3. **Payer mail gate:** betaallink `agreement_created` only via `issue-payment-link` or `request-payment-link` (both write `stripe_checkout_invitations`). Never send that mail through `send-template-email` alone — Machtigingen **In afwachting** would miss it.
4. **Identity:** always `lesson_agreement_id` on Stripe objects. Never rematch by type + frequency + duration.
5. **Catalog:** one tuition Product per `lesson_form_option_id`; product name uses the lesson form name, duration, and frequency. One global catch-up Product (`kind=catch_up`, `scope=global`, name **Inhalen lesgeld**). Youth/adult = Prices under the same Product. Lazy create; no sync job. Stable idempotency keys + verify + recovery key after sandbox wipe (search can replay deleted ids).
6. **Payment mode:** `lesson_forms.payment_mode = subscription` uses a SubscriptionSchedule. `one_off` charges the series total once via Checkout (`resolveOneOffAmountCents` picks youth or adult tariff) and does not open a recurring schedule.
7. **Dual webhooks:** both setup events may race the same idempotency key → Stripe `409 idempotency_key_in_use` is expected; catch-up/catalog writers retry briefly.
8. **Opening invoice vs catch-up:** mid-month start → pro-rata on the **start month only** (missed lesson occurrences before `start_date` × price, deducted from monthly; billing biweekly anchors to the 1st). Mandate on/before start month → `kind=first_month` (skip Stripe invoice when €0; still exclude start month from the schedule). Mandate after start month → `kind=catch_up` (start line may be pro-rata; later months full; €0 start line omitted and `fromMonth` shifts). Schedule never covers months the opening invoice already covers; create validates phases **before** charging. Rematch reuses draft/open/paid opening invoices — never double-charge. Closed-end with no remaining phases after exclude → hard fail (no invoice-only arranged). Open-ended July → next school year phases; rebuild/update anchors on the schedule’s first phase.
9. **Age tariff mid-year:** schedule phases and catch-up lines switch to adult on the **1st of the month after** the Nth birthday (`app_settings.vat.age_threshold_years`, default 21). Agreement UI snapshots still use age on a reference date only.

## Seed fixtures (local / test)

| Student                       | Start                               | Expected opening when mandate is “today” (2026-12) |
| ----------------------------- | ----------------------------------- | -------------------------------------------------- |
| `student-063@test.nl` (Niels) | `2026-10-15` (Alice Fri 11:00 Zang) | `catch_up` with pro-rata start month               |
| `student-064@test.nl` (Fleur) | `2027-01-15` (Alice Fri 11:30 Zang) | `first_month` pro-rata                             |

Constants: `MID_MONTH_PRORATA_STUDENTS` in `tests/rls/seed-data-constants.ts`. Both are on the Dev Login student list.

## Flow

```text
issue-payment-link → /pay?agreement=&t=
  → start-payment-checkout (iDEAL setup)
  → webhook: createScheduleForAgreement (+ catch-up)
  → /pay?session_id=… polls until arranged
```

Ops UI: **Machtigingen** (`/mandates`); **Open betaalscherm** = issue link + open `/pay`. Logged-in `/stripe/checkout/start` is secondary (JWT checkout).

## Tables

| Table                                     | Role                                      |
| ----------------------------------------- | ----------------------------------------- |
| `stripe_customers`                        | user ↔ Stripe customer                    |
| `subscriptions` / `subscription_invoices` | Stripe mirrors                            |
| `stripe_checkout_invitations`             | audit of payment-link mails               |
| `agreement_payment_links`                 | SHA-256 of current token                  |
| `payment_link_requests`                   | rate limit for public “nieuwe link” (3/h) |
| `agreement_one_off_payments`              | one-off payment row per agreement         |

`lesson_agreements.commitment_end` is set on insert (and when `start_date` changes) from `app_settings.agreements.min_commitment_months`. Privileged cancel uses `cancel-agreement` (RPC + schedule period sync); the Customer Portal configuration disables subscription cancel/update.

## Metadata

`buildAgreementStripeMetadata`: `lesson_agreement_id`, `lesson_type_id`, `frequency`, `duration_minutes`.

Also: schedule `school_year` (+ `last_rebuild_at` on rebuild); phase `phase_label`; tuition Product/Price `lesson_form_option_id` (+ `amount_cents` on Price); catch-up Product `kind=catch_up`; Checkout/SetupIntent `flow=schedule_setup`; catch-up invoice `kind=catch_up` (+ `line_month`). One-off Checkout uses the same `lesson_agreement_id` identity and the lesson form option’s youth/adult cents.

## Edge functions

| Function                        | Auth            | Role                                                  |
| ------------------------------- | --------------- | ----------------------------------------------------- |
| `issue-payment-link`            | JWT (own check) | rotate token; mail; invite row                        |
| `payment-link-info`             | token           | pay page + poll “arranged”                            |
| `request-payment-link`          | public          | rate-limited re-mail                                  |
| `start-payment-checkout`        | token           | Checkout setup only                                   |
| `create-subscription-checkout`  | JWT             | checkout / direct / complete (complete = poll status) |
| `create-customer-portal`        | JWT             | portal (locked config: no cancel/update)              |
| `cancel-agreement`              | privileged JWT  | opzeggen + Stripe period sync                         |
| `sync-stripe-subscription`      | JWT             | pull one row                                          |
| `reconcile-stripe-mandates`     | privileged      | Machtigingen sync                                     |
| `rebuild-subscription-schedule` | JWT             | future phases after rate change                       |
| `update-agreement-period`       | privileged JWT  | period end (null = open-ended; Stripe then DB)        |
| `force-start-subscription`      | admin           | ops only, no UI                                       |
| `stripe-webhook`                | signature       | fulfill + mirrors                                     |

Shared: `_shared/billing/` (`billing.ts`, `billingHelpers.ts`, `catchUpInvoice.ts`, `catchUpInvoiceHelpers.ts`), `_shared/payment-link/` (`paymentLink.ts`, `paymentLinkHelpers.ts`). Event list: `STRIPE_WEBHOOK_ENABLED_EVENTS`.

## Stripe API

Edge client (`_shared/stripe/stripe.ts`): `npm:stripe@23.3.0`, API version **`2026-11-18.endive`**. New subscription schedules use **`billing_mode: flexible`**. Invoice → subscription id is read from `invoice.parent.subscription_details.subscription` (Basil+). Billing periods come from subscription items (`items.data[].current_period_*`). New Event Destinations from `stripe:setup:webhooks` pin the same `snapshot_api_version` (immutable after create — recreate the destination if an older snapshot version is stuck).

## Secrets (edge only)

`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` — never `VITE_`.

## Local

```bash
bun run stripe:setup:webhooks [local|development|test|production]
bun run stripe:reset:customers [local|development|test]   # never production; keeps shared Products
bun run stripe:webhook   # CLI forward (`listen --latest`) → logs/stripe.log
```

`stripe:webhook` passes `--latest` so local forwards match the endive client pin (account-default listen ignores endive payloads).

`stripe:reset:customers` clears customers + local billing mirrors. Dashboard “Delete test data” also wipes Products; next mandate recreates via search-or-create.

## Out of scope

Local SEPA/XML, school PDF invoices, Exact, “op factuur”/fonds.
