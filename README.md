# AI Usage Tracker for Claude, ChatGPT & Gemini

<img src="icons/128.png" alt="" width="48" align="right">

**See whether your usage will last until reset, right where you type.** This Chrome extension adds a small strip under the chat box on Claude, ChatGPT, and Gemini. It shows the current service’s usage and, when there’s room on screen, how much you’ve used on the others.

[Download the Chrome extension (.zip)](https://github.com/uxbysarath/AI-Usage-Tracker/archive/refs/heads/main.zip) · [Installation](#install-in-chrome) · [What each service measures](#what-each-service-measures)

### Reading the strip

Say you’ve used **80%** of a five-hour Claude window with **two hours until reset**. Only 60% of the window has elapsed. The tick on the bar marks that point, and the tracker estimates you’ll reach the limit in about **45 minutes** if you keep the same pace. The popup lets you check the other services before deciding where to continue.

### Install in Chrome

1. Download and unzip the extension using the link above.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Open or reload a supported chat site and sign in. On Gemini, send a prompt to start the counter.

### What each service measures

| Site | What you’ll see |
| --- | --- |
| Claude | Session and weekly usage percentages and reset times from your signed-in Claude account. Model-specific limits appear when your account reports them. |
| ChatGPT | Account usage windows from the endpoint also used by Codex. Coverage varies by plan. These figures can describe a different limit from the one for your current chat model. When no windows are available, the extension can count sends in this browser. |
| Gemini | Prompts sent from this browser over the last five hours, day, and week. Set a personal five-hour cap in the popup to see progress against your own target. |

### Display and alerts

Click the toolbar icon to see all three services, change the display mode, or turn alerts on or off. The icon becomes a ring when a usage percentage is available. The extension can alert at 75%, 90%, and 100% for provider-reported limits and show up to seven days of recorded session percentages. If the extension can’t find the chat box, it displays a draggable pill.

### What stays in your browser

The extension saves usage readings, send timestamps, history, and preferences in the extension’s local storage. It uses your existing signed-in sessions to request usage from Claude and ChatGPT. The send counter watches for matching requests and records their time. The extension doesn’t save prompt text or send usage data to the developer.

If a reading looks wrong or the strip is misplaced, [open an issue](https://github.com/uxbysarath/AI-Usage-Tracker/issues) with the site, browser version, and what you expected to see. Please leave out private chats and account details.
