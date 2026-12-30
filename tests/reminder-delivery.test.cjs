const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const compiledModules = new Map();
let checks = 0;

function harness(shared = {stored: undefined, queue: Promise.resolve(), writes: [], mutedCategories: new Set()}, options = {}) {
    let nowMs = new Date(2026, 9, 4, 12).getTime();
    const messages = [];
    const cards = [];
    let cardSeq = 0;
    const modules = new Map();
    class TestDate extends Date {
        constructor(...values) { if (values.length) super(...values); else super(nowMs); }
        static now() { return nowMs; }
    }
    const document = {activeElement: undefined, failMount: false};
    class Element {
        constructor(tag = "div") {
            this.tagName = tag;
            this.dataset = {};
            this.attributes = new Map();
            this.listeners = new Map();
            this.children = [];
            this.controls = new Map();
            this.disabled = false;
            this.hidden = false;
            this.textWrites = 0;
            this.style = {};
            this.classList = {
                add: () => {},
                remove: () => {},
                toggle: () => {},
                contains: () => false,
            };
        }
        get isConnected() { return this === document.body || Boolean(this.parent?.isConnected); }
        get firstChild() { return this.children[0] ?? null; }
        insertBefore(child, ref) {
            const idx = this.children.indexOf(ref);
            if (idx >= 0) this.children.splice(idx, 0, child);
            else this.children.push(child);
            child.parent = this;
            return child;
        }
        append(...nodes) {
            for (const node of nodes) {
                if (typeof node === "string" || typeof node === "number") this.text = (this.text ?? "") + String(node);
                else this.appendChild(node);
            }
        }
        set innerHTML(value) { this.markup = value; }
        get innerHTML() { return this.markup; }
        set textContent(value) { this.text = value; this.textWrites += 1; }
        get textContent() { return this.text ?? ""; }
        appendChild(child) {
            this.children.push(child);
            child.parent = this;
            return child;
        }
        remove() {
            if (this.parent) this.parent.children = this.parent.children.filter((child) => child !== this);
            this.parent = undefined;
        }
        contains(child) { return child === this || this.children.some((candidate) => candidate.contains(child)); }
        querySelector(selector) { return this.controls.get(selector) ?? null; }
        querySelectorAll() { return []; }
        setAttribute(name, value) { this.attributes.set(name, value); }
        getAttribute(name) { return this.attributes.get(name); }
        addEventListener(name, listener) { this.listeners.set(name, [...this.listeners.get(name) ?? [], listener]); }
        focus() { document.activeElement = this; }
        scrollIntoView(options) { this.scrollOptions = options; }
    }
    document.head = new Element("head");
    document.body = new Element("body");
    document.createElement = (tag) => new Element(tag);
    document.getElementById = () => null;
    const lvNotifyMock = {
        card(options) {
            if (document.failMount) {
                document.failMount = false;
                throw new Error("Mount failed");
            }
            const id = `card-${++cardSeq}`;
            cards.push({id, ...options});
            return id;
        },
        dismiss(id) {
            const idx = cards.findIndex((c) => c.id === id);
            if (idx >= 0) {
                const [removed] = cards.splice(idx, 1);
                removed.onDismiss?.();
            }
        },
        muteToday(category) {
            shared.mutedCategories.add(`${category}:${new TestDate().getFullYear()}-${String(new TestDate().getMonth() + 1).padStart(2, "0")}-${String(new TestDate().getDate()).padStart(2, "0")}`);
        },
        isMutedToday(category) {
            const d = new TestDate();
            const key = `${category}:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
            return shared.mutedCategories.has(key);
        },
        isCategoryMuted(category) {
            return lvNotifyMock.isMutedToday(category);
        },
        isCategorySnoozed() { return false; },
        clearCategoryMute(category) {
            for (const key of [...shared.mutedCategories]) {
                if (key.startsWith(`${category}:`)) shared.mutedCategories.delete(key);
            }
        },
    };
    function load(relative) {
        const filename = path.resolve(root, relative);
        if (modules.has(filename)) return modules.get(filename).exports;
        let compiled = compiledModules.get(filename);
        if (!compiled) {
            compiled = ts.transpileModule(fs.readFileSync(filename, "utf8"), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
            compiledModules.set(filename, compiled);
        }
        const module = {exports: {}};
        modules.set(filename, module);
        const windowMock = {
            __LV_SURFACE_STACK__: [],
            addEventListener() {},
            removeEventListener() {},
            setTimeout: global.setTimeout,
            clearTimeout: global.clearTimeout,
            innerWidth: options.narrow ? 390 : 1280,
            matchMedia: () => ({matches: Boolean(options.narrow)}),
        };
        global.window = windowMock;
        global.document = document;
        new Function("require", "module", "exports", "document", "HTMLElement", "Date", "window", compiled)((dependency) => {
            if (dependency === "siyuan" || dependency === "./notice" || dependency.endsWith("/notice")) return {showMessage: (message) => messages.push(message)};
            if (dependency === "./lv-notice-kit" || dependency.endsWith("/lv-notice-kit")) return {lvNotify: lvNotifyMock};
            if (!dependency.startsWith(".")) return require(dependency);
            return load(path.relative(root, path.resolve(path.dirname(filename), `${dependency}.ts`)));
        }, module, module.exports, document, Element, TestDate, windowMock);
        return module.exports;
    }
    const delivery = load("src/render/reminder-delivery.ts");
    const state = load("src/features/reminder-delivery.ts");
    function makeHost() {
        const createdAt = new TestDate(2026, 9, 1).toISOString();
        return {
            disposed: false, disposing: false, storageReady: true,
            store: {version: 1, items: [{id: "read", name: "Reading", icon: "📖", kind: "binary", target: 1, unit: "次", schedule: {type: "daily"}, createdAt}], events: []},
            occasionStore: {version: 1, occasions: []}, reminderUserActions: [], occasionRemindOnce: false,
            dailyReminder: {enabled: true, slots: []}, reminderQuietHours: {enabled: false, start: "22:00", end: "07:00"},
            palette: "violet", reducedMotion: true, renders: 0,
            withStorageLock(operation) {
                const pending = shared.queue.then(operation, operation);
                shared.queue = pending.then(() => undefined, () => undefined);
                return pending;
            },
            async loadData(name) { assert.equal(name, delivery.REMINDER_DELIVERY_STORAGE_NAME); return shared.stored; },
            async saveData(name, value) {
                assert.equal(name, delivery.REMINDER_DELIVERY_STORAGE_NAME);
                if (shared.failWrite) { shared.failWrite = false; throw new Error("Write failed"); }
                shared.stored = value;
                shared.writes.push(JSON.parse(value));
            },
            resolvedAppearance: () => "light", render() { this.renders += 1; },
            openQuickDialog() { this.quickDialogElement = new Element(); document.body.appendChild(this.quickDialogElement); },
            showSummary(surface) { this.summaryRoot = surface; },
        };
    }
    return {
        delivery, state, makeHost, shared, document, Element, messages, lvNotifyMock, load,
        now: () => new TestDate(), setNow: (date) => { nowMs = date.getTime(); },
        advance: (milliseconds) => { nowMs += milliseconds; },
        notices: () => cards,
        announcers: () => document.body.children.filter((element) => element.className === "lc-checkin__reminder-announcer"),
        persisted: () => shared.stored ? JSON.parse(shared.stored) : undefined,
    };
}

async function check(name, run) {
    await run();
    checks += 1;
    console.log(`ok ${checks} - ${name}`);
}

function findDescendant(root, predicate) {
    if (!root) return null;
    if (predicate(root)) return root;
    for (const child of root.children || []) {
        const found = findDescendant(child, predicate);
        if (found) return found;
    }
    return null;
}

function clickElement(element) {
    for (const listener of element.listeners.get("click") || []) listener({preventDefault() {}, stopPropagation() {}});
}

function setupNarrowReminder() {
    const fixture = harness(undefined, {narrow: true});
    const host = fixture.makeHost();
    const surface = new fixture.Element("div");
    const layout = new fixture.Element("div");
    surface.controls.set(".lc-checkin__layout", layout);
    fixture.document.body.appendChild(surface);
    host.activeRoot = surface;
    return {...fixture, host, surface, layout};
}

function inlineBanner(layout) {
    return layout.children.find((child) => child.dataset?.dailyDigestInline === "1") || null;
}

(async () => {
    await check("durable launch identity survives host unload, plugin reload and a separate window", async () => {
        const first = harness();
        const host = first.makeHost();
        await first.delivery.maybeSendDailyReminderFor(host, "launch", first.now());
        assert.equal(first.notices().length, 1);
        assert.deepEqual(first.persisted().delivered, [{localDate: "2026-10-04", slot: "launch", context: "workspace"}]);
        const card = first.notices()[0];
        assert.equal(card.allowMute, true, "unified reminder card opts into allowMute");
        assert.equal(card.startupDigest, true, "unified reminder card opts into startupDigest");
        assert.equal(card.actions.length, 1, "unified reminder card exposes single primary action");
        assert.equal(card.snooze, undefined, "no duplicate custom snooze buttons");
        first.delivery.stopReminderDeliveryFor(host);
        const reloaded = harness(first.shared);
        await reloaded.delivery.maybeSendDailyReminderFor(reloaded.makeHost(), "launch", reloaded.now());
        assert.equal(reloaded.notices().length, 0);
        assert.equal(first.shared.writes.length, 1);
    });
    await check("simultaneous windows re-read under one lock and mount exactly one notice", async () => {
        const first = harness();
        const second = harness(first.shared);
        await Promise.all([
            first.delivery.maybeSendDailyReminderFor(first.makeHost(), "launch", first.now()),
            second.delivery.maybeSendDailyReminderFor(second.makeHost(), "slot", second.now()),
        ]);
        assert.equal(first.notices().length + second.notices().length, 1);
        assert.equal(first.shared.writes.length, 1);
    });
    await check("unified lvNotify.card never mounts legacy bottom DOM banner into page or body", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        const surface = new fixture.Element("div");
        const page = new fixture.Element("main");
        surface.appendChild(page);
        fixture.document.body.appendChild(surface);
        host.tabElement = surface;
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
        assert.equal(fixture.notices().length, 1);
        assert.equal(surface.children.length, 1, "tab surface must not have legacy inline banner injected");
        assert.equal(fixture.document.body.children.filter((c) => c.dataset?.dailyReminderNotice).length, 0);
    });
    await check("overdue slots coalesce on launch and each later slot delivers only once", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        host.dailyReminder.slots = ["09:00", "11:00", "18:00"];
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
        assert.deepEqual(fixture.persisted().delivered.map((entry) => entry.slot), ["09:00", "11:00"]);
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.shared.writes.length, 1);
        fixture.setNow(new Date(2026, 9, 4, 18));
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.shared.writes.length, 2);
        assert.equal(fixture.notices().length, 1);
        assert.equal(fixture.persisted().delivered.length, 3);
    });
    await check("quiet hours and disabled or unready hosts never consume an identity", async () => {
        for (const mode of ["quiet", "disabled", "not-ready"]) {
            const fixture = harness();
            const host = fixture.makeHost();
            if (mode === "quiet") host.reminderQuietHours = {enabled: true, start: "11:00", end: "13:00"};
            if (mode === "disabled") host.dailyReminder.enabled = false;
            if (mode === "not-ready") host.storageReady = false;
            await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
            assert.equal(fixture.shared.writes.length, 0, mode);
            assert.equal(fixture.notices().length, 0, mode);
            host.reminderQuietHours.enabled = false;
            host.dailyReminder.enabled = true;
            host.storageReady = true;
            await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
            assert.equal(fixture.shared.writes.length, 1, "an unused default identity can deliver when actionable facts appear");
            assert.equal(fixture.notices().length, 1, mode);
        }
    });
    await check("empty digest records one empty delivery per day and never re-reads under lock on idle minutes", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        host.store.items = [];
        let locks = 0;
        let reads = 0;
        const withLock = host.withStorageLock.bind(host);
        host.withStorageLock = (operation) => { locks += 1; return withLock(operation); };
        const load = host.loadData.bind(host);
        host.loadData = async (name) => { reads += 1; return load(name); };
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
        assert.equal(fixture.notices().length, 0);
        assert.equal(fixture.shared.writes.length, 1, "an empty digest writes the daily empty delivery marker once");
        assert.deepEqual(fixture.persisted().delivered.map((entry) => entry.slot), ["launch"]);
        for (let minute = 0; minute < 5; minute += 1) {
            fixture.advance(60000);
            await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        }
        assert.equal(locks, 1, "idle minutes on an empty-summary day do not re-enter the storage lock");
        assert.equal(reads, 1, "idle minutes on an empty-summary day do not re-read the delivery state");
        assert.equal(fixture.shared.writes.length, 1, "idle minutes do not rewrite the marker");
        host.store.items = fixture.makeHost().store.items;
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.notices().length, 0, "the consumed slot stays consumed for the same day");
        assert.equal(locks, 1);
        fixture.advance(86400000);
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.notices().length, 1, "a new day resets the empty marker and delivers normally");
        assert.equal(locks, 2);
        assert.equal(fixture.shared.writes.length, 2);
    });
    await check("empty morning slot still lets a later slot deliver when facts arrive", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        host.dailyReminder.slots = ["09:00", "18:00"];
        host.store.items = [];
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
        assert.deepEqual(fixture.persisted().delivered.map((entry) => entry.slot), ["09:00"]);
        host.store.items = fixture.makeHost().store.items;
        fixture.setNow(new Date(2026, 9, 4, 18));
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.notices().length, 1, "the later slot is independent of the empty morning marker");
        assert.deepEqual(fixture.persisted().delivered.map((entry) => entry.slot), ["09:00", "18:00"]);
    });
    await check("banner-covered occasions do not deliver twice, while overdue occasions remain actionable", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        host.store.items = [];
        host.dailyReminder.slots = ["09:00", "18:00"];
        const createdAt = new Date(2026, 9, 1).toISOString();
        host.occasionStore.occasions = [{id: "bill", name: "Bill", kind: "scheduled", date: "2026-10-04", recurrence: "once", enabled: true, remindBeforeDays: 0, completedDates: [], createdAt, updatedAt: createdAt}];
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
        assert.equal(fixture.notices().length, 0);
        assert.equal(fixture.shared.writes.length, 1, "banner-covered-only digest records the empty slot instead of delivering");
        host.occasionStore.occasions[0].date = "2026-10-03";
        fixture.setNow(new Date(2026, 9, 4, 18));
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.notices().length, 1, "a later slot still surfaces the overdue occasion");
        assert.match(fixture.notices()[0].message, /Bill/);
    });
    await check("dismissing the lvNotify card never mutes the day and next day delivers normally", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
        const card = fixture.notices()[0];
        fixture.lvNotifyMock.dismiss(card.id);
        assert.equal(fixture.notices().length, 0);
        assert.deepEqual(fixture.persisted().mutedDates, []);
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.notices().length, 0);
        fixture.advance(86400000);
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.notices().length, 1);
        fixture.lvNotifyMock.dismiss(fixture.notices()[0].id);
        assert.equal(fixture.notices().length, 0);
    });
    await check("mute persists across windows and reloads, closes existing notices and expires tomorrow", async () => {
        const first = harness();
        const second = harness(first.shared);
        const host = first.makeHost();
        host.dailyReminder.slots = ["09:00", "18:00"];
        await first.delivery.maybeSendDailyReminderFor(host, "launch", first.now());
        const otherHost = second.makeHost();
        assert.equal(await second.delivery.muteDailyReminderTodayFor(otherHost, second.now()), true);
        await first.delivery.refreshReminderDeliveryStateFor(host, first.now());
        assert.equal(first.notices().length, 0);
        assert.equal(first.delivery.shouldAnnouncePriorityRemindersFor(host, first.now()), false);
        first.setNow(new Date(2026, 9, 4, 18));
        await first.delivery.maybeSendDailyReminderFor(host, "slot", first.now());
        assert.equal(first.notices().length, 0);
        const reloaded = harness(first.shared);
        await reloaded.delivery.maybeSendDailyReminderFor(reloaded.makeHost(), "launch", reloaded.now());
        assert.equal(reloaded.notices().length, 0);
        first.advance(86400000);
        await first.delivery.maybeSendDailyReminderFor(host, "slot", first.now());
        assert.equal(first.notices().length, 1);
        assert.equal(first.delivery.shouldAnnouncePriorityRemindersFor(host, first.now()), true);
    });
    await check("failed mute retains the notice and permits a successful retry", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
        assert.equal(fixture.notices().length, 1);
        fixture.shared.failWrite = true;
        assert.equal(await fixture.delivery.muteDailyReminderTodayFor(host, fixture.now()), false);
        assert.equal(fixture.notices().length, 1);
        assert.deepEqual(fixture.persisted().mutedDates, []);
        assert.equal(fixture.delivery.shouldAnnouncePriorityRemindersFor(host, fixture.now()), true);
        assert.equal(await fixture.delivery.muteDailyReminderTodayFor(host, fixture.now()), true);
        assert.equal(fixture.notices().length, 0);
        assert.deepEqual(fixture.persisted().mutedDates, ["2026-10-04"]);
    });
    await check("write failure does not display success and retries with bounded backoff", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        fixture.shared.failWrite = true;
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
        assert.equal(fixture.notices().length, 0);
        assert.equal(fixture.persisted(), undefined);
        assert.equal(fixture.messages.length, 1);
        fixture.advance(59000);
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.shared.writes.length, 0);
        fixture.advance(1000);
        fixture.shared.failWrite = true;
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.messages.length, 1, "repeated errors do not repeatedly announce");
        fixture.advance(299000);
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.shared.writes.length, 0);
        fixture.advance(1000);
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.notices().length, 1);
    });
    await check("mount failure rolls back the saved identity under lock and later retries", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        fixture.document.failMount = true;
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
        assert.deepEqual(fixture.persisted().delivered, []);
        assert.equal(fixture.shared.writes.length, 2);
        fixture.advance(60000);
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.notices().length, 1);
        assert.equal(fixture.persisted().delivered.length, 1);
    });
    await check("corrupt state fails visibly without overwriting unknown records", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        fixture.shared.stored = "{bad";
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
        assert.equal(fixture.shared.stored, "{bad");
        assert.equal(fixture.shared.writes.length, 0);
        assert.equal(fixture.notices().length, 0);
        assert.equal(fixture.messages.length, 1);
        fixture.shared.stored = undefined;
        fixture.advance(60000);
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", fixture.now());
        assert.equal(fixture.notices().length, 1);
    });
    await check("retention keeps seven valid local dates, deduplicates and rejects malformed identities", () => {
        const fixture = harness();
        const delivered = ["2026-09-27", "2026-09-28", "2026-10-04", "2026-10-05"].map((localDate) => ({localDate, slot: "launch", context: "workspace"}));
        const normalized = fixture.state.deserializeReminderDeliveryState({version: 1, delivered: [...delivered, delivered[2]], mutedDates: ["2026-09-27", "2026-09-28", "2026-10-04", "2026-10-04"]}, "2026-10-04");
        assert.deepEqual(normalized.delivered.map((entry) => entry.localDate), ["2026-09-28", "2026-10-04"]);
        assert.deepEqual(normalized.mutedDates, ["2026-09-28", "2026-10-04"]);
        for (const entry of [{localDate: "2026-02-30", slot: "launch", context: "workspace"}, {localDate: "2026-10-04", slot: "24:00", context: "workspace"}, {localDate: "2026-10-04", slot: "launch", context: "window"}]) {
            assert.equal(fixture.state.deserializeReminderDeliveryState({version: 1, delivered: [entry], mutedDates: []}, "2026-10-04"), undefined);
        }
    });
    await check("one stable live region announces changed digests across roots without repeating on redraw", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        await fixture.delivery.refreshReminderDeliveryStateFor(host, fixture.now());
        const first = new fixture.Element();
        const second = new fixture.Element();
        const card = new fixture.Element();
        card.dataset = {priorityDigest: "read|today", priorityAnnouncement: "Reading is due today"};
        for (const surface of [first, second]) {
            fixture.document.body.appendChild(surface);
            surface.controls.set("[data-priority-reminder]", card);
            fixture.delivery.syncPriorityReminderAnnouncementFor(host, surface, fixture.now());
        }
        const announcer = fixture.announcers()[0];
        assert.equal(fixture.announcers().length, 1);
        assert.equal(announcer.textWrites, 1);
        assert.equal(announcer.textContent, "Reading is due today");
        first.controls.set("[data-priority-reminder]", {...card, dataset: {...card.dataset}});
        fixture.delivery.syncPriorityReminderAnnouncementFor(host, first, fixture.now());
        assert.equal(announcer.textWrites, 1);
        card.dataset = {priorityDigest: "read|overdue", priorityAnnouncement: "Reading is overdue"};
        fixture.delivery.syncPriorityReminderAnnouncementFor(host, second, fixture.now());
        assert.equal(announcer.textWrites, 2);
        await fixture.delivery.muteDailyReminderTodayFor(host, fixture.now());
        card.dataset = {priorityDigest: "read|overdue|changed", priorityAnnouncement: "Changed while muted"};
        fixture.delivery.syncPriorityReminderAnnouncementFor(host, second, fixture.now());
        assert.equal(announcer.textWrites, 2);
        fixture.delivery.stopReminderDeliveryFor(host);
        assert.equal(announcer.isConnected, false);
    });
    await check("global disabling or quiet hours close notifications while preserving ordinary in-page facts", async () => {
        for (const mode of ["disabled", "quiet"]) {
            const fixture = harness();
            const host = fixture.makeHost();
            await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
            const before = JSON.stringify(host.store);
            if (mode === "disabled") host.dailyReminder.enabled = false;
            else host.reminderQuietHours = {enabled: true, start: "11:00", end: "13:00"};
            fixture.delivery.syncPriorityReminderAnnouncementFor(host, undefined, fixture.now());
            assert.equal(fixture.notices().length, 0);
            assert.equal(JSON.stringify(host.store), before);
        }
    });
    await check("reminder center opens the originating root and focuses its heading", () => {
        const fixture = harness();
        const host = fixture.makeHost();
        const surface = new fixture.Element();
        const center = new fixture.Element();
        const heading = new fixture.Element("h2");
        fixture.document.body.appendChild(surface);
        surface.controls.set(".lc-checkin__reminder-center", center);
        center.controls.set("h2", heading);
        fixture.delivery.openReminderCenterFor(host, surface);
        assert.equal(host.summaryRoot, surface);
        assert.equal(heading.getAttribute("tabindex"), "-1");
        assert.equal(fixture.document.activeElement, heading);
        assert.deepEqual(center.scrollOptions, {block: "start"});
    });
    await check("a detached originating root falls back to a connected surface", () => {
        const fixture = harness();
        const host = fixture.makeHost();
        const stale = new fixture.Element();
        const fallback = new fixture.Element();
        const center = new fixture.Element();
        const heading = new fixture.Element("h2");
        fallback.controls.set(".lc-checkin__reminder-center", center);
        center.controls.set("h2", heading);
        fixture.document.body.appendChild(fallback);
        host.dockElement = fallback;
        fixture.delivery.openReminderCenterFor(host, stale);
        assert.equal(host.summaryRoot, fallback);
        assert.equal(fixture.document.activeElement, heading);
        assert.deepEqual(center.scrollOptions, {block: "start"});
    });
    await check("a host disposed during its write rolls back the identity and never mounts a late notice", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        const save = host.saveData.bind(host);
        host.saveData = async (...args) => { await save(...args); host.disposed = true; };
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
        assert.deepEqual(fixture.persisted().delivered, []);
        assert.equal(fixture.notices().length, 0);
        assert.equal(fixture.messages.length, 0);
    });
    await check("narrow viewport renders daily digest inline in page flow without lvNotify.card overlay", async () => {
        const fixture = harness(undefined, {narrow: true});
        const host = fixture.makeHost();
        const surface = new fixture.Element("div");
        const layout = new fixture.Element("div");
        surface.controls.set(".lc-checkin__layout", layout);
        fixture.document.body.appendChild(surface);
        host.activeRoot = surface;
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
        assert.equal(fixture.notices().length, 0, "narrow viewport must not mount the fixed lvNotify.card overlay");
        const banner = layout.children.find((child) => child.dataset?.dailyDigestInline === "1");
        assert.ok(banner, "narrow viewport must render the digest inline inside the page layout");
        assert.ok(String(banner.className).includes("lc-checkin__digest-inline"));
        assert.ok(!String(banner.className).includes("lc-checkin__daily-reminder-notice"));
        assert.equal(banner.getAttribute("role"), "status", "inline digest must expose a status live region");
        assert.equal(banner.getAttribute("aria-live"), "polite", "inline digest must announce politely");
        assert.equal(banner.getAttribute("aria-atomic"), "true", "inline digest must announce as one atomic status");
        assert.equal(fixture.persisted().delivered.length, 1);
    });
    await check("narrow editor page does not mount inline digest above its form (sticky action bar overlap guard)", async () => {
        const fixture = harness(undefined, {narrow: true});
        const host = fixture.makeHost();
        const surface = new fixture.Element("div");
        surface.className = "lc-checkin lc-checkin--editor";
        const layout = new fixture.Element("div");
        layout.className = "lc-checkin__layout";
        layout.parent = surface;
        surface.controls.set(".lc-checkin__layout", layout);
        fixture.document.body.appendChild(surface);
        host.activeRoot = surface;
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", fixture.now());
        assert.equal(fixture.notices().length, 0, "editor page should not fall back to a fixed overlay card on narrow viewport");
        assert.equal(inlineBanner(layout), null, "editor page must keep digest out of layout flow so narrow radio controls remain clickable above actions");
    });
    await check("narrow inline digest opens the reminder center on the originating surface root, not its inner layout", async () => {
        const narrow = setupNarrowReminder();
        const {host, surface, layout} = narrow;
        const center = new narrow.Element();
        const heading = new narrow.Element("h2");
        surface.controls.set(".lc-checkin__reminder-center", center);
        center.controls.set("h2", heading);
        host.showReminderCenter = (root) => { host.reminderCenterRoot = root; };
        await narrow.delivery.maybeSendDailyReminderFor(host, "launch", narrow.now());
        const banner = inlineBanner(layout);
        assert.ok(banner, "narrow digest must be mounted before clicking its primary action");
        const open = findDescendant(banner, (element) => element.dataset?.digestOpen === "1");
        assert.ok(open, "inline digest must expose its open reminder center action");
        clickElement(open);
        assert.equal(host.reminderCenterRoot, surface, "open action must pass the registered surface root");
        assert.notEqual(host.reminderCenterRoot, layout, "open action must never pass the inner .lc-checkin__layout as root");
        assert.equal(narrow.document.activeElement, heading, "reminder center heading should receive focus");
    });
    await check("narrow inline digest clears on mute, disabled, quiet hours and stop without being reinserted", async () => {
        for (const mode of ["muted", "disabled", "quiet", "stop"]) {
            const narrow = setupNarrowReminder();
            const {host, surface, layout, delivery} = narrow;
            await delivery.maybeSendDailyReminderFor(host, "launch", narrow.now());
            assert.ok(inlineBanner(layout), `${mode}: inline digest should start mounted`);
            if (mode === "muted") {
                assert.equal(await delivery.muteDailyReminderTodayFor(host, narrow.now()), true);
            } else if (mode === "disabled") {
                host.dailyReminder.enabled = false;
                await delivery.maybeSendDailyReminderFor(host, "slot", narrow.now());
            } else if (mode === "quiet") {
                host.reminderQuietHours = {enabled: true, start: "11:00", end: "13:00"};
                await delivery.maybeSendDailyReminderFor(host, "slot", narrow.now());
            } else {
                delivery.stopReminderDeliveryFor(host);
            }
            assert.equal(inlineBanner(layout), null, `${mode}: inline digest DOM must be removed`);
            delivery.syncInlineDailyDigestFor(host, surface);
            assert.equal(inlineBanner(layout), null, `${mode}: inline digest must not be reinserted from stale runtime state`);
            assert.equal(narrow.notices().length, 0, `${mode}: no lvNotify overlay should remain`);
        }
    });
    await check("narrow inline digest clears across the day boundary even when the next day delivers no new digest", async () => {
        const narrow = setupNarrowReminder();
        const {host, surface, layout, delivery} = narrow;
        await delivery.maybeSendDailyReminderFor(host, "launch", narrow.now());
        assert.ok(inlineBanner(layout), "day one inline digest should be mounted");
        host.store.items = [];
        narrow.advance(86400000);
        await delivery.maybeSendDailyReminderFor(host, "slot", narrow.now());
        assert.equal(inlineBanner(layout), null, "stale day-one inline digest must be removed on the next day");
        delivery.syncInlineDailyDigestFor(host, surface);
        assert.equal(inlineBanner(layout), null, "day-one inline digest must not be reinserted on redraw");
    });
    await check("T-W4-06 explicit Asia/Shanghai timeZone drives delivery date, quiet hours, snooze, mute and preview across UTC midnight", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        host.timeZone = "Asia/Shanghai";
        host.store.items = [];
        host.occasionStore.occasions = [{id: "nye-overdue", name: "跨年账单", kind: "scheduled", date: "2026-12-31", recurrence: "once", enabled: true, remindBeforeDays: 0, completedDates: []}];
        /* 2026-12-31T16:30:00Z = Shanghai 2027-01-01 00:30+08:00 (UTC date is still 2026-12-31). */
        const shMidnightInstant = new Date("2026-12-31T16:30:00.000Z");
        host.reminderQuietHours = {enabled: true, start: "22:00", end: "07:00"};
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", shMidnightInstant);
        assert.equal(fixture.notices().length, 0, "quiet hours must evaluate Shanghai 00:30, not UTC 16:30");
        assert.equal(fixture.shared.writes.length, 0);
        assert.equal(fixture.delivery.getDailyReminderPlanPreviewFor(host, shMidnightInstant).inQuietHours, true);

        host.reminderQuietHours = {enabled: false, start: "22:00", end: "07:00"};
        /* Snooze recorded at Shanghai 2027-01-01 00:05+08:00 (UTC 2026-12-31T16:05Z) suppresses the overdue item on 2027-01-01. */
        host.reminderUserActions = [{id: "occasion:nye-overdue:2026-12-31", action: "snooze", at: "2026-12-31T16:05:00.000Z"}];
        await fixture.delivery.maybeSendDailyReminderFor(host, "launch", shMidnightInstant);
        assert.equal(fixture.notices().length, 0, "cross-midnight Shanghai snooze must suppress the digest on 2027-01-01");
        assert.deepEqual(fixture.persisted().delivered, [{localDate: "2027-01-01", slot: "launch", context: "workspace"}]);

        /* Mute/unmute keys off Shanghai local date 2027-01-01. */
        assert.equal(await fixture.delivery.muteDailyReminderTodayFor(host, shMidnightInstant), true);
        assert.deepEqual(fixture.persisted().mutedDates, ["2027-01-01"]);
        assert.equal(fixture.delivery.isDailyReminderMutedTodayFor(host, shMidnightInstant), true);
        assert.equal(fixture.delivery.shouldAnnouncePriorityRemindersFor(host, shMidnightInstant), false);
        assert.equal(await fixture.delivery.unmuteDailyReminderTodayFor(host, shMidnightInstant), true);
        assert.deepEqual(fixture.persisted().mutedDates, []);
    });
    await check("T-W4-06 America/New_York DST spring-forward and h23 midnight keep delivery slots exact", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        host.timeZone = "America/New_York";
        host.dailyReminder.slots = ["03:00"];
        host.store.items[0].createdAt = "2026-01-01T00:00:00.000Z";
        /* 2026-03-08T04:30Z = 2026-03-07 23:30 EST; 05:00Z = 2026-03-08 00:00 EST; 06:30Z = 01:30 EST; 07:30Z = 03:30 EDT. */
        const preMidnight = new Date("2026-03-08T04:30:00.000Z");
        const midnight = new Date("2026-03-08T05:00:00.000Z");
        const beforeJump = new Date("2026-03-08T06:30:00.000Z");
        const afterJump = new Date("2026-03-08T07:30:00.000Z");
        host.reminderQuietHours = {enabled: true, start: "00:00", end: "01:00"};
        assert.equal(fixture.delivery.getDailyReminderPlanPreviewFor(host, midnight).inQuietHours, true, "midnight must normalize to 00:00 (0 min), never 24:00");
        host.reminderQuietHours = {enabled: false, start: "22:00", end: "07:00"};
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", preMidnight);
        assert.equal(fixture.notices().length, 1, "2026-03-07 23:30 EST triggers the 2026-03-07 03:00 slot (not 2026-03-08)");
        assert.deepEqual(fixture.persisted().delivered, [{localDate: "2026-03-07", slot: "03:00", context: "workspace"}]);
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", beforeJump);
        assert.equal(fixture.shared.writes.length, 1, "2026-03-08 01:30 EST before jump does not trigger 2026-03-08 03:00 slot");
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", afterJump);
        assert.equal(fixture.shared.writes.length, 2, "2026-03-08 03:30 EDT triggers 2026-03-08 03:00 slot once");
        assert.equal(fixture.notices().length, 1);
        assert.deepEqual(fixture.persisted().delivered, [
            {localDate: "2026-03-07", slot: "03:00", context: "workspace"},
            {localDate: "2026-03-08", slot: "03:00", context: "workspace"},
        ]);
    });
    await check("T-W4-06 America/New_York DST fall-back delivers a repeated wall-clock slot exactly once", async () => {
        const fixture = harness();
        const host = fixture.makeHost();
        host.timeZone = "America/New_York";
        host.dailyReminder.slots = ["01:00"];
        const firstOneThirty = new Date("2026-11-01T05:30:00.000Z"); // 01:30 EDT
        const secondOneThirty = new Date("2026-11-01T06:30:00.000Z"); // 01:30 EST
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", firstOneThirty);
        assert.equal(fixture.notices().length, 1);
        await fixture.delivery.maybeSendDailyReminderFor(host, "slot", secondOneThirty);
        assert.equal(fixture.notices().length, 1, "repeated 01:30 after fall-back must not deliver a second time");
        assert.equal(fixture.shared.writes.length, 1);
        assert.deepEqual(fixture.persisted().delivered, [{localDate: "2026-11-01", slot: "01:00", context: "workspace"}]);
    });
    await check("T-W4-06 narrow inline digest invalidation honors explicit timeZone and invalid timeZone fails closed", async () => {
        const narrow = setupNarrowReminder();
        const {host, surface, layout, delivery} = narrow;
        host.timeZone = "Asia/Shanghai";
        const shDay1 = new Date("2026-12-31T15:30:00.000Z"); // 2026-12-31 23:30+08:00
        const shDay2 = new Date("2026-12-31T16:30:00.000Z"); // 2027-01-01 00:30+08:00
        await delivery.maybeSendDailyReminderFor(host, "launch", shDay1);
        assert.ok(inlineBanner(layout), "day-1 Shanghai inline digest mounts");
        delivery.syncInlineDailyDigestFor(host, surface, shDay2);
        assert.equal(inlineBanner(layout), null, "Shanghai midnight must clear day-1 inline digest even while UTC date is unchanged");

        const invalidFixture = harness();
        const invalidHost = invalidFixture.makeHost();
        invalidHost.timeZone = "Not/AZone";
        await invalidFixture.delivery.maybeSendDailyReminderFor(invalidHost, "launch", invalidFixture.now());
        assert.equal(invalidFixture.notices().length, 1, "invalid timeZone must fail closed to host local clock without throwing");
    });
    console.log(`Reminder delivery: ${checks} behavior checks passed.`);
})().catch((error) => { console.error(error); process.exitCode = 1; });
