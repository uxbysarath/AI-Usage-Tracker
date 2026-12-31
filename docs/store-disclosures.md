# Chrome Web Store privacy & permissions — 0.2.2 candidate

Reviewed December 30, 2026 against the packaged manifest and runtime. Draft for owner review before certifying the listing; not a guarantee of Chrome Web Store approval.

## Public links

Product: https://presdinworks.in/ai-usage-tracker

Privacy policy: https://presdinworks.in/ai-usage-tracker-privacy

Terms: https://presdinworks.in/ai-usage-tracker-terms

Policy source updated on [Presdin Works main](https://github.com/uxbysarath/presdin-works/commit/ea22520355dedb06e089c74bd8124084fbffbf10). Keep the store link unpublished until approval.

## Single purpose

Help users understand their AI usage in their browser by showing available provider account readings, reset times, locally observed prompt-send counts and optional active browser-time estimates.

## Permission justifications — copy into Privacy practices

**storage:** Remembers local consent and stores quota snapshots, recent send counts and usage history, display preferences, alert thresholds and optional local activity totals. Settings and history are kept on the device; authentication tokens are not persisted. Browser sync is not used.

**alarms:** After consent, schedules periodic refresh and alert checks for available usage readings. This lets Claude usage refresh without requiring a newly opened tab.

**notifications:** Displays user-controllable alerts when available provider quota reaches 75%, 90% or 100% used.

**scripting** — After consent, inject the packaged fetch and XHR observer only into the top-level ChatGPT or Gemini document requesting it. This keeps provider request hooks out of pages until the user opts in. No remote scripts or general browsing access.

**Host access:** Access to Claude, ChatGPT and Gemini pages is needed to insert the usage row, read available account usage on the applicable signed-in provider, observe matching successful sends or the Gemini page-structure fallback for local counts and enable optional interaction timing. The explicit claude.ai host permission also permits background reading of Claude usage when a supported tab cannot answer. No access to unrelated sites is requested.

**Remote code:** No. The release ZIP contains the JavaScript and styles needed to render the extension. Provider requests obtain usage metadata, not executable code.

## Data disclosure review

Google requires disclosure even for data handled only in the browser. Review against the actual current dashboard field names. For conservative reporting, disclose:

| Dashboard category | Reason |
| --- | --- |
| Authentication information | Existing provider sign-in; ChatGPT session access token and selected account cookie are used transiently for same-provider authentication. Neither is saved by the extension. |
| Personally identifiable information | Provider-specific account/organization identifiers are handled; Claude organization UUID is cached locally. Account/session objects may contain associated identifying fields although the extension does not retain names/email or use them for profiling. |
| Web history | Only supported AI-site domain/request metadata is observed for quota retrieval and successful send detection; no general browser-history permission or stored URL history. |
| User activity | Local successful-send timestamps, Gemini composer Enter/send actions and short-lived response/control observations, and optional focused/visible interaction timing. No recorded key values, screenshots or recordings. |
| Website content | Limited structured provider quota/feature metadata, accessible labels of relevant usage controls, and Gemini composer/reply element presence are processed. Conversation bodies and prompt text are not read or stored for the disclosed features. |

No direct collection of payment details, health information, precise location, or private conversation content is implemented. The subscription plan label is account usage context, not transaction or payment data.

Certify the Limited Use statements only after confirming the final extension remains consistent: no sale of data, no unrelated use or transfer, no creditworthiness/lending use. The developer does not receive users' extension records. Queries go directly to the appropriate provider over HTTPS; local storage is not described as application-level encrypted storage.

## In-product disclosure and review

The first-run page and toolbar disclose session-based checks, background Claude refreshes, local message counts, local storage and the separate optional activity estimate. **Enable usage** is the affirmative action. **Not now** keeps checks off. The choice persists on this browser. **Disable usage** stops checks, hooks and timing while retaining records. **Hidden** only changes placement. Previously enabled activity requires a separate resume.

**Share card** previews a day, week, month or year locally. **Download PNG** creates a 1080×1080 image of that period and estimated browser time by provider. No token figures, prompts, account details or uploads. JSON export is separate. The user controls any subsequent sharing.

Use the [listing copy](store-listing.md) for prominent pre-install disclosure. Check the live privacy URL and actual dashboard fields before certifying. No store submission or certification has been made.

Official references: [Privacy dashboard](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy), [User Data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), [Disclosure requirements](https://developer.chrome.com/docs/webstore/program-policies/disclosure-requirements/), [Limited Use](https://developer.chrome.com/docs/webstore/program-policies/limited-use).
