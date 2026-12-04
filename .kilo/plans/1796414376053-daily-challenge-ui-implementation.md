# Daily Challenge UI Implementation Plan

## Overview
Implement the daily challenge experience per UI_DAILY_CHALLENGE_BRIEF.md: single "Play Today's Challenge" entry, deterministic daily puzzle selection, completion screen with live countdown, and persistent completion state.

---

## Current Architecture Analysis

### Entry Points
- **Inline (splash.html)**: Shows daily preview + "Play Today's Puzzle" button → `requestExpandedMode('game')`
- **Expanded (game.html)**: Phaser game with scenes: `Boot` → `Preloader` → `MainMenu` → `Game` → `GameOver`

### Key Files to Modify
| File | Current Role | Required Change |
|------|-------------|-----------------|
| `src/client/scenes/MainMenu.ts` | Shows curated puzzle cards + fixture cards | Replace with single Play button + logo; load daily puzzle on click |
| `src/client/scenes/GameOver.ts` | Shows replay/play daily/main menu buttons | Replace with completion panel + countdown; remove "Play Daily" button |
| `src/client/scenes/Preloader.ts` | Loads logo.png | Ensure logo is loaded for MainMenu |
| `src/client/daily/dailyMission.ts` | Creates daily session | Already provides `createDailySession()` with puzzle + dateKey |
| `src/client/persistence/completionStorage.ts` | Saves/loads completion | Already handles persistence; need to integrate with daily dateKey |
| `src/puzzles/dailyPuzzle.ts` | Selects daily puzzle by UTC date | Already deterministic; verify no-repeat across days |

---

## Implementation Plan

### Phase 1: MainMenu Scene Redesign
**File**: `src/client/scenes/MainMenu.ts`

1. **Remove curated/fixture sections** (`buildCuratedSection`, `buildFixtureSection`, `createCuratedCard`)
2. **Add logo display**:
   - Load `logo.png` in Preloader (already done)
   - Display logo prominently in `buildHeader` with responsive sizing (max-width ~80% viewport, preserve aspect ratio)
3. **Build single Play button**:
   - Large touch target (min 48px height, full width on mobile)
   - Cyan/blue styling matching logo: `bg: #0284c7`, `stroke: #38bdf8`, hover `#0369a1`, press `scale(0.98)`
   - Label: "Play Today's Challenge"
   - Centered below logo with generous spacing
4. **On click**: Call `createDailySession()` → pass puzzle to `Game` scene via `scene.start('Game', { puzzle, isDaily: true, dateKey })`
5. **Responsive layout**: Scale UI container based on `Math.min(width/720, height/640, 1.08)` (existing pattern)
6. **Show completion state**: If daily puzzle already completed (check `completionStorage.loadCompletion(puzzle)`), show completion panel instead of Play button (delegate to GameOver-like view or new state)

### Phase 2: GameOver Scene → Completion Panel
**File**: `src/client/scenes/GameOver.ts`

1. **Rename/repurpose** to `CompletionPanel` (or keep GameOver but change behavior):
   - Remove "Replay Puzzle", "Play Daily", "Main Menu" buttons
   - Build **celebration panel** with:
     - Logo or "CIRCUIT COMPLETE" badge (green accent `#10b981`)
     - Heading: "Puzzle Solved!" (stroke `#10b981`)
     - Subtext: "Today's challenge is complete"
     - **Live countdown block**: "Next challenge in HH:MM:SS" (monospace/tabular numerals)
     - Single "Main Menu" button (returns to MainMenu)
2. **Countdown logic**:
   - Target: Next UTC midnight (daily reset)
   - Update every second via `this.time.addEvent({ delay: 1000, loop: true, callback: updateCountdown })`
   - Format: `HH:MM:SS` with leading zeros, monospace font
   - When countdown reaches 0: `this.scene.start('MainMenu')` to refresh
3. **Pass daily metadata**: `dateKey`, `puzzleId`, `isDaily: true` from Game scene
4. **Prevent replay counting**: Do NOT call `saveCompletion` again; Game scene already saves on win

### Phase 3: Game Scene Integration
**File**: `src/client/scenes/Game.ts`

1. **Accept `isDaily` and `dateKey` in `GameSceneData`**:
   ```ts
   export type GameSceneData = {
     puzzle: Puzzle;
     isDaily?: boolean;
     dateKey?: string | null;
   };
   ```
2. **On win** (`evaluateAndCheckWin`):
   - If `isDaily`: pass `isDaily: true`, `dateKey`, `puzzle` to GameOver
   - Save completion via existing `saveCompletion` (already done)
3. **On init**: Load existing completion for puzzle; if solved and `isDaily`, could skip to completion (but brief says keep gameplay)

### Phase 4: Daily Completion Persistence & Reset Logic
**Files**: `src/client/persistence/completionStorage.ts`, `src/client/daily/dailyMission.ts`

1. **Completion key**: Already uses `puzzleId` — this works since daily puzzle ID changes daily
2. **Date-aware check**: In MainMenu, before showing Play button:
   - Get today's daily puzzle via `createDailySession()`
   - Check `loadCompletion(puzzle)` — if exists, show completion panel with countdown
3. **Countdown target**: Next UTC midnight = `new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()`
4. **Reset handling**: When countdown hits 0, MainMenu recreates daily session → new puzzle (different if pool ≥ 2)

