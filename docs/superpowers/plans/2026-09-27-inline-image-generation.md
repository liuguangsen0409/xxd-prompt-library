# Inline Image Generation Implementation Plan

**Goal:** Implement the approved inline photo-to-style UI above source credits, with shared adapter settings and two-way scroll navigation.
**Architecture:** PromptBuilder owns the existing settings and passes the complete prompt to a dedicated generator component. A session-protected Nitro endpoint validates and normalizes the uploaded image, reserves a distributed trial allowance, then calls Google once. API credentials stay server-side.
**Tech stack:** Vue, Nuxt, existing shadcn components, sharp, existing Upstash Redis. No new dependencies.
**Spec:** Approved conversation design and UI mockup, including smooth scroll to settings, highlight, return link, and image preservation.

## Constraints and decisions
- Preserve all existing uncommitted changes and all original prompt content.
- Work in the current dev checkout to integrate with the existing uncommitted login implementation.
- One input and one output; 1K/2K. Unsupported ratios and wallpaper packs explain the limitation before submission.
- Require existing login before paid generation. Default limits: five attempts per user/day, 100 site-wide/day, one submission per user per 180 seconds. These are configurable trial limits, not a currency budget.
- No automatic retries or storage of user images. Google request timeout: 120 seconds. Downloadable output normalized to JPEG.
- No live paid request without a configured key; use tests and visibly labeled UI fixtures for local verification.

## Tasks
- [x] Add request/response validation and generation quota logic with Node tests: malformed/oversized images, unsupported ratios, missing image output, policy blocks, replay and concurrent reservations.
- [x] Add server-only configuration, availability endpoint, authenticated generation endpoint; reuse Redis and existing login UI.
- [x] Build generator UI: upload/drop, original/result panels, prompt preview, extra requirements, 1K/2K, elapsed time, errors, download, accessible enlargement dialog.
- [x] Connect shared state and scroll/focus/highlight/return interactions in PromptBuilder without modifying articles.
- [ ] Run lint, typecheck, unit tests, production build, and desktop/mobile browser validation. Document environment setup and unverified live Google behavior.

## Review focus
- Changed settings must not silently relabel an older result; keep its submitted snapshot.
- Invalid replacement image must preserve the existing upload/result.
- A failed regeneration must retain the previous result and not retry automatically.
- Concurrent or repeated paid requests must fail before a second Google call.
- Scrolling must preserve upload/results and respect reduced-motion preferences.

## Verification ledger
- Whole-project lint passed; Nuxt typecheck passed.
- Node suite: 24 passed, 9 Redis-dependent tests skipped because REDIS_TEST_URL is unset. CI now runs generation tests against its Redis service.
- Local availability endpoint: available=false with no credential fields.
- Real local endpoint smoke checks: unauthenticated POST 401, foreign Origin POST 403.
- Independent review found decoding before rate checks; moved decode after atomic reservation and documented failed-attempt accounting.
- Browser automation repeatedly timed out acquiring/navigating local tabs, so desktop/mobile rendering and interactive upload/scroll have not yet been visually verified.
- Paid Google generation not run; requires the user's configured API key and eligible project.
