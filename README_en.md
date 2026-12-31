<div align="center">

<img src="icon.png" width="88" alt="Lv Check-in Logo" />

# Lv Check-in

**A Local-First Habit Tracking, Event Countdown & Review Console for SiYuan**

Record your actions once, then track, review, and correlate them with your notes—all with verifiable, local-first data.

**Current version: v2026.12.69** ｜ [📖 Official Docs](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇) ｜ [简体中文](README.md) ｜ [Changelog](CHANGELOG.md)

**MCP Integration**: [Xiaolv SiYuan Suite — Unified 7-Plugin MCP Spec & Integration Guide](https://github.com/xiaolv-suite/xiaolv-ecosystem-workspace/blob/master/docs/MCP-GUIDE.md)

[![Latest Release](https://img.shields.io/github/v/release/xiaolv-suite/siyuan-checkin?display_name=tag&sort=semver)](https://github.com/xiaolv-suite/siyuan-checkin/releases/latest)
[![CI](https://github.com/xiaolv-suite/siyuan-checkin/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/xiaolv-suite/siyuan-checkin/actions/workflows/ci.yml)
[![SiYuan](https://img.shields.io/badge/SiYuan-%3E%3D%203.8.4-brightgreen)](https://b3log.org/siyuan)
[![Docs](https://img.shields.io/badge/Docs-docs.68298100.xyz-5e59cb)](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇)
[![License: MIT](https://img.shields.io/github/license/xiaolv-suite/siyuan-checkin)](LICENSE)

[📖 Official Docs](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇) · [⬇️ Install](#-installation) · [🚀 Quick Start](#-3-step-quick-start) · [🖥️ Panels](#-panels--navigation) · [⚙️ Settings](#-settings-reference-defaults--impacts) · [⌨️ Shortcuts](#-keyboard-shortcuts) · [🔒 Privacy](#-storage--privacy)

<br/>

<img src="preview.png" alt="Lv Check-in Preview" width="880" />

</div>

---

## 🚀 What's New in v2026.12.69 (W5-B3 sharedSlots migration and Stage B sync-kit)

> This 2026.12.69 unified release syncs root `d993d1eb` (W5-B3 P1 canonical `sharedSlots` registry with legacy `__LV_*__` dual-write compatibility, P2 three-wave legacy-global migration and #61 projection fix); Stage B syncs `.lv-kit.lock.json` (generated=44), `public/lv-kit-ai-hub.js`, the 7 shared kit sources and new `core/lv-runtime-v2.ts` / `core/lv-shared-slots.ts` projections (PR #95). User Markdown, budget JSON, local storage format and tracked `package.zip.sha256` are unchanged.

- **Stage B sync-kit (PR #95, root `d993d1eb`)**: `.lv-kit.lock.json` (generated=44) adds `lv-runtime-v2.ts` and `lv-shared-slots.ts` projections (checkin lands under `src/render/core/`); updates `public/lv-kit-ai-hub.js` (98,118 B, SHA-256 `1a28c65c…`) and the 7 shared kit sources `lv-notice-kit.ts` / `lv-ai-gate.ts` / `lv-ai-router.ts` / `lv-theme.ts` / `lv-ui-prefs.ts` / `lv-secret-host.ts` / `ecosystem-bridge-kit.ts`; `tests/ecosystem-reliability.test.cjs` updated (81 tests); root `check-kit --lock` 4/4 pass.
- **W5-B3 P1 canonical sharedSlots (root #57)**: a named sharedSlots registry on the canonical `Symbol.for("xiaolv.runtime.v2")` state tree (`runtime.*` / `ecosystem.*` / `plugin.<id>.*` name validation, shared/light-shell sharing, owner ref-counting with idempotent release, version/conflict policy, diagnostics); `lv-shared-slots.ts` exposes get/peek/write/readLegacyOrSlot/delete and registerSharedSlotOwner while legacy `__LV_*__` remains readable/writable through the legacyKey mirror; runtime/shim diagnostics add `sharedSlotCount` / `legacyMirrorWrites` / `legacyFallbackReads`.
- **W5-B3 P2 three-wave legacy-global migration (root #58/#59/#60)**: `__LV_BACKUP_HUB__` is now write-stopped and converges on canonical `runtime.backup.hub`; `__LV_KIT_LEADER_EPOCH__` / `__LV_LAUNCHPAD_LEADER_PROXY__` / `__LV_AI_CONFIG_EPOCH__` (→ `runtime.ai.config-revision`), `__LV_THEME_SINGLETON_V1__` / `__LV_UI_PREFS_CACHE_V1__` / three bridge globals, and `__LV_SECRET_HOST_DIAGNOSTICS__` / `__LV_SECRET_HOST_WRITE_QUEUE__` / `__LV_AI_ROUTER_PROTOCOL_CONFLICT__` / `__LV_AI_PUBLIC_FREE_EXPECTED_ORIGIN__` move to sharedSlots (legacy mirror on by default, old plugins keep working).
- **Projection fix (root #61)**: projects `core/lv-runtime-v2.ts`; rewrites cross-directory relative imports per landing directory; emits extensionless TS imports and satisfies strict typing (`parts[0]!`).
- **Test fixture adaptation**: `tests/architecture-boundaries.test.cjs` allows the synced `src/ecosystem-bridge-kit.ts` to reference `src/render/core/lv-shared-slots.ts`; `tests/helpers/shared-lunar-resolver.cjs` maps shared-slots/runtime-v2 back to in-repo projections; `gh3-raikiri-retired-surface` loads the resolver; `v41-checkin-p1-fixes` mock require resolves shared-slots.
- **Local build (2026-12-31, Windows, v2026.12.69 release prep)**: `dist/index.js` 1,693,783 B (gzip 520,766 B; ratchet 679,057 B / hard 700,000 B), `dist/index.css` 702,336 B, `dist/kernel.js` 53,676 B, `dist/plugin.json` 2,596 B (version 2026.12.69), `package.zip` 1,938,391 B (local Windows snapshot; tracked `package.zip.sha256` stays at the v2026.12.68 official sidecar until Linux Release writeback).
- **Verification**: `pnpm check`, `pnpm build`, `pnpm check:bundle`, full `pnpm test`, `pnpm test:mobile`, `CI=true pnpm run check:release` and `node scripts/check-redlines.mjs` are verified by PR CI; artifact sizes/digests follow the actual `v2026.12.69` tag CI Release (no budget/baseline/sidecar changes, no unpublished hashes pre-written).

<details>
<summary>📜 Historical Release Notes Summary (click to expand / collapse)</summary>

- **v2026.12.69**: W5-B3 sharedSlots migration (P1 canonical registry + P2 three waves) and Stage B sync-kit (PR #95).
- **v2026.12.67**: microkernel version injection & runtime dedupe, settings a11y and W5-A3 date property regression (PR #88/#89).
- **v2026.12.66**: microkernel shim canary, Stage B Doctor feedback loop and axe gate carry-over (PR #84/#85).
- **v2026.12.65**: axe-core accessibility gate (35 surfaces), README MCP interlinks and Stage B compass dock order fix (PR #79/#80/#81).
- **v2026.12.64**: mobile 44px reminder preset pills/secondary chips at 30px visual with transparent 44px hit areas, Stage B lv-kit 44px sync and semantic test assertion updates (PR #75/#76).
- **v2026.12.62**: Wave 4 — focus diagnostics/AI analysis cache migrated to L0 local layer, monotonic CalVer zip mtime, mobile main-action touch guard, TypeScript 6.0.3 and Stage A0/B 42-entry lv-kit; user Markdown, budget and storage formats unchanged.
- **v2026.12.61**: Wave 3 — `dist/index.css` 837,739 → 701,460 B (<740 KB budget), lazy surface styles and `--lqNN` alias retirement; 2.4K-line `bindSettings` moved into `settings-view.chunk.js`; explicit IANA `timeZone` in `reminders.ts`; Stage B 42 lv-kit lock entries plus `check-redlines`/`important-baseline`.
- **v2026.12.60**: Wave 2 runtime i18n JSON dictionaries moved out of the main bundle (gzip 524,336 B), 3 one-click sample habits and symmetric `onunload()`; Stage B 36-item shared base / 6 core primitives and `check-redlines`; `lunar.ts` / `kernel-lunar.ts` reuse shared `core/lv-lunar.ts` with 1933/2060 drift fixed.
- **v2026.12.59 (2026-12-29)**: Release workflow alignment — `release.yml` changes `browser-mode: none` → `browser-mode: playwright` and adds `install-cjk-fonts: true`, enabling Playwright Chromium and Noto CJK font installation and fixing the `topic83-mobile-density` 61px vs 64–88px failure; business source, budget JSON and local storage formats unchanged.
- **v2026.12.58 (2026-12-29)**: fixed all 10 `chromium.launch` call sites in `tests/` missing `executablePath` and added safe skip when no system Chrome exists (`today-first-screen-layers` / `q02-mobile-floor` / `today-overview-labels` / `today-progress-parity` / `topic67-editor-filter-hit` / `topic75-mobile-scale` / `topic83-mobile-density` / `special-id-selector` / `topic151-mobile-density` / `ux1238-checkin-u`); business source, budget JSON and local storage formats unchanged.
- **v2026.12.57 (2026-12-29)**: Wave 1 security/data hardening — dynamic primary test list with orphan tests and safe-storage/empty-catch logging (PR #50), removal of `eval` / `new Function` from `model.ts` / `occasions.ts` with tighter CI (PR #51), and lv-kit 2026.12.57 sync plus the `check-redlines` gate (PR #52); user Markdown, budget JSON and local storage formats unchanged.
- **v2026.12.56 (2026-12-29)**: production CSS equivalent slimming (`dist/index.css` 859,932 → 837,591 B, -22,341 B; zero diffs across 20 desktop/mobile light/dark computed-style groups), F5 lunar table fix for 1933/2060 (60 solar days off by one day), and mobile accessibility/contrast close-out (AXE-CHECKIN-01 quick-dialog localized `aria-label`, AXE-CHECKIN-02 light mobile topbar date >5.6:1); budget JSON, lv-kit and local storage formats unchanged.
- **v2026.12.54 (2026-12-28)**: Direct Backfill button beside the selected day in the review calendar (44×44 button preselects fillable items and opens the existing batch-backfill preview, reusing single/batch backfill, matrix backfill and undo flows) and siyuan 1.3.0 compatibility (`FormData` and nullable `openTab` return types).
- **v2026.12.51 (2026-12-28)**: Mobile walkthrough fixes (single-line 390×844 receipts, leaner tags/top space, 44×44 receipt undo hit area and mobile audit clearance), read-only kernel MCP `lv_checkin` (`stats` / `list_items` / `get_item_history` / `list_occasions`, hardened read-only SQL guard and goja kernel bundle), and lv-kit 2026.12.51 hardening sync (PR #10).
- **v2026.12.50 (2026-12-27)**: Track 2 release for Lv Check-in — bare-Chinese 22→0, non-first-card primary CTA real-kernel verification and the 390×844 mobile bottom undo toast occlusion fix.
- **v2026.12.48 (2026-12-27)**: Track 0 stabilization batch for Lv Check-in — UI modernization pilot, mobile 390 polish, shared lv-kit T0 sync (`getDoc()` and `lv-kernel-mcp.ts`) and docs/verification.
- **v2026.12.43 (2026-12-25)**: Wave 1 core UX for Lv Check-in — check-in receipt undo window extended to 6s with hover/focus pause, Yesterday/Day-before backfill presets with a native date picker, poll-free More → Settings, and native forward/back tab history restoring page and scroll position; budget JSON and local storage formats unchanged.
- **v2026.12.42 (2026-12-25)**: maintenance patch (8-repo unified): More page no longer depends on the lazy page-nav chunk, keeping entries usable when it fails/offline.
- **v2026.12.41 (2026-12-25)**: Wave1 budget slimming: lazy `page-nav` chunk (main gzip 678,698→663,110 B) with load-failure fallback and click retry.
- **v2026.12.40 (2026-12-24)**: UI detail polish P0/P1: narrow editor pages skip the inline reminder digest, yearly/monthly/weekly heatmap roving keyboard, 112px narrow dock today search, mobile yearly heatmap fade and swipe hint, streak-freeze dialog 44px/16px classes, inline digest role=status + aria-live; version and release materials synced, budget JSON and local storage formats unchanged.
- **v2026.12.39 (2026-12-24)**: Experience second batch: narrow reminder digest as an in-page card, dismissible inline default-off notice, mobile topbar date/weekday, complete Chinese/English runtime feedback i18n and two static contract alignments; version and release materials synced, budget JSON and local storage formats unchanged.
- **v2026.12.38 (2026-12-24)**: Experience first batch: session drafts for inline review notes per eventId, the Today card ⋯ menu Backfill (pick date) and one-time gesture tip, and light confirmation before batch complete/skip/archive with whole-batch undo; synced `src/version.ts` and release materials; budget JSON and local storage formats unchanged.
- **v2026.12.37 (2026-12-23)**: Shared AI security fixes and WP-11 legacy zero: 4 AI security fixes, all 8 legacy chunks rebuilt deterministically from TS, B-01 capture security fix and focus-trap fix, and `release.yml` switched to the organization's reusable-plugin-release template.
- **v2026.12.36 (2026-12-22)**: Shared-base batch 0 security hotfix and danger-confirm focus fix: danger confirm dialogs focus Cancel first; syncs vault / reconcile / Block Assistant / Compass / AI / notice center and release gates; user Markdown, budget JSON and local storage formats unchanged.

- **v2026.12.34 (2026-12-21)**: Accessibility & contrast close-out: weekly-load empty-state note and review-calendar freeze mark raised to 12px, ordinary text switched to contrast text variants, and the four-skin cascade matrix locked (2/2).
- **v2026.12.28 (2026-12-18)**: Synced shared K-01/K-02: notice-kit zero-behavior slimming, Compass lazy chunk `lv-kit-capture.js`, backup/restore moved into `lv-kit-vault.js`, `publish.resources` and K-01 type predicates updated.
- **v2026.12.22 (2026-12-17)**: Today A-CK-01 hero/first-card CTA dedupe, A-CK-02 secondary copy ≥12px, A-CK-05 empty-digest reminder slot persisted; gzip 663,308 B (net -113 B).
- **v2026.12.21 (2026-12-17)**: Shared safe confirm keyboard (P0), honest "complete all today's tasks" copy, notice center, AI/block-assistant and governance gates; check-in sync churn fixes and mobile home UI fixes.
- **v2026.12.19 (2026-12-16)**: Occasions mobile Compact 2.0, storage lock timeout race (M-10), async entry tabs (M-19), ICS/templates/streak, Today first-screen and wording alignment, Compass D4.
- **v2026.12.18 (2026-12-15)**: DK1 undo/LifeLog consistency, DK2 reconcile backfill, DK3 LifeLog queue split, GH7 preference merge pilot, GH6 3.8 notice, release/test gates.
- **v2026.12.17 (2026-12-14)**: EN-wire hooks, mobile `dvh` and 44px targets (OPT-11a), i18n aliases/language keys (OPT-11b), OPT-02 data consistency close-out, context-menu Esc fix.
- **v2026.12.14 (2026-12-11)**: At-most habits distinguish holding/settled, v5 undo bridge, 3.9 encrypted-notebook fail-closed writes, shared encrypted-notebook adapter and shared AI router fallback.
- **v2026.12.13 (2026-12-11)**: Unified 8-plugin version; no feature changes, carries over the previous release and syncs docs/release materials.
- **v2026.12.4 (2026-12-02)**: Ecosystem Wave 2 upgrade, UI audit P0 fixes (privacy notice/buttons/micro-reflection dialog), and `lv-kit` AV primary-key/diagnostic separation.
- **v2026.12.3 (2026-12-02)**: Cross-version `lv-kit` style isolation and Compass self-healing.
- **v2026.12.2 (2026-12-02)**: Wave 1B monthly event sharding, `occasions` single-channel sync, `lifelogJournal` governance, minimal `doc#59` notifications.
- **v2026.12.1 (2026-12-02)**: Wave 1A hardening: unforgeable ecosystem bridge credentials, re-entrant cross-window mutex, empty-diary cleanup wizard.
- **v2026.12.0 (2026-12-01)**: Safety hemostasis and base consistency; stricter occasion/entry guards and fail-closed notebook probing.
- **v2026.11.1 (2026-11-30)**: v4.1 unified calendar milestone; task-block toggle concurrency lock, i18n skip-label semantics, freeze cap, unit conversion and outbound URL allowlist.
- **v18.46.12 (2026-11-30)**: v4.0.1 base toggles persisted to SiYuan disk, block-assistant `make-superblock-card`, and single-line Today skip/resume button adaptation.
- **v18.46.11 (2026-11-30)**: v4.0 main bundle -1.04 MB, removed sync `window.confirm`, fail-closed incremental sync, kit upgrade.
- **v18.46.10 (2026-11-30)**: v3.1 cross-plugin birthday/streak checks, block-assistant Plan B, real-device and narrow-desktop fixes.
- **v18.46.9 (2026-11-29)**: Occasion purification and 4-tab navigation, freeze-badge isolation, cross-day LifeLog idempotency, v210 kit and third-round UI/block-assistant cleanup.
- **v18.46.8 (2026-11-28)**: v200 kit slimming, native Compass icon, cross-device snapshot vault, AI privacy gate.
- **v18.46.7 (2026-11-27)**: Light flat single-palette yearly heatmap (WCAG L4 ≥5:1), multi-round walkthrough fixes, zero Protyle DOM residue.
- **v18.46.6 (2026-11-26)**: Ecosystem refactor milestone: shared hubs, four-level folded daily-note zone, AI waiting and duplicate-diary tri-state mutex, 60fps performance.
- **v18.46.5 ~ v18.46.2 (2026-11-26 ~ 11-13)**: Micro-reflection and review matrix, AI wait-card lifecycle, startup storage slimming, settings form normalization, Compass topbar anti-jump, notification dedupe/mute, mobile adaptation.

> 📌 Full history: [CHANGELOG.md](./CHANGELOG.md).

</details>

![Live Demo](assets/demo-siyuan-checkin.webp)

> 📺 Full interactive guides & HD video walkthroughs: [Lv Check-in Official Docs](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇) · [Ecosystem Integration Guide](https://docs.68298100.xyz/40-插件联动指南)

---

## 🐴 XiaoLv Plugin Ecosystem

Lv Check-in is one of the 8 official marketplace plugins in the XiaoLv ecosystem. All plugins share Lv Compass (persistent topbar hub), workspace-wide penetration search, and unified backup/restore:

| Plugin | Core Purpose | Marketplace / Repository |
| :--- | :--- | :--- |
| **Lv Check-in** | Local-first habit tracking, schedule reminders, and multi-dimensional yearly heatmaps | [`siyuan-checkin`](https://github.com/xiaolv-suite/siyuan-checkin) |
| **Lv Home** | 1-to-1 household archives, expiry alerts for licenses/policies, and LifeLog sync | [`siyuan-home`](https://github.com/xiaolv-suite/siyuan-home) |
| **Lv Contacts** | One-person-one-doc PRM, offline map, and pre-meeting briefs | [`siyuan-contacts`](https://github.com/xiaolv-suite/siyuan-contacts) |
| **Lv Glean** | Deep reading of clippings, grounded library Q&A, and four academic citation styles | [`siyuan-glean`](https://github.com/xiaolv-suite/siyuan-glean) |
| **Lv Cards** | Native FSRS scheduling, SiYuan 3.9 V2 compatibility, and fast card authoring | [`siyuan-lv-cards`](https://github.com/xiaolv-suite/siyuan-lv-cards) |
| **Lv Exam** | Full mock exam rooms, targeted wrong-answer drills, and A4 two-column printing | [`siyuan-exam`](https://github.com/xiaolv-suite/siyuan-exam) |
| **Lv Common** | Native block snippets, dynamic variable templates, snippet nesting, and safe clipboard history | [`xiaolv-common`](https://github.com/xiaolv-suite/xiaolv-common) |
| **Lv Speed Switch** | Instant tab switching, snippet stack, Snippet Studio, and smart Floating Ball | [`siyuan-speed-switch`](https://github.com/xiaolv-suite/siyuan-speed-switch) |

💬 **Official community & feedback QQ group**: **871707735** (developers online; bug reports, usage feedback, and feature ideas welcome).

---

## 🎯 What Problem Does It Solve?

In personal knowledge and growth management, habit streaks and schedule reminders are often cut off from notes—either locked into an external app that may shut down or leak private habits, or kept in manual tables that cannot compute streaks or send periodic reminders.

| Pain Point | External Apps / Manual Tables | Lv Check-in Solution |
| :--- | :--- | :--- |
| **Data ownership & privacy** | External habit apps can shut down, change pricing, or expose private lifestyle data. | **100% local-first**: all data stays in the SiYuan workspace, with no external cloud dependency; export and back up anytime. |
| **Streak stats & motivation** | Manual tables are tedious and cannot compute streaks, causing drop-off. | **Automatic stats & positive feedback**: NextHero card, 38px streak counter, multi-dimensional yearly heatmap, and weekly trend line. |
| **Habits separated from occasions** | Habits live in one app and anniversaries/deadlines in another, easy to forget. | **Unified habits & occasions**: solar/lunar conversion, countdowns, recurring expense reminders, in-place completion, and one-click conversion to habits. |
| **Multi-source manual entry** | WeChat Read, workouts, etc. require copying data into notes by hand. | **Ecosystem automation**: ingest WeChat Read, iOS Health/Shortcuts steps and weight, SiReader, SiPlayer, and LifeLog into daily notes. |

---

## 🌟 Key Features

- **🎯 Five habit types**: binary (done/not done), duration (minutes/Pomodoro), count (water glasses/squats), quantity (weight/spending), and at-most / quitting limits (sugar/screen time).
- **🤖 AI natural-language draft (local-first)**: type "drink 2000 ml water daily" or "read English 3 times a week" in the create box; the system infers type, frequency, and numeric target locally with zero network leakage.
- **☀️ Modern Today console**: NextHero guide card, two-tone semantic color roles, light canvas with floating white cards, and morning/afternoon/evening grouping.
- **📊 Deep weekly review & analytics**: yearly heatmap, cross-habit trend comparison, guided weekly review, and structured Markdown export to daily notes.
- **📅 Occasions & countdowns (Occasions 2.0)**: solar/lunar conversion, birthday and anniversary countdowns, one-off reschedule, and alignment with Task Horizon `v3.3.6` monthly calendar.
- **🐴 Shared ecosystem hub**: Lv Compass and Quick Action Dock (20 actions / 3 scenes / short aliases / custom workshop), minimalist notice center, `Alt+B` Block Assistant, cross-plugin IFTTT automation, `lvAiGate` privacy gate, and Today ecosystem activity stream.

---

## 🖥️ Panels & Navigation

| Panel | Icon | How to Open | Core Role & Scenario |
| :--- | :---: | :---: | :--- |
| **Today** | ☀️ | Default home / `Alt+Shift+C` | Main action console: NextHero card, progress rings, pending items, completed list, focus floating bar, and occasion banner. |
| **Review** | 📊 | Topbar Review entry | Reflection and stats hub: Overview (trends/weekly review/denominators), Records (history filters, backfill, undo), Analysis (comparisons/heatmap/LifeLog timeline). |
| **Insights** | 🔍 | Click a single card / navigation | Per-habit checkup: 84-day status grid, weekly trend changes, habit maturity scale, and tailored coaching advice. |
| **Occasions** | 📅 | Topbar navigation | Date and countdown management: anniversaries, lunar birthdays, one-off deadlines, in-place completion, reschedule, and conversion to long-term habits. |
| **Archived** | 📦 | More menu | Disabled and archived item library: inspect historical rules, preview restoration schedules, permanently delete, or restore. |
| **Settings** | ⚙️ | Topbar gear | System preferences and integration hub: appearance, reminder times, external sources, document output, and multi-bucket backup isolation. |

---

## 🚀 3-Step Quick Start

1. **Create your first habit**: click the topbar icon or press `Alt + Shift + C`, click **+ New Item**, type `drink 2000 ml water daily`, click **Smart infer**, then **Save Item**.
2. **Check in on Today**: on the Today panel, click the quick increment chip `+250ml` or the primary check-in button to light up the progress bar.
3. **Review streaks and heatmaps**: switch to **Review**, check the consecutive streak in **Overview**, and view the yearly heatmap in **Analysis**.

---

## 📦 Installation

### Method 1: SiYuan Marketplace (Recommended)
1. Open SiYuan `Settings → Marketplace → Plugins`;
2. Search for **Lv Check-in** (`小驴打卡` or `siyuan-checkin`);
3. Click **Download** and **Enable**; the plugin icon appears in the topbar.

### Method 2: Manual Offline Install
1. Download the latest `package.zip` from [Releases](https://github.com/xiaolv-suite/siyuan-checkin/releases);
2. Extract it to `<workspace>/data/plugins/siyuan-checkin`;
3. Restart SiYuan and enable the plugin in `Settings → Plugins`.

---

## ⚙️ Settings Reference (Defaults & Impacts)

All configuration is stored in local plugin files and takes effect in real time:

| Section | Setting | Key / Options | Default | Recommendation & Impact |
| :--- | :--- | :--- | :---: | :--- |
| **Appearance & Operation** | Theme style | Follow system / Light / Dark | `Follow system` | Integrates with the SiYuan theme; dark mode aligns with softer night tones. |
| **Appearance & Operation** | Opening form | Dialog size / Dedicated tab | `Quick dialog` | Adjust dialog size or keep it in a dedicated SiYuan tab; palette options include Lavender/Ocean/Forest/Sunset. |
| **Motion & Performance** | Reduced motion | `reducedMotion` | `Off` | For low-end devices or e-ink screens, removes card flip and fluid zoom transitions. |
| **Preference governance** | UI state reset | Reset display preferences | `One-click reset` | Restore default column widths and expanded/collapsed states if UI state gets abnormal. |
| **Reminder scheduling** | Daily check-in reminder | `dailyReminderEnabled` | `On` | Checks today's pending tasks and occasions at startup; quiet hours default to `22:00–07:00`. |
| **External automation** | WeChat Read ingestion | `weread.enabled` | `Off` | When enabled, counts daily WeChat Read minutes (default threshold 30 minutes) toward matching habits. |
| **External automation** | Health data inbox | No in-plugin config key | — | iOS Shortcuts or Quartz/Quicker write steps and weight into a designated inbox document; the plugin never accesses HealthKit directly and has no `healthKit.enabled` key. |
| **Document linkage** | Diary report write-back | `diaryReport.enabled` | `Off` | Writes today's completed check-ins and notes into a SiYuan daily-note block before bed. |
| **Backup & security** | Multi-bucket versioned backup | `dataBackupEnvelope` | `Manual / Auto` | Generates a standard JSON master backup and an Envelope restore archive containing full configuration. |

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action | Context |
| :--- | :--- | :--- |
| `Alt + Shift + C` | Open/close the quick check-in dialog (desktop can use a dedicated tab) | Global |
| `Alt + B` | Open the Lv Block Assistant for the selected block (enable first in Compass/Block Assistant settings) | Selected editor block (desktop) |
| `Alt + 1` ~ `Alt + 9` | Quick-record item #1 to #9 (duration/Pomodoro items start focus) | Today view (desktop) |
| `J` / `K` (or `↓` / `↑`) | Move focus down/up in the Today card list | Today view (desktop) |
| `E` | Open the editor page for the currently focused item | Today view (desktop) |
| `Alt + ↑` / `↓` | Reorder focused items in manual sort mode | Today view (desktop) |
| `Enter` | Trigger smart draft or focus the sole match in the Today search box; submit exact-entry/note inputs (IME-safe) | Search box / exact-entry box |
| `Esc` | Exit search, dismiss dropdown candidates, or close the active overlay | All dialogs and inputs |

---

## 🔒 Storage & Privacy

- **Local storage location**: `data/storage/petal/siyuan-checkin/`
  - `store.json`: core habit library, configuration, and `events[]` monthly shard index (`event-shards.ts`);
  - `occasions.json`: important dates and countdown items;
  - `view-preferences.json`: panel column widths, sorting, and display preferences;
  - `reminders.json`: reminder slots and quiet-hour state;
  - `ai-draft-history.json`: local AI draft rule history.
- **Cross-device recovery & AI privacy gate**:
  - `lvSnapshotVault` writes per-device shards to `/data/storage/petal/xiaolv-suite/vault/devices/<deviceId>/` (`manifest.json` + `siyuan-checkin.lvsnap.gz`), automatically stripping credentials and preventing empty-library overwrites;
  - `lvAiGate` supports a one-click "SiYuan Built-in AI Only" policy in Lv Compass to prevent unauthorized outbound AI requests.
- **Zero telemetry**: 100% open source, with no analytics SDK or external tracking. Outbound network calls happen only for an explicitly configured integration.
- **Export & migration**: standard formats are always inspectable; see [Export Formats](docs/export-formats.md) and [Data Identity & Merge Contract](docs/identity-and-merge.md).

---

## ❓ FAQ & Troubleshooting

- **Q1: I checked in by mistake—can I undo?**
  **A: Yes, anytime.** After recording, the card immediately shows **Undo**; you can also open **Review → Records**, click the delete icon on the log row, and a tombstone is written so streaks and reports roll back immediately.
- **Q2: How do I restore data on a new computer or after reinstalling?**
  **A: Restore from backup files.** Data lives in `data/storage/petal/siyuan-checkin/`. Use **JSON Master Backup** for core data migration, or **Multi-bucket Backup Envelope** for full templates, occasions, and settings.
- **Q3: Why do external integrations (WeChat Read/Health/YeGui) show no records?**
  **A: Check three things:** 1) the item unit matches (reading time in minutes, steps in steps, weight in kg); 2) the source switch is enabled and credentials are valid; 3) click **Fetch now** / **Read now** to see the specific error code.
- **Q4: Does AI smart drafting send my personal notes or private data to the cloud?**
  **A: Never.** Drafting defaults to local deterministic rule inference with zero network requests and no fees; even "Copy Prompt" only packages the current input box text, never note bodies, check-in history, or API keys.

---

## 🔌 Compatibility & Development

- **Minimum SiYuan version**: `SiYuan v3.8.4` (desktop, mobile, and sidebar Dock supported).
- **Automated test chain**: run locally with `pnpm test`, `pnpm run test:ui`, `pnpm run test:v18`, and the full test suite.
- **Docs & guides**: tutorials and videos at [Lv Check-in Official Docs](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇); version history in [CHANGELOG.md](CHANGELOG.md); contracts in [Export Formats](docs/export-formats.md), [Identity & Merge](docs/identity-and-merge.md), [v2.0 Migration Notes](docs/v2.0-migration-notes.md), historical [v2.0 Change Log](docs/v2.0-change-log.md), and [UI Roadmap Archive](docs/archive/ui-redesign-roadmap.md).

---

## 📄 License

[MIT License](LICENSE) · Free to use, adapt, and share; your data always belongs 100% to you.
