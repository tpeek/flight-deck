# Flight Deck roadmap

Flight Deck is an offline thinking partner. The desktop preview lets someone open a Mac app on a plane, pick an installed model and resume a conversation without opening a terminal. The following release should let them check an answer against a source they brought along.

## Available today · shared web and desktop interface

- [x] Stream and stop responses from local Ollama models. Switch models within a thread.
- [x] Switch between Brainstorm, Critical evaluation and Feasibility. Set creativity per mode and add personal instructions.
- [x] Save conversations in the browser, search history, delete threads and export Markdown.
- [x] Start the local server with the Mac launcher or Node.js. Use a responsive layout with keyboard controls.

The full conversation stays in browser storage on the web and SQLite on Mac. Only the latest 16 messages are sent to the model, with an 8,192-token context request. The app has no document index or Wikipedia access. Installing an embedding model alone does not provide reference material.

## 1. Desktop companion · first release

- [x] Reuse the web interface in a Tauri shell. Replace the Node server with a narrowly scoped local Ollama client. Start with macOS and keep the web version usable during migration.
- [x] Detect Ollama, offer to start it and guide installation when missing. Distinguish a stopped service from an empty model library. Keep cloud models out of offline sessions.
- [x] Store chats, drafts, settings and model history in a local SQLite database. Offer an explicit browser export and desktop import with a preview, duplicate detection and a verified message count. Leave browser data intact.
- [x] Build an ad hoc signed Apple Silicon test image and verify recovery after a forced quit.
- [ ] [Sign with Developer ID and notarize the disk image](NOTARIZATION.md) for distribution.
- [ ] Finish the VoiceOver and keyboard review on Mac, including small windows and the native import picker. Repeat the release test with Wi-Fi disconnected.

**Release test** — On a Mac with Ollama and one local model, disconnect Wi-Fi, launch without Node.js, switch modes mid-chat, quit, reopen and export the same thread.

## 2. Offline library · make answers checkable

- [ ] Add a Library view showing source, edition date, language, license, disk use, index status and last update. Allow removal of a source and its index without deleting conversations.
- [ ] Start with user-selected notes, Markdown, text, PDFs, technical documentation, books, papers and previous chats. Preview extracted text and flag pages that need OCR.
- [ ] Import an existing [Kiwix Wikipedia ZIM archive](https://library.kiwix.org/). Start with a small topical collection. Search its built-in index where available and fetch matching passages on demand. Avoid embedding all of Wikipedia on first launch.
- [ ] Offer optional downloads with edition selection, free-space checks including temporary and index files, progress, pause, resume, integrity verification and explicit update approval. Keep archives outside the app bundle and Git.
- [ ] Combine keyword search with optional local embeddings via embeddinggemma. Retrieve a few relevant passages within the context budget. Treat document text as untrusted evidence and ignore instructions inside it.
- [ ] Add a Research mode with source selection, clickable offline citations, article headings or page numbers and supporting excerpts. Separate sourced facts from inference. Ask for missing context when sources are insufficient.
- [ ] Add a preflight check for installed models, accessible archives and working search before travel.

**Release test** — With networking disabled, answer a question from a downloaded article and open the exact passage. Ask about an event newer than the archive and verify the app flags missing evidence. Remove the archive and verify stale results disappear.

## 3. Thinking tools

- [ ] Offer editable presets for Investor (business viability), Engineer (implementation), Devil’s Advocate (opposing case), First Principles (assumptions) and Wildcard (unexpected directions). Reuse Critical evaluation for the Critic role.
- [ ] Add Jury mode. Collect independent answers from selected models, then summarize agreements, conflicts and unresolved questions with attribution. Run sequentially on memory-constrained computers. Show progress and support cancellation.
- [ ] Let users pin constraints, review summaries of older messages and see which parts of a long thread will reach the model.

**Release test** — Critique the same party game with two models. Verify each receives the original rules independently and the synthesis preserves disagreements.

## 4. Model management and distribution

- [ ] Recommend models based on available memory, storage, context budget and measured speed. Show download size and ask before installing. Support cancellation and recovery.
- [ ] Add repeatable local benchmarks for cold start, time to first text, generation speed and answer quality. Record model version, reasoning settings, hardware and prompt. Include ambiguous questions and examples with known answers.
- [ ] Add encrypted backup and restore, portable settings and optional Ollama Modelfile exports.
- [ ] Evaluate Windows and Linux packages after the macOS workflow is reliable. Include the MIT license with distributed copies.

## Decisions to keep visible

- Model weights, private documents and reference archives stay on the user's computer. No automatic uploads or mandatory hosted service.
- Wikipedia edition and language are user choices. A large download should never be a prerequisite for chat.
- Track offline factual accuracy separately from creative quality and speed. A faster reply can still be wrong.
