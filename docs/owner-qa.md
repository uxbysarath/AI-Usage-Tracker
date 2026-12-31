# AI Usage Tracker 0.2.2 release checks

## Completed

- [x] Applied Leo’s reviewed share-card patch after a clean conflict check on main.
- [x] Passed 63 Node tests. Consent coverage includes unconfigured upgrades, decline, missing or invalid settings, activation, revocation, a fresh worker after disable, manual refresh, alarms, in-flight requests, page suspension and late hook injection.
- [x] Tested synthetic Claude, ChatGPT and Gemini documents through two enable and disable cycles each. Verified fetch and XHR restoration, widget removal, manual and visibility refresh gating, and the separate activity choice.
- [x] Checked the source preview and regenerated standalone comparison. Tested the packaged popup with synthetic storage. Each day, week, month and year preview produced a matching 1080×1080 PNG only after clicking Download PNG.
- [x] In Brave, checked the initial disclosure, Not now, subsequent enable, separate activity opt-in, a ChatGPT composer, weekly preview and explicit PNG download. Verified the downloaded dimensions. Disabled usage and verified the row disappeared in the open ChatGPT tab. No test messages were sent. The real download stays outside the release and store media.
- [x] Updated the [public policy source](https://github.com/uxbysarath/presdin-works/commit/ea22520355dedb06e089c74bd8124084fbffbf10) on main and verified the Vercel success status. Updated the [listing](store-listing.md), [disclosures](store-disclosures.md) and [synthetic media](store-media/0.2.2/README.md).
- [x] Checked the release ZIP, SHA-256, manifest and all 21 runtime files against source and the unpacked folder. No store submission.

## Live checks left for the owner

Automated browser tests used Chromium headless shell and synthetic data. Full Chrome for Testing could not launch in the sandbox. The installed Brave check covered a weekly download. No additional signed-in captures are needed.

- [ ] Verify that usage stays off after a full browser restart. Enable usage again and confirm activity stays paused. Refresh any provider tabs left open from an older extension build.
- [ ] Confirm the [public policy page](https://presdinworks.in/ai-usage-tracker-privacy) displays the 0.2.2 choice and Share card text. Review the dashboard answers and synthetic screenshots before approving submission.
- [ ] Compare Claude session and weekly remaining percentages and reset times with the signed-in provider. Verify each visible labeled indicator suppresses only its equivalent in the row. Check model limits in details.
- [ ] Compare ChatGPT account/Codex windows with the corresponding account view where available. Check that feature counts stay separate and no current chat-model quota is inferred. Test signed-out, unavailable and stale states. Verify Gemini counts a successful send once and labels a target as personal.
- [ ] Check the 26px row inside the composer and the Below chat box setting. Verify Session and Week sit together on the left, including when only Week is available. Hover or focus to see the weekly reset beside Week when space allows. Verify the clock stays in place and the panel stays closed. Click for full details, including the Codex account label for ChatGPT.
- [ ] Try new chat, navigation, reload, long input, light/dark mode, narrow windows and 200% zoom. Confirm one widget, no covered input/actions and no typing movement on disclosure. Check floating, reset position, hidden mode, popup persistence and toolbar tooltip.
- [ ] Use Tab, Enter, Space, Escape and outside click. Confirm visible focus, accessible names, return focus and keyboard access to all limits and clock controls. Review with VoiceOver if available.
- [ ] Enable activity. Interact for a minute, then leave the tab untouched for over 40 seconds. Expect at most 30 seconds of additional credit. Background the tab while generation runs and leave the browser unfocused. Totals should stop. Switch rapidly between two tabs and windows. The combined increase should stay within elapsed foreground time.
- [ ] Reload and restart Chrome. Verify earlier totals survive without credit for the gap. Check local date, start date, Monday week boundary and recap arithmetic. Pause across tabs, resume and interact again. Compare a local export with the displayed totals. Confirm deletion turns activity off and preserves quotas.
- [ ] Check that only expected same-provider quota requests run, activity stays local and the extension stores no chat content. Review alert toggle, threshold crossing and reset when observable. Record unavailable plans and untested states.

- [ ] Spot-check the day, month and year downloads in the installed build and verify the composer and toolbar agree. Keep personal exports outside store assets.
