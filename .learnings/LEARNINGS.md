# Project Learnings

## [LRN-20260627-001] correction

**Logged**: 2026-06-27T15:07:39Z
**Priority**: critical
**Status**: promoted
**Area**: frontend

### Summary
Playable game work must be verified by real mobile-landscape gameplay, not only by opening the page or passing shallow smoke tests.

### Details
The user corrected multiple quality gaps after deployment: `不叫地主` lacked obvious feedback, AI actions were too fast to read, turn ownership and played-card feedback were unclear, card labels like `RJ/BJ` were not player-friendly, and the game lacked music/sound effects. Future work must update project rules first when such feedback changes delivery standards, then implement and verify against those rules.

### Suggested Action
Use `AGENTS.md` as the default project rule file. Before reporting a playable result, run real browser gameplay on mobile landscape sizes, check interaction feedback, pace, visual clarity, audio behavior, and complete at least one full game to settlement.

### Metadata
- Source: user_feedback
- Related Files: AGENTS.md, src/app/GameTable.tsx, src/ui/CardView.tsx, tests/e2e/smoke.spec.ts
- Tags: mobile-game, qa, interaction-feedback, audio, gameplay
- Promoted To: AGENTS.md

---

## [LRN-20260627-002] correction

**Logged**: 2026-06-27T16:02:00Z
**Priority**: high
**Status**: promoted
**Area**: frontend

### Summary
Do not gate the game with portrait-orientation detection or a rotate prompt; always render the landscape game UI and let users rotate the phone themselves.

### Details
The user clarified that mobile orientation should not be detected. The earlier “请横屏” prompt created an unnecessary gate. Future UI work should keep the product mobile-landscape-first while avoiding orientation-blocking overlays.

### Suggested Action
Keep `AGENTS.md` and E2E aligned: assert that no rotate prompt appears, and continue validating the actual game in common landscape viewport sizes.

### Metadata
- Source: user_feedback
- Related Files: AGENTS.md, src/app/App.tsx, src/styles/theme.css, tests/e2e/smoke.spec.ts
- Tags: mobile, orientation, qa
- Promoted To: AGENTS.md

---
