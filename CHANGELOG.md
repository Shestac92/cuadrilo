# Changelog

All notable changes to Cuadrilo are written here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed

- The piñata celebration left its rope hanging over the exercise after the piñata burst.

## [0.2.3] - 2026-12-17

### Added

- In the review of a homework the teacher sees the student's answers as they are written, as in a class, and can go through the homework with the student while they correct it: no need to wait for the student to send it again. Only for the homework that is open on the teacher's screen; no celebrations there.
- Personal access tokens for the MCP server, a fallback for an application that cannot sign in with OAuth; connecting through the sign-in stays the way to do it. A teacher makes one under "Asistentes IA" (a name, 30, 90 or 365 days), copies it once and gives it to the application as the header `Authorization: Bearer …`. It is listed with the connections and can be ended at once, works only on `/mcp` for lessons and files, stops when its owner is no longer a teacher, and is gone when the password changes. Ten per teacher.

## [0.2.2] - 2026-12-17

### Added

- `OAUTH_CIMD=0` in `.env` turns off the client descriptions that ChatGPT and Claude identify themselves by (CIMD). For a server their sites refuse to answer (`curl https://chatgpt.com/oauth/client.json` on the server gives 403), where connecting failed with `Invalid client_id`: assistants then register themselves (DCR). On by default.

## [0.2.1] - 2026-12-17

### Added

- On the class page an exercise the watched student already got as homework, in any class or through "Asignar tarea", is marked.
- On the class page the teacher can reset a student's answer to one block, for an answer the exercise cannot work with any more. The student is asked to reload the page.
- Seven more celebrations when an exercise is all correct, 14 in all: a teacher's stamp, a cat, a plane with a banner, a piñata, a panel of judges, a golden statuette and a newspaper. All pure CSS.
- `npm run celebrations` opens a gallery of every celebration, to look at them one by one.

### Changed

- Shuffled exercises (sentences or words in order, word building, drag-the-words, matching, sorting) start in the same order for the teacher and every student, so a group can work through them together. Nothing is saved for an exercise a student has not touched; an update removes the untouched answers saved before (lists moved but never checked included).

### Fixed

- Dependencies updated, among them security fixes for `vite`, `react-router`, `ws` and `engine.io` (the live classes' socket library) and `cross-spawn`. The dependency audit checks what runs on a server and in a browser; the installer builder's own advisories wait for its next major version.
- The word bank keeps its size while words are dragged out of it, so the text under it does not jump. In a browser the jump could leave the words taking clicks below where they were drawn.
- The celebration of a finished exercise is drawn over the word bank instead of being hidden under it.
- The lesson page no longer turns blank for a student with a saved answer in an exercise edited since: word order (a sentence or a word added), order of lines (a line removed) and tests (a question added).
- Editing an exercise no longer breaks saved answers: gaps, dropdowns and statements added since can be answered, and words added since appear in the bank of drag-the-words, matching and sorting.

## [0.2.0] - 2026-11-28

Desktop demo application based on Electron with demo lesson.

### Added

- More celebrations when an exercise is all correct: besides the confetti, fireworks, a comic-book word, sparkles, balloons, falling glitter and a disco ball, one picked at random each time (never the same twice in a row). All pure CSS. The teacher sees it too on the class page when the student they watch completes an exercise.
- Cuadrilo Demo App (`desktop/`, in progress): the platform on a teacher's own computer, in English, with a demo database and one window with the teacher and a student side by side, to play a live class alone. A toolbar switches the layout and the student and resets the demo. Packages for macOS (Apple silicon, Intel) and Windows (x64), built and started once in CI on every release tag and attached to its GitHub release. The landing page and the README lead with its download. Its demo lesson, «Home, sweet home» (English, A2), has every kind of block.
- The server can serve the built client itself (`CLIENT_DIR`) and listen on one address only (`HOST`).

### Changed

- When a teacher changes the platform's theme, it changes at once on every open page, the students' too, without a reload.
- The notice for browsers that are too old now asks the browser for its engine, version and system instead of waiting for the page to load, so people on a slow connection no longer see it by mistake. On iPhone and iPad it asks to update iOS.

## [0.1.0] - 2026-11-24

First public release: lesson editor with 21 kinds of blocks, live classes, homework, the translator, the MCP server for AI assistants, and the guide for installing on a server.

[Unreleased]: https://github.com/Shestac92/cuadrilo/compare/v0.2.3...HEAD
[0.2.3]: https://github.com/Shestac92/cuadrilo/releases/tag/v0.2.3
[0.2.2]: https://github.com/Shestac92/cuadrilo/releases/tag/v0.2.2
[0.2.1]: https://github.com/Shestac92/cuadrilo/releases/tag/v0.2.1
[0.2.0]: https://github.com/Shestac92/cuadrilo/releases/tag/v0.2.0
[0.1.0]: https://github.com/Shestac92/cuadrilo/releases/tag/v0.1.0
