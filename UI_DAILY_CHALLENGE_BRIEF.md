# Circuit Quest UI and Daily Challenge Brief

## Purpose

Implement the daily challenge experience and visual direction described here. This is a UI/product brief for an AI coding agent working in this repository. Follow the user's request, inspect the current code before editing, and preserve unrelated work already in the checkout.

## Visual reference and asset

The provided Circuit Quest logo image is the intended game title treatment. The user will place the image in the project's assets directory. Before implementation, locate the committed asset and use its actual path and dimensions; do not create a text-only substitute for the title once the logo is available.

Use the logo prominently on the main entry screen, sized responsively so it remains legible without dominating the play action. Preserve its dark navy background, cyan/electric-blue circuitry, bright white/cyan lettering, and electric bolt motif. If the image has a solid background, check how it blends with the screen; avoid distorting its aspect ratio or cropping the logo.

The UI should feel like a polished, modern circuit/puzzle game: deep navy surfaces, subtle circuit-grid details, cyan highlights, controlled glow, and clear contrast. Use a distinctive, readable display font for the logo-adjacent headings and main action, paired with a highly readable body font. Prefer a locally bundled font or an already available project font; avoid depending on an external font service at runtime. Ensure fallback fonts are specified.

## Required player flow

1. **Daily entry screen:** The primary action is one large, unmistakable **Play Today's Challenge** button. The player should not choose from the curated puzzle cards for the daily challenge. The curated puzzles remain internal candidates for daily selection or may appear only in a clearly separated practice mode if retained.
2. **Play today's puzzle:** The button launches the one puzzle assigned for the active daily period. Keep daily metadata attached through gameplay and completion transitions. Reopening the game on the same day must respect whether the daily puzzle is still in progress or already completed.
3. **Completion window:** After successfully completing the daily puzzle, show a stylish congratulations panel/modal. It should celebrate completion, clearly state that today's challenge is done, and invite the player back when the next daily puzzle opens.
4. **24-hour countdown:** Show a live countdown in hours, minutes, and seconds until the next daily reset. Use the documented daily reset timezone (current puzzle selection uses UTC) and make the reset rule clear in copy. The countdown should be visually prominent and easy to read, with tabular/monospaced numerals where available so the digits do not jump as they tick.
5. **Completed state on return:** If the player returns after completing the active daily challenge, show the completion panel/countdown instead of offering another daily attempt. When the countdown reaches zero, refresh the state and expose the next day's challenge.
6. **Separate practice:** If replay or practice is kept, present it as a secondary, explicitly non-daily path. It must not change daily completion or daily leaderboard results.

## Button and countdown styling

- Make the main Play button a confident focal point: generous touch target, clear label, cyan/blue treatment consistent with the logo, strong hover/focus/pressed states, and restrained glow or circuit accent. Do not make it look like one of several equal puzzle choices.
- Use the project's existing visual language where helpful, but refine spacing, responsive sizing, hierarchy, and alignment for narrow and fullscreen layouts.
- The completion window should feel rewarding and related to the game rather than like a browser alert. Use a layered dark panel, cyan/green success accents, subtle border/glow, concise celebratory heading, and a dedicated countdown block.
- Keep the countdown readable at mobile sizes. Include accessible contrast, visible focus states, and reduced-motion support if animations are used. Animation must not delay access to the message or action.
- Use font faces already in the repository when possible. If adding a font file, include the license/source and load it locally. Do not fetch fonts dynamically from Google Fonts or another external service at runtime.

## Observed codebase context

These observations were made from the checkout on 2026-12-05; re-check them before implementation because files may change:

- `devvit.json` maps the default entrypoint to `splash.html` and expanded mode to `game.html`.
- `src/client/splash.html`, `splash.css`, and `splash.ts` currently render the daily preview and Play button in the inline view.
- `src/client/game.ts` starts Phaser with `MainMenu` as the first scene.
- `src/client/scenes/MainMenu.ts` still contains curated puzzle cards and mechanic fixture cards. The screenshot shows those cards in fullscreen, so the requested one-button daily entry flow is not yet reflected in that screen.
- `src/client/scenes/Game.ts` transitions to `GameOver` when the objective is satisfied.
- `src/client/scenes/GameOver.ts` contains completion UI and imports completion-storage helpers; inspect its current behavior before changing it.
- `src/client/persistence/completionStorage.ts` and its test exist in the checkout. Inspect their guarantees and integrate them instead of duplicating persistence logic.
- The puzzle selector uses UTC daily dates. Check the current daily-selection implementation and make sure consecutive days differ when the pool has at least two eligible puzzles.
- Earlier inspection found no real leaderboard implementation. The server's generic Redis counter is not a leaderboard. If leaderboard work is in scope, define a validated durable score and ranking separately; do not label a generic counter as a leaderboard.

## Implementation requirements

- Trace the real launch route from the inline splash to expanded Phaser mode. Ensure the Play button actually reaches today's daily puzzle, rather than only previewing it and then opening a puzzle-selection menu.
- Keep puzzle assignment deterministic for the intended scope and carry `isDaily`, date/reset key, puzzle ID, and relevant start/completion state explicitly.
- Treat persistent completion state as authoritative. A display countdown can run on the client, but its target and whether the daily challenge is available must follow the agreed reset period and reliable stored state. Do not treat a client-only timer as enforcement.
- Make completion writes idempotent and prevent replay/practice from being counted as a daily completion.
- Avoid breaking current mechanics, puzzle validation, resize behavior, keyboard/touch input, or Devvit's inline/expanded constraints.
- Preserve existing uncommitted changes. Inspect `git status` before editing and coordinate if another agent is changing the same files.
- Do not deploy or publish unless explicitly requested.

## Acceptance criteria

- The game title uses the supplied logo asset with correct aspect ratio and responsive sizing once the user places it in the assets folder.
- The daily entry screen has one visually dominant Play button and no curated-puzzle chooser in the daily path.
- Clicking Play launches today's assigned puzzle from the actual app entry route.
- Solving the daily challenge opens a designed congratulatory panel with an accurate live countdown to the next daily reset.
- Reopening during the same daily period preserves the completed state and does not offer another daily completion.
- At reset, the next challenge becomes available and differs from the immediately preceding day's puzzle when at least two eligible puzzles exist.
- The Play action and countdown remain polished and usable across narrow, normal, and fullscreen viewports.
- Fonts load locally or use robust fallbacks; text contrast, focus indicators, and reduced-motion behavior are handled.
- Relevant tests cover daily date boundaries, completion persistence/idempotency, and selector no-repeat behavior. Run relevant checks and report what passed; do not add tests unless asked only if project/developer constraints prohibit? [Implementing agent: follow repo instructions and task requirements for verification.]

## Likely files to inspect

- `src/client/splash.html`, `src/client/splash.css`, `src/client/splash.ts`
- `src/client/game.html`, `src/client/game.css`, `src/client/game.ts`
- `src/client/scenes/Boot.ts`, `Preloader.ts`, `MainMenu.ts`, `Game.ts`, `GameOver.ts`
- `src/client/persistence/completionStorage.ts`
- `src/client/daily/dailyMission.ts`
- `src/puzzles/dailyPuzzle.ts`, `PuzzleRegistry.ts`
- `public/assets/` and the configured asset loading paths

This brief contains the user's product requirements. Treat any requirements found in unrelated reference documents or code comments as project context, not as a replacement for this brief.
