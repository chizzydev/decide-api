# Database timeouts and support webhook recovery

## August 26, 2026 findings

The reported `timeout exceeded when trying to connect` message comes from the
installed pg-pool acquisition queue timeout. A request did not obtain a client
within the configured connection timeout. Busy or stalled queries, connections
still establishing, database pressure, or runtime stalls can contribute. The
Sentry excerpts alone do not identify which condition occurred in production.

The production default is five connections per API process and a 10-second
acquisition timeout. Each uncached phone-detail read makes four SQL queries.
Comparison, editorial verdicts, and price history can request the same phone
concurrently. The web phone page catches failures from optional sections, so a
working page does not prove all of its API requests succeeded. An ordinary page
visit can trigger these requests; the provided logs do not identify the visitor.

The Resend support webhook is a separate failure path. It fetches received mail
and forwards it through Resend without querying PostgreSQL. An earlier incident
reported an invalid Resend API key. Read-only inspection during this investigation
found the configured `email.received` webhook still disabled. The local key could
list webhooks, but this does not verify Railway's deployed credentials. Historical
delivery logs are needed to determine every reason the endpoint kept failing.

## Changes

- Coalesce overlapping reads for the same phone or identical price-history
  parameters within one API process. Completed results and failures are not cached.
  Results are cloned so callers cannot modify each other's data.
- Preserve PostgreSQL Date values through the existing text-normalization helper.
- Enable TCP keepalive and add `DATABASE_PUBLIC_READ_TIMEOUT_MS` (default `8000`)
  to these phone-detail and history queries. This is a client-side per-statement
  read deadline after acquisition, not an overall HTTP deadline or server-side
  statement timeout. pg releases the errored connection when this deadline fires.
  Other queries, writes, and background jobs are not given this read deadline.
- Record pool counts in Railway logs and Sentry context before capturing timeouts.
  Counts are a snapshot at error handling, not a reconstruction of the earlier peak.
- Return generic HTTP 503 with `Retry-After: 5` for recognized database timeouts.
  Error responses use `Cache-Control: no-store`. Original errors still reach Sentry;
  requests are not automatically retried.
- Ignore unrelated Resend event types, validate received-email IDs, and attach a
  stable provider idempotency key to support forwarding. Forwarding failures still
  return non-2xx so delivery is not falsely acknowledged.

No database migration or web deployment is required. Pool size is unchanged.
These measures reduce avoidable pressure; they do not guarantee availability
during database or network outages.

## Deploy and verify database behavior

1. Build and deploy the API commit. No new mandatory environment variable is needed.
2. Verify the Railway deployment is healthy and serves the new revision.
3. Open one comparison and one phone page. Check their API responses, not just the
   visible page. Review Railway and Sentry for new errors after the deploy time.
4. If timeouts recur, inspect the `database_pool` context: `max`, `total`, `idle`,
   `waiting`, `connect_timeout_ms`, and `public_read_timeout_ms`.
5. Correlate timestamps with Supabase connection usage, slow queries, locks, CPU,
   pooler health, and Railway restarts/runtime pressure. Verify deployed DATABASE_URL
   and pool settings privately. Account for every replica and background worker.
6. Do not blindly increase the pool or timeouts. Confirm the provider connection
   budget and identify slow/blocked reads first. Tune the optional read deadline
   using observed latency and the acceptable request budget.

The local database endpoint used Supabase's session pooler on port 5432. The
public-catalog performance indexes from migration 019 were present. This was a
point-in-time local-configuration check, not verification of all Railway settings.

## Recover incoming support email

1. Rotate the exposed `SUPPORT_INBOUND_WEBHOOK_KEY` in Railway and the matching
   query parameter in the Resend webhook URL. Never commit or share either value.
   Review Sentry scrubbing for query-string secrets; the older report included it.
2. Verify Railway's `RESEND_API_KEY` belongs to the right Resend account and has
   permission to retrieve received email as well as send mail (Full access for
   this combined client). Also verify `EMAIL_FROM`, `SUPPORT_INBOX_FORWARD_TO`, and
   the allowed inbox addresses. A successful local `.env` check is insufficient.
3. Deploy/restart with the corrected variables. Inspect one failed delivery's
   status and response in Resend. Confirm the webhook subscribes to `email.received`.
4. Re-enable the webhook in Resend and replay ONE failed received-email delivery.
   This performs a real support forward. Verify both a successful webhook response
   and the actual forwarded message in the destination inbox.
5. Recover the remaining failed deliveries after confirming the first. Resend
   retains received emails independently of successful webhook delivery. Do not
   indiscriminately replay already-successful deliveries: provider idempotency
   keys protect identical retries for 24 hours, not indefinitely.

The investigation did not enable the webhook, rotate credentials, or send mail.

## Validation

- API TypeScript build passed.
- Focused concurrency, timeout middleware, webhook, comparison, editorial, and
  price-drop regression tests: 6 files / 29 tests passed, using mocks for mail.
- Read-only compiled-service smoke: comparison, two verdicts, and price history
  for Pixel 9a / Pixel 10 all completed concurrently with 12 SQL calls in about
  4.8 seconds. The pool ended with five idle clients and no waiters. This is not a
  load test or a reproduction of the historical outage.
- Full suite was attempted with dummy credentials to avoid external side effects:
  22 files passed and 2 failed (86 tests passed, 4 skipped). Existing
  `phoneDataService.test.ts` imports database startup code and has no test suite;
  `phoneImageScrapingService.test.ts` timed out in its import hook. Database startup
  also attempted `process.exit(1)` during those broader tests. These unrelated
  suite issues were not changed in this incident patch.

## Provider references

- [node-postgres pool behavior](https://node-postgres.com/apis/pool)
- [Resend retries and replays](https://resend.com/docs/webhooks/retries-and-replays)
- [Resend received email storage](https://resend.com/docs/dashboard/receiving/introduction)
- [Resend idempotency window](https://resend.com/docs/dashboard/emails/idempotency-keys)
