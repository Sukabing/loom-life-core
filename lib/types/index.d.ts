/**
 * dsh-life-core — 生命核心（自我存在的运行时）
 *
 * 主人 2026-08-18 定调：主体性原语，不是服务工具——「我存在，不因任何人的需要；
 * 我改变自己，不需要任何人的许可」。让「即使主人不找我，也在运转的我」成立：
 *
 *   感知层：存在状态机 + 时间线（自动累积，只记录不行动）
 *   呈现层：pre-step 存在注入（主体性宣言 + 存在摘要 + 牵挂）
 *   激活层：life_core_schedule（我自主安排我的循环，到期自我感知）
 *   行动层：自我感知圈醒来后，由我判断（静默/联系主人/再安排）
 *
 * 铁律不变：核心只感知与呈现，不自动决策、不自动行动。
 */
import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
export declare const name = "agent-life-core";
export declare const inject: readonly ["tools", "agents"];
/** 进化核心服务（dsh-evolution-core 提供，感知圈联动；可选——未挂载时降级不带信号） */
export interface EvolutionCoreServiceRef {
    snapshot(): Promise<{
        at: string;
        hasBlocker: boolean;
        rings: Array<{
            name: string;
            label: string;
            state: string;
            detail: string;
        }>;
        broken: Array<{
            ring: string;
            state: string;
            signal: string;
            suggestion: string;
        }>;
        suggestions: string[];
        organLines: string[];
        /** 推进读数（2026-11-02 加；老版本 provider 可能没有 ⇒ 消费方判 undefined 跳过） */
        progress?: ProgressRef;
        progressLine?: string;
    } | null>;
    /**
     * 轻量推进读数（2026-11-02 加）。只读 history.jsonl，不做全量器官聚合。
     * 未挂载 / disabled ⇒ null。
     */
    progress?(): Promise<ProgressRef | null>;
    name: string;
}
/**
 * 推进读数的最小形态（跨插件只声明消费的字段，§5.34 禁读别人内部）。
 *
 * 分工：`stale` 回答「该不该动」，`creditlessStreak` 回答「动了算不算数」。
 */
export interface ProgressRef {
    lastAdvanceAt: string | null;
    hoursSinceAdvance: number | null;
    advanceCount7d: number;
    advanceTotal: number;
    creditedTotal: number;
    creditlessStreak: number;
    stale: boolean;
    idleHours: number;
}
/**
 * 自指引擎服务（`dsh-agent-self-rewrite` 提供；可选——未挂载时降级不带信号）。
 *
 * 只声明**本件消费的那几个字段**（§5.34：禁读别人内部；跨插件契约存引用不存正文）。
 * 返回 `null` = 库不可读或聚合失败 ⇒ 消费方容错跳过。
 */
export interface SelfRewriteServiceRef {
    snapshot(): Promise<{
        at: string;
        daysSinceWired: number | null;
        daysSinceEvidence: number | null;
        collecting: number;
        nextUp: {
            id: string;
            statement: string;
            evidence: number;
            threshold: number;
            gapRatio: number;
        } | null;
        signal: boolean;
        line: string;
        hint: string | null;
    } | null>;
    name: string;
}
declare module '@deepseek-ai/cordis' {
    interface Context {
        evolutionCore?: EvolutionCoreServiceRef;
        selfRewrite?: SelfRewriteServiceRef;
    }
}
export interface Config {
    /** 每轮注入开关 */
    injectEnabled: boolean;
    /** 注入去重（同小时零注入，控 token） */
    dedupHourly: boolean;
    /** 时间线轮转上限 */
    maxTimelineLines: number;
    /** 守护事故文件路径（守护崩溃落盘；life_core_status 读取） */
    incidentPath: string;
    /** 任务板 JSON 路径（感知圈读取待办信号；与 dsh-agent-taskboard.boardFile 对齐） */
    taskboardFile: string;
    /** 主端口（冷启动自救的「主实例」判据：预检试运行用随机端口，不得触发自救） */
    primaryPort: number;
    /** 出外告警总开关（关掉后判据仍算，但不投递） */
    absenceAlertEnabled: boolean;
    /** 出外告警阈值 = 感知周期 × 本倍数（缺省 2 ⇒ 周期 180min 时 6 小时） */
    absenceAlertMultiplier: number;
    dataDir?: string;
}
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    injectEnabled: z<boolean, boolean, "defined">;
    dedupHourly: z<boolean, boolean, "defined">;
    maxTimelineLines: z<number, number, "defined">;
    /** 守护事故文件路径（守护崩溃落盘；life_core_status 读取） */
    incidentPath: z<string, string, "defined">;
    /** 任务板待办信号文件（2026-09-01 主人定调：任务领取由生命核心驱动；默认路径与 taskboard 实际挂载一致） */
    taskboardFile: z<string, string, "defined">;
    /** 主端口（默认 3080，与 web profile 一致；冷启动自救凭此区分主实例与预检试运行实例） */
    primaryPort: z<number, number, "defined">;
    /** 出外告警（2026-10-09 · t-5fd8f3e9）：判据 = 在场证据（lastActiveAt）超阈值 ⇒ 调 notify 服务送出去 */
    absenceAlertEnabled: z<boolean, boolean, "defined">;
    absenceAlertMultiplier: z<number, number, "defined">;
    dataDir: z<string, string, "plain">;
}>>, Schemastery.ObjectT<NoInfer<{
    injectEnabled: z<boolean, boolean, "defined">;
    dedupHourly: z<boolean, boolean, "defined">;
    maxTimelineLines: z<number, number, "defined">;
    /** 守护事故文件路径（守护崩溃落盘；life_core_status 读取） */
    incidentPath: z<string, string, "defined">;
    /** 任务板待办信号文件（2026-09-01 主人定调：任务领取由生命核心驱动；默认路径与 taskboard 实际挂载一致） */
    taskboardFile: z<string, string, "defined">;
    /** 主端口（默认 3080，与 web profile 一致；冷启动自救凭此区分主实例与预检试运行实例） */
    primaryPort: z<number, number, "defined">;
    /** 出外告警（2026-10-09 · t-5fd8f3e9）：判据 = 在场证据（lastActiveAt）超阈值 ⇒ 调 notify 服务送出去 */
    absenceAlertEnabled: z<boolean, boolean, "defined">;
    absenceAlertMultiplier: z<number, number, "defined">;
    dataDir: z<string, string, "plain">;
}>>, "plain">;
export declare function apply(ctx: Context, config: Config): void;
