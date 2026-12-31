# AI Usage Tracker for Claude, ChatGPT & Gemini

<img src="icons/128.png" alt="" width="48" align="right">

**See remaining usage inside the chat box.** Hover over the rings or focus them to see reset times inline when space permits. Select the readings for full details. The clock offers a private browser activity estimate if you choose to enable it.

[0.2.2 candidate ZIP](release/ai-usage-tracker-0.2.2.zip) · [SHA-256](release/ai-usage-tracker-0.2.2.zip.sha256) · [Offline preview](docs/preview.html) · [Privacy](PRIVACY.md)

[Try the production widget with sample data](docs/preview-case.html?site=claude&design=row&state=Fresh&level=62&dark=true)

The local candidate awaits owner approval for Chrome Web Store submission. Open the [standalone comparison](review/quota-studies.html) in a browser to compare three status bars inside or below the composer. **Compare both** shows all six placements together. **Side by side** includes six inline choices. Select **Compare** to try 20 more designs in groups of four. Use the hearts to compare favorites until reload. Select **Two rows** for the original paired display. The source preview lives in `docs/preview.html`. Run `python3 tools/build-preview.py` to refresh the standalone copy. It loads the production widget with synthetic readings and in-memory controls. The preview and planner are excluded from the ZIP.

### Install in Chrome

1. Download and unzip the versioned candidate above.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Select **Enable usage** to allow provider checks and local message counts. **Not now** keeps tracking off. You can change your choice in the toolbar popup. **Disable usage** stops checks, send detection, alerts and the optional clock while retaining local records. Re-enabling usage leaves the clock paused.
5. Open or reload a supported site. Sign in for provider readings. Gemini starts counting after an observed send.

### Reading the row

Option A groups the bold rings on the left, with Session first and Week beside it. If only Week is available, it stays on the left. The session reset time appears when there is room. Percentages show what remains. The rings turn amber at 20% left and red at 10%. The clock on the right opens activity.

**Show usage** in the toolbar popup lets you place the row inside the chat box, below it, or in a floating pill. You can also hide it. When the composer cannot accommodate a row inside, the extension tries below it, then falls back to floating.

| Site | What the extension measures |
| --- | --- |
| Claude | Session and weekly usage, with other reported limits in details. When visible, labeled native controls already show both windows, the row reduces to **Usage** and the clock. Ambiguous or unlabeled indicators may be missed. |
| ChatGPT | Account windows from the usage endpoint shared with Codex. The current chat model may have different limits. Reported feature counts appear separately. If no windows are available, the extension can show local sends. |
| Gemini | Sends observed in this browser over five hours, a day and a week. Set a personal five-hour target in the popup to see [12/50 messages · Last 5h](docs/preview-case.html?site=gemini&design=row&state=Fresh&target=true&dark=true). The ring shows how much of your personal target remains. Google’s official quota is unknown. |

For example, 80% used leaves **20%**. With three hours elapsed in a five-hour window, the current average pace implies about 45 minutes to exhaustion. Open the reading to see the estimate, actual reported reset countdown and remaining-capacity bar. A stale or expired reading cannot provide a current estimate. Provider endpoints and available fields can change.

The toolbar popup shows all services, up to seven days of sampled primary quota history, threshold alerts at 75%, 90% and 100%, and display settings. The toolbar tooltip summarizes fresh readings. If no suitable composer is found, a draggable floating pill provides the same controls. Use **Reset floating position** in the popup if needed.

### Optional activity

Select the clock or **AI activity** in the popup and choose **Enable activity**. Quotas work with this turned off. Tab to either disclosure, use Enter or Space to open it and Escape to return focus. Clicking outside dismisses the composer panel.

- See today and this week by provider. **View recap** switches among the current day, Monday-based week, month and year. A dash means no recorded time. Totals are estimates for this browser, with partial coverage since the start date. Quota percentages do not measure token totals.
- Trusted presses, taps, wheel or keyboard interactions on a supported site start sampling. Only visible, focused time counts, for up to 30 seconds after interaction. Overlapping tabs count once. A five-second sampling interval can miss short visits and the last few seconds before leaving. Long gaps and missing samples receive no backfill.
- **Pause** stops activity collection across tabs. **Resume** waits for interaction. Under **View recap**, **Share card** previews a square PNG of the selected period, showing estimated total active browser time and the three provider totals. **Download PNG** creates a local 1080×1080 image. Nothing is uploaded. The card excludes token counts and account details. **Export JSON** saves local dates and daily totals by provider. **Clear history** asks for confirmation, deletes activity and turns it off. Hiding the row changes display only.
- The clock cannot measure other devices, desktop apps, Dot, voice duration, independent Codex work or outside research. Interaction with a supported web page can count regardless of which task is on it. No manual entries or historical imports.

### Troubleshooting

When Claude reports a full five-hour session without a reset time, hover over the readings or open details to see [how the session starts](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work). A countdown appears when Claude reports the time.

After an extension update, reload open Claude, ChatGPT and Gemini tabs to replace earlier scripts. The tracker detects matching requests and also checks for a reply after you send a message. Both signals share one count. A reply can take until it finishes to register. Counts are estimates and can miss sends if Gemini changes its interface. The tracker cannot recover missed sends from chat history.

For stale data, reopen the provider page while signed in. For a missing row, check display mode and reload the tab. For a problem, [open an issue](https://github.com/uxbysarath/AI-Usage-Tracker/issues) with the site, browser version and expected behavior. Keep conversations, exports and account details private.

[Manual QA](docs/owner-qa.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)
