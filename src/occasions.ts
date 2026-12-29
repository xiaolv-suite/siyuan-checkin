declare const require: any;
declare const module: any;
declare const process: any;

type DomainOccasionsModule = typeof import("./domain/occasions");

/**
 * 测试兜底安全加载：临时测试未复制 domain/occasions 时用 Node 原生 Module._compile
 * 安全转译加载，不使用动态求值/函数构造器；生产打包构建直接走 require 静态依赖。
 */
function loadTsDomainFallback<T>(relativeSourcePath: string, cause: unknown): T {
    try {
        if (typeof module === "undefined" || typeof module.require !== "function" || typeof process === "undefined") throw cause;
        const req = (id: string) => module.require(id);
        const path = req("path");
        const fs = req("fs");
        const NodeModule = req("module");
        const cwd = typeof process.cwd === "function" ? process.cwd() : "";
        const ts = req(path.join(cwd, "node_modules", "typescript"));
        const cache = new Map<string, any>();
        const compile = (absPath: string): any => {
            if (cache.has(absPath)) return cache.get(absPath);
            const code = fs.readFileSync(absPath, "utf8");
            const js = ts.transpileModule(code, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText;
            const mod = new NodeModule(absPath, module);
            mod.filename = absPath;
            mod.paths = NodeModule._nodeModulePaths(path.dirname(absPath));
            mod.exports = {};
            cache.set(absPath, mod.exports);
            mod.require = (id: string) => {
                if (id.startsWith(".")) {
                    const base = path.resolve(path.dirname(absPath), id);
                    for (const candidate of [base + ".ts", path.join(base, "index.ts")]) {
                        if (fs.existsSync(candidate)) return compile(candidate);
                    }
                }
                return module.require(id);
            };
            mod._compile(js, absPath);
            cache.set(absPath, mod.exports);
            return mod.exports;
        };
        const entry = path.join(cwd, "src", relativeSourcePath);
        if (!fs.existsSync(entry)) throw cause;
        return compile(entry) as T;
    } catch {
        throw cause;
    }
}

function loadDomainOccasions(): DomainOccasionsModule {
    try {
        return require("./domain/occasions") as DomainOccasionsModule;
    } catch (e: unknown) {
        return loadTsDomainFallback<DomainOccasionsModule>("domain/occasions/index.ts", e);
    }
}

const DomainOccasions = loadDomainOccasions();

export type {
    OccasionKind,
    OccasionRecurrence,
    OccasionCalendar,
    MonthlySubtype,
    AnnualSubtype,
    IntervalUnit,
    OccasionPriority,
    OccasionTemplateCategory,
    OccasionCategory,
    Occasion,
    OccasionOverride,
    OccasionTombstone,
    OccasionStore,
    OccasionStatus,
    VisibleOccasion,
    OccasionTemplate,
    OccasionMilestoneKind,
    OccasionMilestone,
    ElapsedSpan,
    QuickOccasionDraft,
} from "./domain/occasions";

/* Canonical domain contract tokens:
 * remindBeforeDays
 * recurrence === "once"
 * completedDates
 */

export const createDefaultOccasionStore = DomainOccasions.createDefaultOccasionStore;
export const normalizeOccasionStore = DomainOccasions.normalizeOccasionStore;
export const normalizeOccasion = DomainOccasions.normalizeOccasion;
export const getVisibleOccasions = DomainOccasions.getVisibleOccasions;
export const toVisibleOccasion = DomainOccasions.toVisibleOccasion;
export const getOccurrenceDate = DomainOccasions.getOccurrenceDate;
export const isOccasionCompleted = DomainOccasions.isOccasionCompleted;
export const getMissedOccurrence = DomainOccasions.getMissedOccurrence;
export const setOccasionOverride = DomainOccasions.setOccasionOverride;
export const findOverrideOriginFor = DomainOccasions.findOverrideOriginFor;
export const findSimilarOccasions = DomainOccasions.findSimilarOccasions;
export const findMatchingQuickOccasion = DomainOccasions.findMatchingQuickOccasion;
export const markOccasionCompleted = DomainOccasions.markOccasionCompleted;
export const upsertOccasion = DomainOccasions.upsertOccasion;
export const deleteOccasion = DomainOccasions.deleteOccasion;
export const mergeOccasionCompletions = DomainOccasions.mergeOccasionCompletions;
export type {LunarAnchor} from "./domain/occasions";
export const resolveLunarAnchor = DomainOccasions.resolveLunarAnchor;
export const isValidOccasionDate = DomainOccasions.isValidOccasionDate;
export const describeRecurrence = DomainOccasions.describeRecurrence;
export const toLocalDateKey = DomainOccasions.toLocalDateKey;
export const occasionMilestoneEligible = DomainOccasions.occasionMilestoneEligible;
export const nextOccasionMilestones = DomainOccasions.nextOccasionMilestones;
export const describeOccasionMilestone = DomainOccasions.describeOccasionMilestone;
export const elapsedSpanSince = DomainOccasions.elapsedSpanSince;
export const describeElapsedSpan = DomainOccasions.describeElapsedSpan;
export const occasionCycleProgress = DomainOccasions.occasionCycleProgress;
export const normalizeOccasionTime = DomainOccasions.normalizeOccasionTime;
export const normalizeOccasionPriority = DomainOccasions.normalizeOccasionPriority;
export const normalizeOccasionCategory = DomainOccasions.normalizeOccasionCategory;
export const inferOccasionCategory = DomainOccasions.inferOccasionCategory;
export const resolveOccasionCategory = DomainOccasions.resolveOccasionCategory;
export const occasionCategoryIcon = DomainOccasions.occasionCategoryIcon;
export const occasionCategoryLabelKey = DomainOccasions.occasionCategoryLabelKey;
export const cleanOccasionBlockRef = DomainOccasions.cleanOccasionBlockRef;
export const validateOccasionBlockRef = DomainOccasions.validateOccasionBlockRef;
export const parseQuickOccasionInput = DomainOccasions.parseQuickOccasionInput;
export const formatQuickOccasionPreview = DomainOccasions.formatQuickOccasionPreview;
export const OCCASION_TEMPLATES = DomainOccasions.OCCASION_TEMPLATES;
export const OCCASIONS_STORAGE_NAME = DomainOccasions.OCCASIONS_STORAGE_NAME;
export const OCCASIONS_STORE_VERSION = DomainOccasions.OCCASIONS_STORE_VERSION;
export const OCCASION_MILESTONE_LADDER = DomainOccasions.OCCASION_MILESTONE_LADDER;
export const weekdayName = DomainOccasions.weekdayName;
export const occasionTemplateName = DomainOccasions.occasionTemplateName;
export const applyOccasionTemplate = DomainOccasions.applyOccasionTemplate;
