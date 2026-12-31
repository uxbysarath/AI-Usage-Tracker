# AI Usage Tracker privacy disclosure

Version 0.2.2 · December 30, 2026 · [Public policy](https://presdinworks.in/ai-usage-tracker-privacy)

## Your choice

On installation or upgrade from a version without a recorded choice, usage stays off until you select **Enable usage**. **Not now** leaves it off. This choice is saved locally. Until you opt in, the extension does not check provider accounts, monitor sends, inspect composer controls or time activity.

Choose **Disable usage** in the toolbar popup to stop provider checks, send detection, alerts and activity timing. Previously saved records stay on this device. If you re-enable usage, you must start or resume the activity clock separately. Reload tabs left open from a previous version to remove that version’s scripts.

The extension displays usage limits and reset times next to your prompt. Its provider requests go directly to the relevant service over HTTPS. The extension has no developer-operated server, telemetry SDK, advertising or data sale.

| Source | Information handled and purpose |
| --- | --- |
| Claude | Uses your existing Claude sign-in to read the organizations available to your account and request usage for the selected organization. Caches the organization ID locally to refresh its quotas. |
| ChatGPT | Reads your ChatGPT session on chatgpt.com. Uses the session access token transiently in a same-provider authorization header and may use the selected account cookie to scope that request. The extension does not save the token or cookie. Saves account usage, plan and explicitly returned feature counts to display them. |
| ChatGPT and Gemini | Watches matching successful send requests. Saves a generated observation ID and timestamp to count sends and avoid counting a delivered observation twice. Does not inspect the prompt body or save conversations. |
| Gemini send detection | Checks for Enter in the composer, a send click or a form submission. For up to two minutes after that action, it can check for an empty editor, a generation control or new message and response elements. It checks the page structure without reading message text. The same ID links both detection paths. No keystrokes, conversation URLs or page elements are saved. |
| Preferences and history | Uses Chrome extension local storage for usage snapshots, provider errors and retry times, usage samples, alert thresholds already reached, display settings, self-set targets and widget position. |

Send counts and quota history use a rolling seven-day view. Old send entries and history samples are pruned on a subsequent write. Snapshots and preferences can remain stored until replaced or the extension is removed. Freshness checks stop old snapshots from being presented as current quota. Hiding the widget changes its display; it does not pause measurement. Remove the extension from the browser profile to clear its local extension data.

## Optional activity clock

Activity starts only after **Enable activity**. The clock observes the occurrence of trusted pointer presses, touches, wheel events and key presses in visible, focused provider tabs. It never reads key values, prompts, responses, page titles or recordings. The separate keyboard controls handle Escape for dismissal. DOM checks for native quota controls use visibility and control labels, without reading conversation text.

During active use, extension messages carry timing samples to the local worker approximately every five seconds. The worker checks the sender origin and active tab, uses temporary tab and document identifiers to associate samples, and removes overlap. It saves only the enabled or paused state, local start date and per-provider milliseconds grouped by local date. No activity event log, URL history, raw intervals or account identifiers are saved by the clock. The clock does not make network requests. Calendar dates stay as recorded when the time zone changes.

Activity totals remain in this browser profile until you clear them or remove the extension. **Pause** retains totals. The clock and the toolbar popup both offer **View recap**. Its **Clear history** control deletes activity totals and the start date after confirmation and turns off tracking. This leaves the separate quota and send data described above intact. **Share card** previews a local PNG using only the selected period, estimated active time and aggregate provider totals. The card contains no prompts, account identifiers, individual events, or quota/token figures. **Download PNG** saves that image; it does not upload or share it. **Export JSON** creates a local file with the coverage label, start date and all daily provider totals in milliseconds. Keep exported files private and delete them separately.

## Permissions

The extension inserts its interface on claude.ai, chatgpt.com and gemini.google.com. It looks for a visible composer and labeled usage controls there. Chrome storage keeps the local data above, alarms schedule usage refreshes, and notifications support optional usage alerts. Claude host access supports a background refresh when no Claude page can answer. After consent, scripting and site access let the worker load the bundled send detector on ChatGPT and Gemini. It targets only the requesting top-level document. ChatGPT reads run on the signed-in site. Browser sync is not used.

Presdin Works LLC uses user data only for these features, consistent with the [Chrome Web Store Limited Use requirements](https://developer.chrome.com/docs/webstore/program-policies/limited-use). The extension sends no data to Presdin Works. For privacy questions, email admin@presdinworks.in without including tokens, account identifiers or private conversations.
