# Hosted scan choice and creator terms

This is a release checklist. A pull request or a passing build does not publish
the notice, authorize deletion or establish that the service is running it.

## Three independent decisions

* Creators review the version linked from the generator. For the proposed
  publication on 1 January 2027 the hosted revision is `2027-01-01`.
  If the publication date moves, update `HOSTED_CREATOR_TERMS`, the privacy
  date and this checklist together before review. Preserve the date of the
  earlier Plausible change. A hosted installation still configured for
  `2026-05-26` will present the new version as soon as this build goes live.
  The old account record stays unchanged until the user accepts. Guests can
  remember their choice in this browser. Both creation endpoints require
  the current version, including static codes and CSV imports. API keys use
  the owner's version and timestamp. Only the signed-in creator may record
  acceptance for the account and version shown. Guests explicitly declare
  the accepted version on each creation request. No guest account is created.
  New static content includes usable previews and replacement payloads.
  Existing links, scans, stored images and account access remain available.
  Test an old session and both API key formats before release. Verify that
  a revised version stops an in-progress import without hiding earlier rows.
* Each dynamic visit offers **Open without details** and **Allow details once**.
  A ten-minute single-use ticket binds the displayed choice to the current
  code, owner, variant and destination. A change or restart can require a new
  choice. No scan cookie or browser storage is required. An existing password
  gate can still set its functional cookie. The destination applies its own rules.
* The separate **Site stats** choice concerns a single public page view on
  the configured website. It never authorizes a QR scan report.

## Scope and retention

Both choices increment the existing running number for the code. It has no
per-visit fields and stays with the code. A preview, a GET, a prefetch and
the old continue query do not add a count on the hosted service. Directly
reading the contents of a static code bypasses the redirect service.

Only an affirmative submission creates a detailed row. It records the time,
code, selected variant, device class, country if available, a daily network
key scoped to that code, the choice revision and the digest of a random
withdrawal receipt. No new browser hash is kept. Daily network estimates can
count the same person again and can group people sharing an address. Small
groups can reveal individual visits. Never design codes for tracking a
specific person or for sensitive content.

Hosted exports contain only daily totals. Reports exclude all legacy rows
and any detail at least 30 days old. Boot and daily cleanup remove those
expired rows based on their original time. A visitor can remove a single row
earlier at `/scan-privacy` without an account. Do not log receipt values or
put them in links. Past reports, running totals and separate recovery copies
are unaffected. If a receipt is lost, offer the contact in `/terms#privacy`.
Ask for a short code and approximate time only if needed. Avoid disclosing
other scans. Do not tie an account to the scanner.

Hosted per-scan webhook delivery, creation and changes are disabled. Other
operators retain the self-hosted workflow and decide their own policy. Their
existing scan rows are outside this hosted expiry rule.

## Before a hosted rollout

Confirm with each creator that existing dynamic codes, including variants
and any created by API or CSV, are ordinary, non-personalised links.
Check how each code is shared and what appears beside it. A destination or
code assigned to one recipient is outside scope even without a name in the
URL. Counts alone cannot establish this. Hold the rollout if uncertain.
Record the outcome without collecting recipient lists or changing any codes.

1. Obtain explicit approval for the published terms and notice, effective
   date, creator prompt, migration, startup work, withdrawal and ongoing
   30-day deletion including legacy scans. Agree on how affected creators
   will hear about the change. Do not send a message as part of the build.
2. Archive the previous terms, public URLs, version, image identity and
   notice evidence. Confirm a recoverable database copy and a safe fallback.
   Verify there is a single active writer. The ticket store is in memory.
3. Check the live base, both hosts, the configured public origin, any alternate
   origins, the previous terms version and the release diff. A correct
   `PUBLIC_BASE_URL` or `ORIGIN` is essential for background jobs. Confirm
   the proxy supplies trustworthy address and country information. Do not
   record request bodies, receipts or full URLs in diagnostics.
4. Confirm that 010 is the only pending migration. Check counts and age of
   old records, invalid dates, active webhook subscriptions, digest recipients,
   account cleanup and ordinary session and login-code cleanup. Stop on a
   difference from the approved scope. Never mark a legacy row as consented.
5. Verify the permission to operate the login mail route and the current
   [provider register](https://ogardlabs.no/legal/subprocessors/#openqr).
   Check that the contact on both hosts accepts requests without login.
6. Coordinate the release so no old writer can create new unconsented rows
   or send hooks during promotion. Verify health, terms and creator version
   on both hosts without signing in or accepting. Use synthetic data in an
   isolated environment for the write checks. Check the migration ledger,
   aggregates, first expiry sweep and the next scheduled sweep.

## Recovery

Migration 010 adds nullable columns, a partial unique index and read views.
It does not rewrite old acceptances, timestamps or counts. Startup records
the hosted policy marker in settings from a configured canonical origin, never
from a request. This preserves the same reporting and expiry rules if the
address settings are lost later. First startup stops before housekeeping
if the public deployment has no canonical origin. When the adapter fixes
one public origin, the other hostname directs the visitor there before
displaying a scan, password or withdrawal form. Reverting to
the previous executable alone would resume individual logging and expose
historical rows and is unsuitable as a hosted rollback. On failure, stop
new processing under the approved incident plan, preserve the database and
use a verified privacy-preserving fix. Reconcile withdrawals and all expiry
deadlines before reopening any restored copy. Treat uncertain restored
records as excluded. Never replay a webhook or restore deleted rows to a
report. Restoration, changes to traffic and deletion each require separate
authorization.

## Suggested creator notice for review

**English**. Use ordinary, non-personalised links only. Never assign a
dynamic code or destination to one recipient. Explain the choice beside the
code. Visitors can open your link without sharing details. Both choices count.
Daily reports cover only scans with consent for up to 30 days. Individual exports and scan webhooks end. Please
review and accept the updated terms in the generator before creating another
code. Sign in first if you use CSV imports or an API key. Existing links still work.

**Norsk**. Bruk bare vanlige lenker uten persontilpasning. Ikke tildel en
dynamisk kode eller måladresse til én mottaker. Forklar valget ved koden.
Lenken kan åpnes uten å dele detaljer. Begge valg teller.
Dagsrapportene viser bare skanninger med samtykke i inntil 30 dager. Eksport av enkeltskanninger og varsling via webhook utgår.
Les og godta de nye vilkårene i generatoren før du lager en ny kode. Logg inn
først hvis du bruker CSV-import eller API-nøkkel. Eksisterende lenker virker fortsatt.

## Beside a dynamic code

Add the destination and explain how it uses data. Adapt this example to the
language of the people who will see the code.

**English**. Ogard Labs AS counts each opening of this OpenQR link,
whichever option you choose.
Scan details are optional each time. To object, contact henrik@ogard.no.
[Scan privacy](https://openqr.xyz/terms#scan-privacy)

**Norsk**. Ogard Labs AS teller hver åpning av denne OpenQR-lenken
uansett hva du velger.
Du velger selv om du vil dele detaljer hver gang. Du kan protestere ved å
skrive til henrik@ogard.no. [Personvern ved skanning](https://openqr.xyz/terms#scan-privacy)
