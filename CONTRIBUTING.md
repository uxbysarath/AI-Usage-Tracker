# Contributing

Load the folder containing the manifest as an unpacked extension. Run `node --test tests/*.test.cjs` before submitting changes. Existing users' saved readings and settings must remain readable. Use synthetic examples for screenshots and test cases.

The optional `tests/browser-smoke.cjs` uses Playwright and Chromium. Point PLAYWRIGHT_PATH and CHROMIUM_PATH at existing installations if they are outside the project's module path. It checks the planner preview and the production widget with fixture storage. Signed-in provider behavior requires a separate live check.

For usage bugs, include the provider, browser, observed source label and expected result. For UI changes, include a narrow-width keyboard check. The project owner will select the license before release.

Run `python3 tools/package.py --check` to compare the 0.2.2 archive to the runtime allowlist, source bytes, references and checksum. Running the same command without `--check` rebuilds the local archive and checksum. Keep previews, tests and documentation outside the archive.

Run `node tests/compare-browser.cjs` for both preview versions and `node tests/release-browser.cjs --fixture` for the packaged popup with synthetic storage. The latter reads the extracted `release/ai-usage-tracker-0.2.2/` directory. Without `--fixture` the release test requires full Chrome for Testing with extension support and uses a temporary offline profile. The headless shell supports fixtures only.
