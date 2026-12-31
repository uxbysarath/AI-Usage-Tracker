<p align="center"><img src="icons/128.png" width="72" alt="AI Usage Tracker logo"></p>

<h1 align="center">AI Usage Tracker</h1>

<p align="center"><b>See your AI limits without leaving the chat.</b><br>For Claude, ChatGPT and Gemini.</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/ai-usage-tracker-for-clau/kmdemanphfikmpbkedppmgpfnjefmnon"><img alt="Install on Chrome" src="https://img.shields.io/badge/Install%20on%20Chrome-1A73E8?style=for-the-badge&logo=googlechrome&logoColor=white"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/License-MIT-2B7958?style=for-the-badge"></a>
</p>

<p align="center"><img src="docs/github/demo.gif" width="960" alt="15-second tour: composer quota rings, reset details, multi-provider readings, Gemini counts and optional activity recap. Illustrative UI with sample data."></p>

## What it does

- **In the composer:** a small row shows remaining usage and reset times where available.
- **One overview:** compare your readings, recent history and threshold alerts.
- **Optional activity:** estimate active time in this browser and export a private recap card.

| Platform | What you see |
| --- | --- |
| Claude | Available account session and weekly limits |
| ChatGPT | Account/Codex usage windows, not necessarily your current chat model's limits |
| Gemini | Local observed sends and an optional personal target, not Google's official quota |

## Privacy first

Opt in to usage tracking. Activity time is a separate choice. Provider checks go directly to the supported services using your existing sessions. Usage history stays in your browser; there is no developer-operated backend or telemetry. Chat text is not stored. Recap cards are downloaded only when requested.

[Privacy details](PRIVACY.md) · [User guide](docs/user-guide.md)

## Develop locally

The Chrome Web Store release is **0.2.2**. The `main` branch may include unreleased changes.

```sh
git clone https://github.com/uxbysarath/AI-Usage-Tracker.git
cd AI-Usage-Tracker
node --test tests/*.test.cjs
```

Open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select the cloned folder. No build step is required to load it. Try the [synthetic preview](docs/preview.html) locally without an account.

## Contribute

Found a wrong reading, a missing reset, or a layout issue? [Report it](https://github.com/uxbysarath/AI-Usage-Tracker/issues/new/choose). New here? Pick a [good first issue](https://github.com/uxbysarath/AI-Usage-Tracker/labels/good%20first%20issue) and read the [contribution guide](CONTRIBUTING.md).

[Website](https://presdinworks.in/ai-usage-tracker) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)

Built by [Presdin Works](https://presdinworks.in). Independent project; not affiliated with the AI providers.
