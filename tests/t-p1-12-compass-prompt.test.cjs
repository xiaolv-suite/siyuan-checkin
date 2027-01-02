// T-P1-12：顶栏 ≥4 图标自动提示收拢到小驴罗盘。
// 共享 lv-kit 已在 launchpad 注册 ≥3 项时弹欢迎卡，并在顶栏活跃项 ≥2 时触发收敛引导卡；
// 打卡只需保持自己的 launchpad 注册（id: siyuan-checkin），不重复添加第二张自定义提示卡。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("T-P1-12 checkin: 注册 launchpad 入口，共享 lv-kit 在 ≥4 图标时自动提示收罗盘", () => {
    const index = read("src/index.ts");
    assert.match(index, /id:\s*"siyuan-checkin"[\s\S]{0,1200}?actions:\s*\[/);
    assert.match(index, /lvLaunchpad\.register\(this\.launchpadItem\)/);
    assert.match(index, /lvLaunchpad\.ensureUnifiedEntry\(this\)/);

    const kit = read("src/render/lv-notice-kit.ts");
    assert.match(kit, /register\(item: LvLaunchpadItem\)[\s\S]*?maybeShowOnboardingCard\(\)[\s\S]*?scheduleTopBarConvergence\(/);
    assert.match(kit, /function maybeShowOnboardingCard\(\): void \{[\s\S]*?loadLvKitChunk\(CK_CMP\)\.then\(\(c\) => c\.maybeShowOnboardingCard\?\.\(\)\)/);
    assert.match(kit, /function maybeShowDesktopConvergenceOnboarding\(itemCount: number\): void \{[\s\S]*?loadLvKitChunk\(CK_CMP\)\.then\(\(c\) => c\.maybeShowDesktopConvergenceOnboarding\?\.\(itemCount\)\)/);
    assert.match(kit, /activeItems\.length >= 2[\s\S]{0,220}maybeShowDesktopConvergenceOnboarding\(activeItems\.length\)/);

    const compassChunk = read("public/lv-kit-compass.js");
    assert.match(compassChunk, /maybeShowOnboardingCard:La/);
    assert.match(compassChunk, /maybeShowDesktopConvergenceOnboarding:Ta/);
    assert.match(compassChunk, /e\.length<3\|\|/);
});
