# Flight Deck

Explore and evaluate ideas offline with Ollama.

Flight Deck currently runs as a local web app. Use Brainstorm, Critical evaluation and Feasibility with installed Ollama models. Conversations stay in the browser profile. Export important threads before clearing site data.

[Start the web app](START-HERE.txt) · [Desktop and offline library roadmap](ROADMAP.md)

The macOS desktop companion and offline Wikipedia search are planned. No models, personal chats or reference archives are bundled.

## Development

Use Node 22.22.2 (or a version matching the engines field in package.json). Install with `npm ci --ignore-scripts`, then run
`npx playwright install chromium firefox webkit` once per Playwright version.
Run `npm run dev` and open [the preview](http://127.0.0.1:48312). Override
the preview and test ports independently with PORT and TEST_PORT.

Edit public/ directly. The server supports nested directory indexes, scripts,
styles, images, fonts, media and JSON. Use external scripts and styles under
the [sample security policy](tools/headers.js).

## Verification

| Command             | Scope                                                                 |
| ------------------- | --------------------------------------------------------------------- |
| npm run check       | Lint, Node coverage, dependency audit and all required browser checks |
| npm run lint        | ESLint, Stylelint, HTML validation and Prettier                       |
| npm run format      | Apply formatting                                                      |
| npm test            | Node tests                                                            |
| npm run test:e2e    | Three browser engines, including Chromium load budgets                |
| npm run test:a11y   | Axe, forced colors and text scaling at two widths                     |
| npm run test:visual | Advisory comparison against local baselines                           |

Run `npm run test:visual -- --update-snapshots` on the unchanged base before editing.
Compare with the same browser version and OS. Pull requests generate home page
baselines from the base commit at 375 and 1280 pixels. Review any differences
in the visual artifact. Snapshots stay local.

Every HTML file is discovered by tests/pages.js. Add journeys under tests/browser
and interactive states under tests/accessibility. Initial load budgets per page
are 30 requests, 1 MiB of decoded resources and 200 KiB of scripts. Adjust
[the budgets](tests/browser/performance.spec.js) deliberately. Browser reports include
initial script function usage, load sizes, scans and failure diagnostics for seven days.
Node coverage appears in the Actions summary.

See the [accessibility plan](ACCESSIBILITY-PLAN.md), [security settings](SECURITY.md)
and [roadmap](ROADMAP.md).

## Using Flight Deck

Double-click Launch Flight Deck.command on macOS or start Ollama and run npm run dev. Keep the terminal open. Use the same browser profile and address on each visit. Use one tab at a time. Clearing site data removes history. Export important threads as Markdown. Settings apply to future messages. The most recent 16 messages are sent with an 8192-token context request. Long inputs may be truncated by Ollama. Models cannot verify facts online.

## License

Flight Deck is available under the [MIT License](LICENSE). Models and reference materials you download separately have their own licenses.
