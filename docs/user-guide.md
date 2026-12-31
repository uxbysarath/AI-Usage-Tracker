# User guide

Install the published extension from the [Chrome Web Store](https://chromewebstore.google.com/detail/ai-usage-tracker-for-clau/kmdemanphfikmpbkedppmgpfnjefmnon). Enable usage tracking when prompted and reload a supported chat page. **Not now** keeps tracking off; **Disable usage** stops provider checks, message observations, alerts and activity collection while retaining local records. Re-enabling usage leaves activity paused.

## Read the row

The session and weekly rings show the percentage remaining. Hover or focus to see resets inline when space permits; select the readings for more details. Amber means 20% or less remains and red means 10% or less. In the toolbar popup, choose inside the chat box, below it, floating or hidden. A floating pill is used when no suitable composer is found.

| Platform | Source |
| --- | --- |
| Claude | Provider-reported session, weekly and other available account limits. When labeled native session and weekly controls already show equivalent readings, the row may reduce to **Usage** and the clock. |
| ChatGPT | Account windows from the usage endpoint shared with Codex. A chat model may have a different limit. Reported feature counts and local sends are labeled separately. |
| Gemini | Observed successful sends in this browser over five hours, 24 hours and seven days. A personal five-hour target is optional. Google's official quota is unknown. |

A pace estimate extrapolates recent average use within the reported window; it is not a guarantee. Stale or expired readings do not provide current estimates. Providers may change their interfaces. The toolbar lists available readings, up to seven days of sampled primary history, and optional alerts at 75%, 90% and 100% used.

## Optional activity

Choose the clock or **AI activity** in the popup, then **Enable activity**. The clock is separate from quota tracking and starts off.

- Estimates count visible, focused supported-web-page time for up to 30 seconds after a trusted interaction. Five-second samples can miss short visits; overlap is counted once. No historical backfill.
- Pause and resume across tabs, inspect daily and weekly totals, view calendar recaps, and export JSON. **Clear history** confirms deletion and turns activity off.
- **Share card** previews a 1080 × 1080 PNG for the selected day, week, month or year. Download it only if you choose; nothing is uploaded. It includes estimated total and provider time, not token counts or account details.
- Activity does not measure other devices, desktop apps, voice duration, independent Codex work or outside research. Quota percentages are not token counts.

## Troubleshooting

For stale data, reopen the provider while signed in. For a missing row, check display mode and reload. A Claude session can have no reported reset time until it begins: [Claude's explanation](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work). Reload open tabs after an extension update. A Gemini send may be counted when its reply finishes; observed sends may be missed if the provider changes its UI.

[Report a problem](https://github.com/uxbysarath/AI-Usage-Tracker/issues/new/choose) with a synthetic or redacted example. Never share private chat contents or credentials. See [privacy details](../PRIVACY.md).
