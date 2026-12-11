/**
 * topic#98 P0-1 / 第 5 级草稿可见（打卡）
 * 1) 去向告知必须以 describeAiRoute 真实首个 hop 为准：默认先试思源，且标明是否出机；
 * 2) 全链路失败时允许规则草稿，但必须带 offlineDraft 标记，不得伪装成 AI 成功。
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");

const storage = new Map();
global.window = global.window || {};
global.window.localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
};

const compiledCache = new Map();
function loadTs(filename) {
    const fullPath = path.resolve(filename);
    if (compiledCache.has(fullPath)) return compiledCache.get(fullPath).exports;
    const loaded = {exports: {}};
    compiledCache.set(fullPath, loaded);
    const compiled = ts.transpileModule(fs.readFileSync(fullPath, "utf8"), {
        compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS},
    }).outputText;
    const localRequire = (name) => {
        if (name.startsWith(".")) {
            const resolvedTs = path.resolve(path.dirname(fullPath), name.endsWith(".ts") ? name : `${name}.ts`);
            return loadTs(resolvedTs);
        }
        return require(name);
    };
    new Function("require", "module", "exports", compiled)(localRequire, loaded, loaded.exports);
    return loaded.exports;
}

const {resolveCheckinAiDestinationInfo, describeCheckinAiEgress, invokeUnifiedAiChat} = loadTs(
    path.join(root, "src", "render", "ai-assistant.ts")
);
const router = loadTs(path.join(root, "src", "render", "lv-ai-router.ts"));
const noticeKit = loadTs(path.join(root, "src", "render", "lv-notice-kit.ts"));

// ---------------------------------------------------------------- 去向告知
// 默认配置：默认瀑布先试思源内置智能体，不能笼统报「本地 Ollama」
const defaultInfo = resolveCheckinAiDestinationInfo({});
assert.equal(defaultInfo.kind, "siyuan", "默认首选必须是思源内置智能体");
assert.equal(defaultInfo.label, "思源内置 AI", "默认去向名称必须为思源内置 AI");
assert.equal(defaultInfo.leavesDevice, true, "思源内置智能体取不到供应商，必须诚实标记为可能出机");
assert.match(defaultInfo.displayLabel, /^首选：/, "去向文案必须带「首选：」前缀");
assert.match(defaultInfo.displayLabel, /可能出机（供应商由思源设置决定）/, "思源通道必须写明供应商由思源设置决定");
assert.doesNotMatch(defaultInfo.displayLabel, /本地 Ollama/, "默认不能再误报为本地 Ollama");

// 纯本地 Ollama 首选：不出机
const ollamaInfo = resolveCheckinAiDestinationInfo({preferredProvider: "ollama", ollama: {enabled: true}});
assert.equal(ollamaInfo.kind, "ollama");
assert.equal(ollamaInfo.leavesDevice, false, "本地 Ollama 必须标记为不出机");
assert.match(ollamaInfo.displayLabel, /不出机/);

// 第三方自配 Key：明确出机域名
const customInfo = resolveCheckinAiDestinationInfo({
    preferredProvider: "user_custom",
    userCustom: {baseUrl: "https://api.siliconflow.cn/v1", apiKey: "sk-test-1234567890"},
});
assert.equal(customInfo.kind, "user_custom");
assert.equal(customInfo.leavesDevice, true);
assert.match(customInfo.displayLabel, /api\.siliconflow\.cn/, "外部通道必须标出真实出机域名");

// 强制纯离线：首选即离线规则草稿
const offlineInfo = resolveCheckinAiDestinationInfo({preferredProvider: "rule_fallback"});
assert.equal(offlineInfo.kind, "rule_fallback");
assert.equal(offlineInfo.leavesDevice, false);
assert.match(offlineInfo.displayLabel, /不出机/);

// egress 说明函数的最坏情况兜底
assert.equal(describeCheckinAiEgress({provider: "rule_fallback", leavesDevice: false}), "不出机");
assert.match(describeCheckinAiEgress({provider: "siyuan", egress: "provider_dependent", leavesDevice: true}), /可能出机/);

// 仅思源模式：首选仍是思源，且 siyuanOnly 标记为真
noticeKit.setLvEcosystemToggles({aiSiyuanOnly: true});
const siyuanOnlyInfo = resolveCheckinAiDestinationInfo({enableSiyuan: true});
assert.equal(siyuanOnlyInfo.siyuanOnly, true);
assert.equal(siyuanOnlyInfo.kind, "siyuan");
noticeKit.setLvEcosystemToggles({aiSiyuanOnly: false});

// ------------------------------------------------------- 第 5 级离线草稿可见
// 配置一个「无任何在线通道」的路由：瀑布为空 → 必然落到第 5 级本地规则草稿
storage.set(router.LV_AI_ROUTER_STORAGE_KEY, JSON.stringify({
    enableSiyuan: false,
    enableRuleFallback: true,
    userCustom: {},
    ollama: {enabled: false},
    publicFree: {enabled: false},
}));

(async () => {
    const res = await invokeUnifiedAiChat({
        promptId: "checkin-offline-draft-test",
        taskType: "summary",
        messages: [{role: "user", content: "今天完成了晨跑 3 公里与阅读 30 分钟"}],
    });
    assert.equal(res.offlineDraft, true, "第 5 级草稿必须带 offlineDraft 标记");
    assert.equal(res.ok, false, "草稿绝不能冒充 AI 成功（ok 必须为 false）");
    assert.equal(res.provider, "rule_fallback");
    assert.ok(res.content && res.content.trim().length > 0, "草稿内容必须可见");
    assert.match(res.guideMessage || "", /离线草稿|非 AI 生成/);

    // 关闭规则兜底时不得产出草稿，仍返回清晰失败
    storage.set(router.LV_AI_ROUTER_STORAGE_KEY, JSON.stringify({
        enableSiyuan: false,
        enableRuleFallback: false,
        userCustom: {},
        ollama: {enabled: false},
        publicFree: {enabled: false},
    }));
    const blocked = await invokeUnifiedAiChat({
        promptId: "checkin-offline-draft-test-off",
        messages: [{role: "user", content: "hello"}],
    });
    assert.equal(blocked.offlineDraft, undefined, "enableRuleFallback=false 时不应产出草稿");
    assert.equal(blocked.ok, false);

    console.log("checkin AI destination & tier-5 offline draft tests passed.");

    // ------------------------------------------------- 草稿在 UI 上可见且被标记
    const {renderTodayEcosystemActivityView} = loadTs(path.join(root, "src", "render", "fragments.ts"));
    const draftHtml = renderTodayEcosystemActivityView(true, undefined, {
        draft: "本地规则草稿：晨跑 3 公里",
        destinationLabel: "首选：思源内置 AI · 可能出机（供应商由思源设置决定）",
    });
    assert.match(draftHtml, /data-today-ai-draft/, "离线草稿必须渲染在今日 AI 区块");
    assert.match(draftHtml, /data-ai-offline-draft-tag/, "离线草稿必须带标签");
    assert.match(draftHtml, /离线草稿 · 非 AI 生成/, "标签文案必须明确非 AI 生成");
    assert.doesNotMatch(draftHtml, /data-today-ai-summary/, "草稿不得伪装成正常 AI 总结");
    assert.match(draftHtml, /首选：思源内置 AI · 可能出机（供应商由思源设置决定）/, "去向文案必须展示首选与出机性质");

    // 教练草稿与「不得写回」的静态契约（渲染上下文过重，按源码契约核对）
    const reviewSrc = fs.readFileSync(path.join(root, "src", "render", "review.ts"), "utf8");
    assert.match(reviewSrc, /data-ai-coach-draft/, "教练离线草稿必须有独立容器");
    assert.match(reviewSrc, /!ctx\.aiCoachAdvice && ctx\.aiCoachDraft/, "有真实 AI 结果时不得再显示草稿");
    assert.match(reviewSrc, /ai\.offlineDraftTag/, "教练草稿必须带非 AI 生成标签");

    const indexSrc = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
    const bedtimeStart = indexSrc.indexOf("async appendBedtimeEcosystemDiary");
    assert.ok(bedtimeStart > 0, "必须存在睡前日记汇编方法");
    const bedtimeBody = indexSrc.slice(bedtimeStart, bedtimeStart + 3600);
    assert.doesNotMatch(bedtimeBody, /todayAiPolishDraft/, "离线草稿绝不能写入日记（只允许渲染）");
})().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
