# Changelog

## 0.2.3 · Unreleased

- Added a small, explicit GitHub link in the toolbar popup and linked the optional recap card to the project repository. No new permissions, trackers, or network requests while viewing the extension.
- Updated packaging and fixture verification to use the manifest version, include the approved MIT license, and preserve the published 0.2.2 ZIP unchanged.
- Refreshed the README, user and contributor guides, and a 15-second sample-data visual tour.

## 0.2.2 · Published December 31, 2026

- Added first-run consent for new and existing installations. **Not now** keeps usage off. **Disable usage** stops provider requests, send observation, alerts and activity tracking. Re-enabling usage leaves activity paused.
- Added a separate consent check before injecting bundled ChatGPT and Gemini hooks. Scripting and host access are limited to the three existing supported sites.
- Added Leo’s **Share card** preview and explicit 1080×1080 PNG download for day, week, month and year. The local image contains estimated active browser time and provider totals. It excludes tokens, chats and account details.
- Added Option A with bold remaining-quota rings, the session reset and an icon-only activity button.
- Hover or focus to reveal the weekly reset inline when space allows. Click for full details, including the Codex account label for ChatGPT.
- Grouped session and weekly readings on the left, with the activity clock on the right.
- Fit the row inside Claude’s compact Reply box and allow at least 6px of padding below the row inside composers.
- Added Gemini detection through fetch, XMLHttpRequest and new response controls after a send. Matched observations share a single count.
- Simplified Gemini to a local message count over the last five hours, or a count against a user-defined personal target; it does not display an official Google limit.
- Added space above the readings and explained Claude's five-hour session when the reset time is missing.
- The row defaults to the bottom of the composer. Choose below the composer, floating or hidden in the toolbar popup.
- Updated the public privacy policy, listing disclosures and store screenshots with synthetic data. Regenerated the standalone preview and verified the ZIP against source and the unpacked release folder.
- Added consent lifecycle and cancellation tests alongside the share-card tests. See [release checks](docs/owner-qa.md) for browser coverage.

## 0.2.1 · Local release candidate · December 30, 2026

- One composer line shows at most one primary reading. Labeled native session and weekly indicators suppress equivalent readings. Open details for remaining meters, resets, estimates and secondary limits.
- The optional clock estimates focused activity on supported sites. It excludes idle gaps and overlapping samples, and starts disabled.
- Today, this week and the calendar recap show local provider totals. Pause, resume, JSON export and confirmed deletion are available from the composer and toolbar popup.
- No added permissions or network requests. Live provider verification and UI approval remain pending.
- Account, feature, browser-count and personal-target labels identify the source of each reading. Old quotas expire independently of new sends.
- The floating widget supports keyboard activation, Escape and a position reset. Toolbar text reports each provider individually.
- The planner experiment is available in the local HTML preview only.
