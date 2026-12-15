# TopDeals73 affiliate factory

The existing `publish-topdeals.yml` is the only scheduled workflow. Its daily
schedule is 10:00 Europe/London, starting publication eligibility on 16 December
2026. GitHub may delay a scheduled run. Push and manual runs deploy the current
catalogue only and never select products.

The original queue and historical logs are retained. The selector considers
only today's original queue and eligible entries in
`selection-evidence.json`, checks the UK URL without an affiliate tag, rejects
duplicates, and adds at most two products. A successful HTTP HEAD indicates
URL reachability, not stock or variant confirmation. The dated listing evidence
must be reviewed separately. An inaccessible endpoint is recorded as unknown
and requires unexpired listing evidence. A 404, 410 or expired evidence causes
a skip. There is no automated Amazon scraping or paid API.

Evidence is editorial and must be refreshed before expiry. The scoring
components are problem (25), reported rating count as an interest proxy (25),
review evidence (15), original promotion concepts (15), observed UK price (10)
and estimated standard commission (10). Aggregate ratings alone receive at most
8 review points. Third-party observations may refer to other marketplaces.
Amazon determines the final commission category. Prices and ratings in the
evidence file are not displayed on the website. A score below 80 is skipped.

Add further candidates only after verifying the exact UK listing and recording
dated source links, original artwork rights and editorial reasons. The current
pool contains the original future queue and reviewed additional candidates. There is no
automatic discovery of new verified candidates. The workflow prepares
channel drafts in `promotion-library.json`; it does not post to social accounts.

`publication-log.json` and `weekly-summary.md` record run outcomes. Traffic,
affiliate clicks, sales and commissions remain unavailable until reporting is
connected. No analytics or account settings are changed by this workflow.

To roll back the V4 presentation, restore the site files from
`backup/pre-v4-20261215` while retaining the newest `products.js`, queue and
publication log. Restore the previous workflow only if its date window and
publishing behaviour are explicitly intended. Review the resulting diff before
deploying through the existing workflow.
