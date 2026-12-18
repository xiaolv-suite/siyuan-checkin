<div align="center">

<img src="icon.png" width="88" alt="Lv Check-in Logo" />

# Lv Check-in

**A Local-First Habit Tracking, Event Countdown & Review Console for SiYuan**

Record your actions once, then track, review, and correlate them with your notes—all with verifiable, local-first data.

**Current version: 2026.12.28** ｜ [📖 Official Docs](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇) ｜ [简体中文](README.md) ｜ [Changelog](CHANGELOG.md)

[![Latest Release](https://img.shields.io/github/v/release/xiaolv-suite/siyuan-checkin?display_name=tag&sort=semver)](https://github.com/xiaolv-suite/siyuan-checkin/releases/latest) [![Docs](https://img.shields.io/badge/Docs-docs.68298100.xyz-5e59cb)](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇) [![License](https://img.shields.io/github/license/xiaolv-suite/siyuan-checkin)](LICENSE)

[📖 Official Docs](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇) · [Latest Release](https://github.com/xiaolv-suite/siyuan-checkin/releases/latest) · [Release Notes](CHANGELOG.md)

<br/>

<img src="preview.png" alt="Lv Check-in Preview" width="880" />

</div>

---

## 🚀 What's New in v2026.12.28 (Shared Base K-01/K-02 Chunk Sync)

> Follows v2026.12.22. No new features: syncs the shared lv-kit K-01 notice-kit zero-behavior slimming and the K-02 Compass `lv-kit-capture.js` lazy chunk (backup/restore moved into `lv-kit-vault.js`); user Markdown, local storage formats and budget baselines are unchanged, and Stage 1 items are deferred by the cut line.

### Highlights in v2026.12.28

- **Shared base (K-01/K-02)**: zero-behavior slimming of `lv-notice-kit`; Compass splits out `lv-kit-capture.js` with backup/restore in `lv-kit-vault.js`; `publish.resources` updated and K-01 type predicates synced.
- **Checks**: `pnpm check`, `pnpm test`, `pnpm build`, `pnpm run check:bundle`, `pnpm run check:release` results per release record.

## 🚀 Previous Release (v2026.12.22 · Today Page Close-out: Hero/First-Card CTA Dedupe, 12px Secondary Copy & Empty-Digest Reminder Slot)

> Follows v2026.12.21. This release focuses on the Today page experience and stability: when the hero points to the first visible card on the first screen the duplicate primary check-in CTA becomes a locate-to-task scroll anchor, secondary copy on the Today page is raised to at least 12px, and empty-digest reminder slots stop reading storage/locking every minute; user Markdown and local storage formats are unchanged.

### Highlights in v2026.12.22

- **A-CK-01 hero/first-card dedupe**: when the hero next step points to the first visible card, the card keeps its own check-in action and the hero primary button becomes a locate-to-task scroll anchor; different-task, collapsed-first-card and mobile paths stay operable; adds bilingual `today.heroLocate`.
- **A-CK-02 legibility ≥12px**: secondary copy across the Today page (eyebrow, overview, reminders, weekly load, day cells, groups, recent records, empty states, mobile filters and LifeLog rows) is raised to 12px.
- **A-CK-05 empty-digest reminder slot**: empty digests also record the day's slot delivery marker once; once in-memory state shows the slot delivered, the per-minute poll skips storage locks and disk reads; later slots and cross-day reset semantics are unchanged.
- **Budget net decrease**: three unused historical i18n keys were removed to offset JS growth without touching budget baselines; gzip 663,308 B (net -113 B) stays within the 669,061 B ratchet (above-warn 660,000 B policy unchanged).

### Highlights in v2026.12.21

- **Safe confirm keyboard (P0)**: danger confirmations focus Cancel first; Enter on Cancel/Close/outside the dialog does not confirm and Esc cancels; protects clearing notice history, completing all today's tasks and new daily note confirmations.
- **Honest "complete all today's tasks" copy/receipt**: the badge count (which may include make-up chances) is no longer presented as the number to complete; zero pending skips the continue confirmation; success offers a real "open check-in" action, failures give an error receipt and no batch undo is promised.
- **Notice center**: dynamic source filters and clear-read (keeping unread, including muted-category items), corrected source name and error filter, action buttons meeting font/touch-size requirements.
- **Search/quick actions/settings/recovery**: clickable search relay with query restore; renamed and routed quick actions keeping legacy aliases; 9 settings sections with deduped mobile entry; M-23 restore checksum fail-open fix, export failure list entry and restore result panel.
- **AI honest copy & block assistant**: honest copy for key storage/clear-key, public-pool four-PII masking scope and custom-channel masking limits; contacts multi-candidate/conflict status dispatch, de-gleaned read-only AI companion and Alt+B rebind yielding to native backlinks.
- **Governance gates**: release-gate kit drift and recursive `:has(` scanning truth fixes; real dist-chunk smoke in check-kit; down-only artifact baselines and artifact-meta version checks.

- **Check-in sync churn fixes**: `checkin-store-backup` skips identical history, throttles routine changes to 10 minutes while destructive delete/import/restore operations still force a rollback point, and keeps only the latest restore point (old 3 snapshots converge to ~66 KB on the next real change); `checkin-bypass-pending` skips `saveData` for empty/duplicate payloads and only writes when pending data exists.
- **Check-in mobile home UI fixes**: the mobile top-bar progress capsule uses a non-overflowing 3-column grid; the redemption backfill card keeps its vertical mobile layout with visible hints; the bottom bar enforces a 16px safe-area floor with 44px buttons and the FAB is raised to 70px.

### Highlights in v2026.12.19

- **Occasions mobile Compact 2.0**: card height drops from 266px to 164px and the floating action button no longer covers forms; closing Occasions clears leftover global classes.
- **Storage lock race (M-10/CK-03)**: the lock timeout now only bounds waiting for the lock; once granted, long operations are no longer aborted and unlocked early; wait-timeout and no-lock fallback behavior are unchanged.
- **Async entry tabs (M-19/CK-01/02)**: Occasions, quick record and settings entries wait for the tab to open before switching pages or showing settings across all roots, so slow tabs no longer land on the wrong page.
- **ICS / templates / streak**: single-pass ICS unescaping and a fuller dedupe key; template schedule whitelist and length bounds, with replace-import keeping note/createdAt; monthly streak repair counts use the event index.
- **Today first screen & wording**: tighter stats card, backfill bar and reminder spacing, a single-line mobile backfill bar with 44px buttons; consistent "done X / due Y" wording where held/skipped items are not due; mobile labels and ring progress are at least 12px.
- **Shared base (Compass D4)**: syncs lv-kit Compass quick-bar rename/confirm, notification count and clear-all confirmation, and search-scope/truncation notes.

### Highlights in v2026.12.18 (Undo/LifeLog Consistency, Reconcile Backfill & 3.8 Notice)

- **Undo & LifeLog consistency (DK1)**: when undo save fails, the pending LifeLog write is restored and its pending state persisted for restart replay; a fast second undo falls back to the in-memory block map and serializes write with attrs/delete so no orphan LifeLog row is left; a successful queue write cleans leftover `checkin-bypass-pending` data.
- **Reconcile backfill (DK2)**: `onDataChanged` merges local completion/greeting skips instead of letting a stale remote snapshot overwrite them; across-midnight backfill keeps the noon anchor and rejects future dates; contacts linkage writes an explicit `ref` and stays idempotent across multiple occasions on the same day, repeated triggers/undo and restarts.
- **LifeLog queue split (DK3)**: the serial write-queue gate is extracted unchanged to `features/lifelog-queue.ts` (cancel/undo/unload decided when a turn runs, failure isolation, FIFO); new unit and replay tests cover replay-once after reload.
- **Preference merge pilot (GH7)**: three-way set merges become deletion-aware; device-layout fields do not participate in cross-device merge; remote `wereadIntegration` credentials are excluded; unknown non-sensitive preference keys pass through.
- **3.8 compatibility notice (GH6)**: 3.8 shows "encrypted-notebook write blocked / read-only check unavailable", 3.9 stays unchanged, copy goes through i18n; two encrypted-notebook regressions join the default test chain.
- **Shared base & gates**: syncs lv-kit 2026-12-14 (with the `./lv-safe-mode` test stub and LP3 fixes); GH2 release provenance, the GH4 T-1650 benchmark fixture fix and the GH3 retired-surface capability negotiation.
- **Checks**: `check` / `test` / `build` / `check:bundle` / `check:release` are green.

### Highlights in v2026.12.17 (Stability & Compatibility)

> Follows v2026.12.14. Adds EN-wire hooks, mobile/i18n compatibility and OPT-02 data consistency, plus the context-menu Esc fix and aligned CI checks.

- **EN-wire**: a Doctor probe on the diary write target, a pre-import snapshot, an encrypted-notebook library banner, and a `getMockScores` read-only allowlist entry; no new write paths.
- **Mobile (OPT-11a)**: popovers and drawers gain `dvh` fallbacks and ≥44px primary touch targets; form controls use an explicit 16px scope so mobile focus does not zoom.
- **i18n (OPT-11b)**: build aliases plus `plugin.json` language keys let SiYuan locales resolve directly, with Chinese/English keys aligned.
- **Data consistency (OPT-02)**: L0 residue closed out (local deviceId, shard month, guarded JSON, occasion unload cleanup); LifeLog reconcile, holding split, diary default-off and the undo window share one stance, with the CSS baseline at 3,250.
- **Fixes & gates**: the context menu registers `lvSurfaceStack` so the error capsule no longer swallows Esc (a11y T-1606); CI reads `package.zip` entries in-process and aligns test isolation with stale gates.

![Live Demo](assets/demo-siyuan-checkin.webp)

> 📺 Full interactive guides & HD video walkthroughs: [Lv Check-in Official Docs](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇) · [Ecosystem Integration Guide](https://docs.68298100.xyz/40-插件联动指南)

---

## What Problem Does It Solve?

In personal knowledge and habit management, check-in records are often isolated from the note-taking environment. Using external cloud apps risks vendor lock-in and privacy leaks, while manual tables in notes lack automated streaks, stats, and periodic reminders.

**Lv Check-in** brings the complete growth and action loop inside SiYuan:
- **Action Recording**: 5 flexible habit types to fit any tracking need;
- **AI Natural Language Draft**: Describe a habit in one sentence; configuration is inferred 100% locally with zero external network leakage;
- **Visual Motivation**: NextHero guidance, 38px tabular metrics, floating card architecture, and strict two-tone operational vs achievement semantic coloring;
- **Periodic Review**: Multi-level yearly heatmaps, cross-item trend comparisons, and guided weekly reviews;
- **Local-First Privacy**: 100% stored on your local disk with zero telemetry, zero cloud accounts, and zero tracking.

---

## Key Features

- **Five Habit Types**:
  - **Binary**: Yes/No completion (morning stretch, drink water, tidy desk);
  - **Duration**: Focus timer and minute recording (deep work, reading, workout);
  - **Count**: Cumulative tally (water glasses, pushup sets, breaks taken);
  - **Quantity**: Custom metric units (running km, vocabulary words, ml water);
  - **At-Most (Abstinence)**: Set an upper limit; 0 records means success, celebrating streak milestones without pressure.
- **AI Natural Language Draft (Local-First)**:
  - Enter natural phrases like "Morning run 30 minutes every day" or "Read 20 pages before bed"; rules are parsed into form fields in seconds;
  - Automatic boundary discrimination between habits (Checkin Item) and one-time dates (Occasion);
  - Capped at maximum 2 structured candidates for multi-modal habits to eliminate conversational fatigue;
  - Dual fallback for privacy: one-click self-contained prompt copying and deterministic offline rule inference.
- **Modern Today Action Console**:
  - **NextHero Card**: Highlights the single most important next action at the top;
  - **Two-Tone Color Semantics**: Operational controls use the theme Accent color; positive streaks and achievements exclusively use warm amber gold (+30° hue shift);
  - **Floating Micro-Surfaces**: Tinted canvas with 20px rounded floating white cards and multi-diffuse ambient shadows;
  - **Time Slots & Groups**: Morning, afternoon, and evening grouping with collapsible sections.
- **Review & Analytics Hub**:
  - **Yearly Heatmap**: Adaptive 4-level color gradients visualizing consistency throughout the year;
  - **Cross-Item Trends**: Compare trajectories of multiple habits sharing the same unit;
  - **Guided Weekly Review**: 3-step structured review (fact checking -> friction note -> next week's micro-adjustment) with Markdown export.
- **Occasions & Countdowns**:
  - Track birthdays, anniversaries, exams, medical checkups, and deadlines with solar and lunar calendar support;
  - Automatic countdown calculations, milestone badges ("100 days milestone"), and cycle progress bars;
  - In-place completion, single-instance rescheduling, and one-click conversion to ongoing check-in habits.
- **Integrations & Note Automation**:
  - **Automated Ingestion**: Seamlessly connect WeChat Read (reading duration, finishes, notes), Apple Health / Shortcuts (steps, weight), SiReader, SiPlayer, and YeGui LifeLog;
  - **Document Output**: Append check-ins to daily notes or maintain resident summary blocks in specified documents;
  - **Questionnaire Journal**: Built-in 3-minute prompts (gratitude, daily reflection) that save answers into journal blocks.
- **Ecosystem Federation & Omnisearch**:
  - **Omnisearch Bus**: Fast federated search across habits, daily log entries, and occasions with direct block linking;
  - **Automation Rules Engine**: IFTTT-style cross-plugin trigger and action execution (e.g. butler expiring items to check-in todos);
  - **AI Habit Resilience Coach**: In-depth 30-day analytics identifying weakest days with compassionate behavioral design guidance;
  - **Ecosystem Activity Stream**: Unified timeline consolidating activities across the series with one-click bedtime journal export.

---

## Installation

### Method 1: SiYuan Marketplace (Recommended)
1. Open SiYuan, navigate to **Settings** -> **Marketplace** -> **Plugins**;
2. Search for **小驴打卡** or **siyuan-checkin**;
3. Click **Install** and **Enable**.

### Method 2: Manual Offline Installation
1. Download `package.zip` from the [Releases](https://github.com/xiaolv-suite/siyuan-checkin/releases) page;
2. Extract the archive and rename the folder to `siyuan-checkin`;
3. Copy the folder to your SiYuan plugin directory:
   - Windows: `C:\Users\<username>\Documents\SiYuan\data\plugins\siyuan-checkin`
   - macOS: `~/Documents/SiYuan/data/plugins/siyuan-checkin`
   - Linux: `~/.config/siyuan/data/plugins/siyuan-checkin`
4. Restart SiYuan and enable the plugin in **Settings** -> **Plugins**.

---

## 3-Step Quick Start

### 1. Create your first habit
1. Click the Lv Check-in icon in the top bar or press `Alt + Shift + C`;
2. Click **+ New Item**, and type `Drink 2000 ml water daily` in the draft box;
3. Click **Generate Draft**; the system automatically fills in "Drink Water", Quantity type, 2000 target, and ml unit;
4. Click **Save Item** at the bottom.

### 2. Check in on the Today console
1. Return to the **Today** view;
2. Click the quick chip `+250ml` or click the primary record button to log your intake;
3. Reach the 2000ml goal, and the card instantly celebrates completion!

### 3. Review consistency and heatmaps
1. Switch to the **Review** panel;
2. Check your active streak in the **Overview** section;
3. Navigate to **Analysis** and watch your daily green square light up on the yearly heatmap!

---

## Panel Structure & Navigation

| Panel | Icon | Purpose |
| :--- | :---: | :--- |
| **Today** | ☀️ | Primary action console: NextHero card, progress rings, todo items, completed list, focus strip, and occasion banners. |
| **Review** | 📊 | Analytics and reflection: Overview (trends/weekly review/denominators), Records (historical logs, backfill, undo), and Analysis (heatmaps/comparisons). |
| **Insights** | 🔍 | Single-habit deep dive: 84-day status grid, weekly trends, habit maturity timeline, and actionable coaching tips. |
| **Occasions** | 📅 | Date countdowns and reminders: Manage anniversaries, solar/lunar events, reschedule, and convert to recurring habits. |
| **Archived** | 📦 | Inactive habit archive: Inspect historical rules, preview reactivation schedules, restore or permanently delete. |
| **Settings** | ⚙️ | Central configuration: Appearance, reminder slots, external sources, document outputs, and multi-bucket backup isolation. |

---

## Settings Reference (Defaults & Impacts)

Accessible via **More** -> **Settings**, organized into four clear sections:

### 1. Appearance & Operations
- **Theme (`appearance`)**: Follow system (`system`), light (`light`), or dark (`dark`). Default: `system`.
- **Color Palette (`themePalette`)**: Lavender (`lavender`), Ocean (`ocean`), Forest (`forest`), Sunset (`sunset`). Default: `lavender`.
- **Opening Mode (`defaultOpenMode`)**: Quick Dialog (`quick`) or Dedicated Tab (`tab`). Default: `quick`.
- **Reduced Motion (`reducedMotion`)**: Minimizes UI animation durations. Default: detects system preference.

### 2. Reminder Scheduling
- **Daily Reminders (`dailyReminderEnabled`)**: Master reminder switch. Default: enabled.
- **Reminder Slots (`reminderSlots`)**: Default is empty (one summary notification upon SiYuan startup). Can specify clock times like `09:00` or `21:00`.
- **Quiet Hours (`quietHours`)**: Default: `22:00 ~ 07:00`. Mutes notification popups during resting hours.

### 3. External Automatic Sources
- **WeChat Read (`weread`)**: Default: disabled. Ingests daily reading minutes (requires minute-unit item), finish marks, and notes. Default threshold: 30 minutes.
- **iOS Health Shortcuts (`health`)**: Default: disabled. Ingests steps (requires step-unit item) and weight (requires kg-unit item).
- **YeGui LifeLog (`yeguif`)**: Default: disabled. Reads paragraph notes and maps them to habits, supporting up to 200 mappings.

### 4. Document Output & Data Protection
- **Daily Note Report (`diaryReport`)**: Default: disabled. Appends summary of completed items to today's daily note on demand.
- **Resident Summary Block (`summaryResident`)**: Default: disabled. Keeps an updated check-in summary in a specific block.
- **Master JSON Backup (`backup`)**: Exports the core master store (items, events, tombstones) for portable migration.
- **Multi-bucket Backup Envelope (`backupEnvelope`)**: Exports full versioned snapshot including occasions, preferences, templates, and history.

---

## Keyboard Shortcuts

| Shortcut | Action | Context |
| :--- | :--- | :--- |
| `Alt + Shift + C` | Toggle quick check-in dialog (or dedicated tab if configured on desktop) | Global |
| `Alt + B` | Open the Little Donkey block assistant for the selected block (enable it in Compass / Block Assistant settings first) | Selected block in SiYuan (desktop) |
| `Alt + 1` ~ `Alt + 9` | Quick record items #1 to #9 (starts focus for duration/tomato items) | Today view (desktop) |
| `J` / `K` (or `↓` / `↑`) | Move focus down / up across habit cards | Today view (desktop) |
| `E` | Open editor for the currently focused habit card | Today view (desktop) |
| `Alt + ↑` / `↓` | Reorder focused Today card (manual sort mode) | Today view (desktop) |
| `Enter` | Trigger NLP quick entry or focus single match in Today search; submit inside exact-entry / note inputs (IME-safe) | Search & exact-entry inputs |
| `Esc` | Clear search, dismiss dropdown, or close dialog | Inputs & Modals |

---

## Frequently Asked Questions (FAQ)

### Q: Can I undo an accidental check-in?
**A: Yes, anytime.**
Immediately after recording on a Today card, an **Undo** button appears. You can also visit **Review** -> **Records**, find the log entry, and click the delete button. A tombstone is automatically written to ensure streaks and metrics roll back accurately.

### Q: How do I migrate my data to a new computer?
**A: Use the built-in backup exporter.**
All plugin data resides in SiYuan's `data/storage/petal/siyuan-checkin/` folder.
- For core habits and check-in logs: go to **Settings** -> **Data & export** -> **JSON Backup**, and import on your new computer.
- For complete restoration (including custom templates, occasions, and settings): export a **Multi-bucket Backup Envelope** and import it on the new machine.

### Q: Does AI natural language drafting send my notes to the cloud?
**A: Absolutely not.**
Lv Check-in adheres strictly to local-first privacy:
- The default AI draft generator runs entirely offline using deterministic rule inference with **zero network requests and zero fees**;
- Even when using **Copy Prompt** for external LLMs, the plugin only bundles the one sentence typed in the input box—**never sending note bodies, historical check-ins, or API keys**.

---

## 📝 Historical Release Highlights

<details>
<summary>View Historical Release Highlights (v2026.12.3 and earlier · Full history in CHANGELOG.md)</summary>

- **v2026.12.3**: Ecosystem 2026.12.3 hotfix — cross-version `lv-kit` style isolation and Compass self-healing.
- **v2026.12.2**: Ecosystem Wave 1B `event-shards.ts` monthly sharding, `occasions` single-channel sync, `lifelogJournal` governance, and `doc#59` minimalist notifications.
- **v2026.12.1**: Ecosystem Wave 1A hardening & kit closure — unforgeable `callerProof` bridge credentials, re-entrant cross-window mutexes, and `12-01` empty-diary cleanup wizard.
- **v2026.12.0**: Ecosystem 2026.12.0 safety hemostasis & `listOpenNotebooksStrict` fail-closed notebook probe.
- **v2026.11.1**: Ecosystem v4.1 CalVer milestone — task block toggle concurrency lock, i18n skip keys, freeze cap, and safe outbound URL allowlist.
- **v18.46.9**: Purified occasions & 4-tab nav, fixed habit streak/freeze/cross-day lifelog/12-bucket backup/ICS, and synced `lv-kit` v210.

### v18.46.8

- **V2 Release & Marketplace Sync**: Bumped version to `v18.46.8` with synchronized bilingual READMEs, release digest, and SHA-256 verification.
- **Ecosystem `lv-kit` v200 & Litheness Icon**: Deterministic 5-chunk split, unified Block Assistant governance, restored SiYuan `litheness` 24×24 outline compass icon, `lvSnapshotVault` disaster recovery with WeRead redaction, and `lvAiGate` privacy guard.

### v18.46.7

- **Patch Release & Marketplace Sync**: Bumped version to `v18.46.7` with synchronized bilingual READMEs, release digest, and SHA-256 verification.
- **Life Heatmap & UI Polish**: Single-palette airy flat heatmap with WCAG `>=5:1` L4 contrast, `editor-columns` stretch fix, focus-trap/Esc/await-dedup guards, and `390×844` mobile/dark polish.
- **Shared `lv-kit` Sync**: Zero Protyle DOM residue cleanup and Batch 1 A1–A4 alignment.

### v18.46.6

- **Milestone Release & Marketplace Sync**: Bumped release version to `v18.46.6` with synchronized bilingual READMEs, release digest, and SHA-256 verification.
- **Shared Ecosystem Hubs & Block Assistant**: Integrated Launchpad, unified AI router, Block Assistant 1–8 native base + custom double-click, Activity Stream, and Backup/Restore.
- **Micro-Reflection & Review Matrix**: Receipt bar micro-reflection modal writing back to Daily Notes; monthly review matrix backfill and one-click draft reset.
- **Unified `.lv-ai-thinking` AI Waiting & Lifecycle Cleanup**: Today Journal AI Polish, AI Habit Resilience Coach, and Review Extended Summary support `AbortSignal` cancellation, stable host reuse, and Dock/Tab teardown cleanup.
- **Duplicate Daily Note Fix**: Fixed silent background daily-note creation in `ingestHealthInbox` when disabled (`create=false` for background/preview), prioritized `local-dailynoteid`, removed parameterless `createDailyNote({})` fallback, and added SQL + `getIDsByHPath` tri-state fail-closed verification with single-flight mutex.
- **4-Level Diary Zone & 60fps Performance**: Enforced `#### 🐴 小驴记录` zone-only writes and eliminated CSS `:has()` and heavy `blur(>=15px)` overhead.

### v18.46.5

- Micro-reflection modal, review matrix backfill, unified `.lv-ai-thinking` cards, duplicate daily-note tri-state fail-closed guard, and startup slot compaction.

### v18.46.1

- **SiYuan 3.8.10+ Native Adaptations**: Right-click embedded habit and anchor rows to invoke SiYuan's native document tree context menu (`showDocTreeNativeMenu`), automatically resolving notebook lineage.
- **Accessibility & Keyboard Parity**: Block anchor reload button supports Enter/Space keyboard activation; launchpad popover navigation yields during IME composition (ECO-015 contract); desktop hover affordances added for summary rows and energy options.
- **Mobile & Motion Polish**: Mobile bottom navigation labels truncate cleanly on narrow viewports; editor actions bar clears iOS safe area inset; programmatic scrolling respects OS `prefers-reduced-motion` settings; viewport scroll listeners converted to passive.
- **Engineering Reliability**: Comprehensive clipboard write failure handling; dialog header z-index self-healing.

### v18.46.0

Occasions 2.0/2.1 revamp with 60% card height reduction to 126px, 7 semantic categories with top capsule filters, automated native `- [ ]` task block maintenance with Task Horizon v3.3.6 bi-directional reconciliation, ecosystem-wide Omnisearch, cross-plugin IFTTT automation, and habit resilience coaching.

</details>

---

## Storage & Privacy Guarantee

- **Storage Location**:
  All files are kept strictly on your local filesystem under `data/storage/petal/siyuan-checkin/`:
  - `store.json`: Core master store (habits, monthly sharded event logs `event-shards`, deletion tombstones);
  - `occasions.json`: Countdowns, anniversaries, and reminders;
  - `view-preferences.json`: UI and display preferences;
  - `reminders.json`: Reminder actions and state ledger;
  - `ai-draft-history.json`: Sanitized AI draft envelopes (capped at 20 entries with 7-day TTL).
- **Cross-Device Snapshot Vault & AI Gate**:
  - Cross-device disaster recovery (`lvSnapshotVault`) saves per-device isolated shards under `/data/storage/petal/xiaolv-suite/vault/devices/<deviceId>/` (`manifest.json` + `siyuan-checkin.lvsnap.gz`), automatically stripping secrets and preventing empty-store overwrites;
  - `lvAiGate` enforces "SiYuan Built-in AI Only" (`aiSiyuanOnly`) when enabled in Lv Compass.
- **Zero Telemetry**:
  100% open-source with zero analytics SDKs, trackers, or telemetry. Outbound network communication only occurs when you explicitly enable an official integration (such as WeChat Read).

---

## 🐴 XiaoLv Plugin Ecosystem

| Plugin | Core Purpose | Repository |
| :--- | :--- | :--- |
| **Lv Check-in** | Local-first habit tracking, countdowns, and yearly heatmaps | [`siyuan-checkin`](https://github.com/xiaolv-suite/siyuan-checkin) |
| **Lv Home** | 1-to-1 `.sy` household archive, expiry alerts, and LifeLog sync | [`siyuan-home`](https://github.com/xiaolv-suite/siyuan-home) |
| **Lv Contacts** | One-person-one-doc PRM, offline China map, and pre-meeting briefs | [`siyuan-contacts`](https://github.com/xiaolv-suite/siyuan-contacts) |
| **Lv Glean** | Deep reading library, grounded library Q&A, and 4 academic citations | [`siyuan-glean`](https://github.com/xiaolv-suite/siyuan-glean) |
| **Lv Cards** | Native FSRS flashcards, SiYuan 3.9 V2 compatibility, and authoring studio | [`siyuan-lv-cards`](https://github.com/xiaolv-suite/siyuan-lv-cards) |
| **Lv Exam** | Timed mock exams, targeted wrongbook drills, and A4 dual-column printing | [`siyuan-exam`](https://github.com/xiaolv-suite/siyuan-exam) |
| **Lv Common** | Native block snippets, dynamic variable forms, and safe clipboard history | [`xiaolv-common`](https://github.com/xiaolv-suite/xiaolv-common) |
| **Lv Speed Switch** | Instant tab switcher, sequential snippet stack, snippet lab, and FAB | [`siyuan-speed-switch`](https://github.com/xiaolv-suite/siyuan-speed-switch) |

---

## Compatibility & License

- **Minimum SiYuan Version**: `>= 3.8.4`
- **Supported Platforms**: Windows, macOS, Linux desktop, plus Android and iOS WebViews.
- **License**: [MIT License](LICENSE) · Free to use, adapt, and share. Your data belongs entirely to you.
