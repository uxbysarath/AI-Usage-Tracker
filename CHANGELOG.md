# Changelog

## 0.2.2 · Local release candidate · December 30, 2026

- Added Option A with bold remaining-quota rings, the session reset and an icon-only activity button.
- Hover or focus to reveal the weekly reset inline when space allows. Click for full details, including the Codex account label for ChatGPT.
- Grouped session and weekly readings on the left, with the activity clock on the right.
- Fit the row inside Claude’s compact Reply box and allow at least 6px of padding below the row inside composers.
- Added Gemini detection through fetch, XMLHttpRequest and new response controls after a send. Matched observations share a single count.
- Simplified Gemini to a local message count over the last five hours, or a count against a user-defined personal target; it does not display an official Google limit.
- Added space above the readings and explained Claude's five-hour session when the reset time is missing.
- The row defaults to the bottom of the composer. Choose below the composer, floating or hidden in the toolbar popup.
- Provider requests, permissions, saved settings and activity collection are unchanged.

- Prepared five 1280×800 store screenshots and a 440×280 promo tile from the verified 0.2.2 runtime with synthetic data; updated listing media references and drafted privacy/permission dashboard answers. No runtime or package changes. Live-provider QA and consent-policy review remain pending.
- Public product, privacy and terms pages deployed on Presdin Works main commit 840c1d8; confirmed public HTTP 200 for all three routes, home and sitemap.

- Clean Chrome for Testing 159 smoke passed (isolated signed-out profile): exact candidate worker, popup, scheduled refresh and opt-in activity default; live provider accuracy remains pending.
- Latest candidate package integrity verified and 51 automated tests passed; publishing still requires a first-run consent review and final store disclosures.

## 0.2.1 · Local release candidate · December 30, 2026

- One composer line shows at most one primary reading. Labeled native session and weekly indicators suppress equivalent readings. Open details for remaining meters, resets, estimates and secondary limits.
- The optional clock estimates focused activity on supported sites. It excludes idle gaps and overlapping samples, and starts disabled.
- Today, this week and the calendar recap show local provider totals. Pause, resume, JSON export and confirmed deletion are available from the composer and toolbar popup.
- No added permissions or network requests. Live provider verification and UI approval remain pending.
- Account, feature, browser-count and personal-target labels identify the source of each reading. Old quotas expire independently of new sends.
- The floating widget supports keyboard activation, Escape and a position reset. Toolbar text reports each provider individually.
- The planner experiment is available in the local HTML preview only.
