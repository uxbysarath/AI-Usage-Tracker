# Contributing

Thanks for helping make AI usage easier to understand. Small, focused contributions are welcome.

## Get started

1. Pick a [good first issue](https://github.com/uxbysarath/AI-Usage-Tracker/labels/good%20first%20issue) or open an issue describing a reproducible problem. Let others know what you're working on so efforts don't overlap.
2. Fork the repository, clone your fork, and create a focused branch.
3. Load the folder containing `manifest.json` from `chrome://extensions` using **Load unpacked**.
4. Make your change and run:

```sh
node --test tests/*.test.cjs
```

Use a current Node.js release with the built-in test runner. The extension itself uses Manifest V3 and plain JavaScript; no application build is required.

## Verify your change

- For UI, check light/dark themes, a narrow composer, keyboard focus and 200% zoom. Include a synthetic screenshot if helpful.
- For readings, add representative fixtures and test stale, missing and error states. Preserve source labels and existing local records.
- For privacy, keep provider requests limited to the existing approved hosts and preserve opt-in and revocation behavior. Never include real prompts, cookies, account IDs, activity exports or credentials.
- Optional offline browser tests use Playwright and Chromium. Set `PLAYWRIGHT_PATH` and `CHROMIUM_PATH` if using existing installations. See [release QA](docs/owner-qa.md).
- Run `python3 tools/package.py` followed by `python3 tools/package.py --check` to build and verify the **current source version**. Do not overwrite or replace the published 0.2.2 archive. Generated candidate archives, previews, tests and docs stay out of the runtime package.

Open a pull request against main with a short explanation, test results, and any limitations. Keep unrelated changes out. Source contributions are under the [MIT license](LICENSE).

## Report a bug safely

Use the [issue template](https://github.com/uxbysarath/AI-Usage-Tracker/issues/new/choose). Include browser and extension version, provider, reading source label, expected behavior, and steps to reproduce. Redact personal information. Gemini's observed message count is not an official Google quota, and reported ChatGPT account/Codex windows can differ from model-specific limits.