### Phase 5: Visual Polish & Assets
**Files**: `src/client/scenes/Preloader.ts`, `src/client/scenes/MainMenu.ts`, `src/client/scenes/GameOver.ts`

1. **Logo**: Already loaded in Preloader as `'logo'` — use `this.add.image(0, y, 'logo').setDisplaySize(w, h)` with aspect ratio preserved
2. **Fonts**: Use system font stack (already: `'system-ui, -apple-system, sans-serif'`) + monospace for countdown (`'ui-monospace, SFMono-Regular, Menlo, monospace'`)
3. **Color scheme**: Deep navy `#0b1120`, surface `#111c33`, cyan `#38bdf8`, green `#10b981`, muted `#94a3b8`
4. **Reduced motion**: Respect `prefers-reduced-motion` for countdown animations (simple text update is fine)
5. **Focus states**: Ensure buttons have visible focus rings (Phaser `setInteractive` + CSS not applicable; use stroke color change on `pointerover`)

### Phase 6: Splash Screen Alignment (Optional)
**Files**: `src/client/splash.html`, `src/client/splash.ts`, `src/client/splash.css`

- Already has "Play Today's Puzzle" button → `requestExpandedMode('game')`
- Ensure it passes daily context (currently doesn't; expanded game starts at MainMenu)
- **Option A**: Keep splash as preview only; MainMenu handles daily logic
- **Option B**: Pass `isDaily=true` via URL hash or sessionStorage to game.html
- **Recommendation**: Option A (simpler, MainMenu is authoritative)

---

## Data Flow

```
splash.html (inline)
  └─ click "Play Today's Puzzle" → requestExpandedMode('game')
        ↓
game.html → Phaser Boot → Preloader (loads logo.png) → MainMenu
        ↓
MainMenu.create():
  - createDailySession() → { puzzle, isDaily: true, dateKey, mission }
  - check loadCompletion(puzzle)
    ├─ if completed → show completion panel with countdown
    └─ else → show logo + "Play Today's Challenge" button
        ↓
click Play → scene.start('Game', { puzzle, isDaily: true, dateKey })
        ↓
Game.init(): load completion → if solved, set this.solved = true
        ↓
Game.play → on win → saveCompletion() → scene.start('GameOver', { puzzle, isDaily: true, dateKey, moves })
        ↓
GameOver.create(): build celebration panel + live countdown to next UTC midnight
        ↓
countdown reaches 0 → scene.start('MainMenu') → new daily puzzle
```

---

## Acceptance Criteria Mapping

| Criterion | Implementation |
|-----------|----------------|
| Logo asset used with correct aspect ratio | Preloader loads `logo.png`; MainMenu displays via `add.image` with `setDisplaySize` |
| One dominant Play button, no puzzle chooser | MainMenu removes `buildCuratedSection`/`buildFixtureSection`; single button only |
| Play launches today's assigned puzzle | `createDailySession()` → `scene.start('Game', { puzzle, isDaily: true, dateKey })` |
| Congratulations panel with live countdown | GameOver rebuilt as celebration panel + `time.addEvent` 1s countdown |
| Reopening shows completed state + countdown | MainMenu checks `loadCompletion(puzzle)` before showing Play button |
| Next challenge at reset differs (pool ≥ 2) | `selectDailyPuzzle` uses hash of UTC date; 7 puzzles in v1 → no repeat until 7 days |
| Polished across viewports | Responsive scaling via `Math.min(width/720, height/640, 1.08)` |
| Local fonts, contrast, focus, reduced-motion | System font stack; monospace countdown; Phaser focus via stroke; no heavy animations |

---

## Testing Strategy

1. **Unit tests** (existing):
   - `dailyPuzzle.test.ts`: Verify `selectDailyPuzzle` returns different puzzles on consecutive days
   - `completionStorage.test.ts`: Verify save/load/clear idempotency
2. **Integration** (manual):
   - Play daily → win → see completion + countdown
   - Refresh page → see completion panel (not Play button)
   - Wait for countdown (or mock time) → verify new puzzle loads
   - Verify practice mode (fixture puzzles) doesn't affect daily completion

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| MainMenu → Game data loss | Use `scene.start('Game', data)` with explicit `GameSceneData` type |
| Countdown drift | Compute target once at `create()`: `nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()` |
| localStorage unavailable | `completionStorage` already handles missing storage gracefully (returns null/false) |
| Logo not loaded | Preloader loads `'logo'`; add fallback text if texture missing |
| Phaser scene transition loses data | Pass all required data in `scene.start()` payload |

---

## Files to Modify (Summary)

1. `src/client/scenes/MainMenu.ts` — **Major rewrite**: Remove puzzle cards, add logo + single Play button, check completion state
2. `src/client/scenes/GameOver.ts` — **Major rewrite**: Celebration panel + live countdown, remove extra buttons
3. `src/client/scenes/Game.ts` — **Minor**: Accept `isDaily`/`dateKey` in init; pass to GameOver on win
4. `src/client/scenes/Preloader.ts` — **Verify**: Logo loading already present
5. `src/client/daily/dailyMission.ts` — **Verify**: `createDailySession()` works correctly
6. `src/client/persistence/completionStorage.ts` — **Verify**: Already handles persistence correctly

---

## Out of Scope

- Leaderboard implementation (brief notes no real leaderboard exists)
- Practice mode UI changes (keep as-is in MainMenu if retained, but brief says "separate practice" — can be addressed later)
- Server-side daily state (all client-side with localStorage)
- Font loading from external services (use system fonts)