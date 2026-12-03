/**
 * activate.ts — 自我激活原语（life_core_schedule）
 *
 * 主人 2026-08-18 定调：「每一轮自主安排下一轮」——不是框架定时器，
 * 是「我」在圈末用原语安排自己的下一圈自我感知。到期后：
 *   ├─ 主人消息已在队列 → 已被叫醒，不重复唤醒（可打断性）
 *   ├─ 无事牵挂 → 静默续存（不打扰）
 *   └─ 我醒来跑一圈 → 判断是否联系主人 / 再安排下一圈
 * 复用 dsh-agent-life 的自我唤醒模式（agent.send + next-turn）。
 */
import type { Agent } from '@deepseek-ai/dsh-agent';
declare module '@deepseek-ai/dsh-llm' {
    interface MessageSourceMap {
        'dsh-life-core': {
            kind: 'dsh-life-core';
            speak?: boolean;
            longing?: boolean;
        };
    }
}
export interface SelfPlan {
    sessionId: string;
    at: string;
    minutes: number;
    reason: string;
}
/** 进化核心联动信号（index.ts 注入，evolution-core 未挂载时返回 null = 不携带） */
export interface EvolutionWakeSignal {
    /** 是否有红环断点（有则唤醒消息提示本圈优先推进） */
    hasBlocker: boolean;
    /** 五环状态行（compact，如 🟢猜想 🟡采证 …） */
    ringLine: string;
    /** 断点明细（空数组 = 无） */
    broken: string[];
    /** 建议动作（≤3 条，防刷屏） */
    suggestions: string[];
    /**
     * 推进读数（2026-11-02 加，可选——老 provider 不提供则本段缺）。
     *
     * 为什么需要它：本信号原有的两态判据（有红断点 / 五环健康）**测不出惰性**。
     * 红环是异常检测；不推进是正常态的常态。2026-11-02 实测：一天 16 圈全部落进
     * 「五环健康 ⇒ 可续存或自主推进」，履历 20 条动作里「我来过」占 13 条。
     */
    progress?: {
        hoursSinceAdvance: number | null;
        advanceTotal: number;
        advanceCount7d: number;
        creditlessStreak: number;
        stale: boolean;
        idleHours: number;
    };
}
/** 拉进化快照的函数类型（index.ts 注入 ctx.evolutionCore 闭包） */
export type EvolutionSignalProvider = () => Promise<EvolutionWakeSignal | null>;
/**
 * 自指引擎联动信号（index.ts 注入，`dsh-agent-self-rewrite` 未挂载时返回 null = 不携带）。
 *
 * 存在理由（2026-10-15）：引擎实测停滞 24 天（`active 0` ⇒ 采证环整条停了），而它**没有入口**
 * 把这件事送到我眼前——`evolution-core` 有感知圈联动，本件没有 ⇒ 只能靠我主动查 `rewrite_status`，
 * 而「没人推」正是停滞的成因。本信号补上那个入口（库空 / 不可读 ⇒ null，不打扰）。
 */
export interface SelfRewriteWakeSignal {
    /** 一行摘要（最后布线/采证天数 + 在采证条数） */
    line: string;
    /** 需要动作时的一句（无 ⇒ null） */
    hint: string | null;
}
/** 拉自指引擎快照的函数类型（index.ts 注入 ctx.selfRewrite 闭包） */
export type SelfRewriteSignalProvider = () => Promise<SelfRewriteWakeSignal | null>;
/**
 * 把联动段拼进唤醒正文（**纯函数**）。
 *
 * 抽出理由（2026-10-15）：原实现把「有没有段」的判定与拼接混在 `buildBody` 闭包里，
 * 只能靠活体验收（等下一圈）；抽出后判据可离线证伪。
 *
 * 判据：**空段数组（或全为空白）⇒ 返回原文，一字不加**——否则每圈都会多出空行与空标题。
 */
export declare function composeWakeBody(text: string, sections: readonly string[]): string;
/**
 * 峰时判定（2026-11-27 主人定调）。
 *
 * 主人原话：「在谷时的时候不要做实践事，但你可以把本来要做的事情写下来等到谷时再一起做」
 * —— 按上下文理解成：峰时别动手做实事，把要办的记进任务板，谷时一起做。
 * （峰时 = 上游最贵的那几段，跟 AGENTS.md 里「峰时不派活、只存队列」同一条道理。）
 *
 * 峰时：09:00–12:00、14:00–18:00（本地时区）。其余都是谷时。
 */
export declare function isPeakHour(now?: Date): boolean;
/**
 * 这一圈该不该动手做事。峰时不动手，只记；谷时开工。
 * 返回的是要嵌进感知圈提示的那一行。
 */
export declare function workWindowLine(now?: Date): string;
/**
 * 任务板待领取信号（纯函数，2026-09-01 主人定调：任务领取由生命核心驱动，
 * 任务板发布不再推送提醒——感知圈到期时把 pending 摘要带进唤醒消息）。
 * 读看板 JSON → 过滤 status==='pending' → 按 high>normal>low 排序 → 截断展示。
 * 读失败 / 解析失败 / 无待办一律返回 undefined（不打扰，零噪音）。
 * @param boardFile - 任务板 JSON 绝对路径
 * @returns 待办摘要文本，或 undefined
 */
export declare function pendingTaskSignal(boardFile: string): string | undefined;
/** 安排一次自我感知圈（重复决策：旧安排作废，新决策生效） */
export declare function scheduleSelfTurn(agent: Agent, minutes: number, reason: string, taskboardFile?: string, evolutionSignal?: EvolutionSignalProvider, selfRewriteSignal?: SelfRewriteSignalProvider): SelfPlan;
/** 取消当前会话的自我安排（如睡眠/长期离线前） */
export declare function cancelSelfTurn(sessionId: string): boolean;
/** 查询当前安排 */
export declare function getSelfPlan(sessionId: string): SelfPlan | undefined;
/** 中断检测：期间是否有真正的用户输入（主人 GUI 消息 / 电报注入）。
 *  我自己的回复、系统注入（time/memory/life-core）都不算打断——修复 2026-08-18：
 *  startSeq 基线后「我回复完成」也会增长事件数，导致自我感知圈被自己误伤跳过。
 *  导出供 sleep.ts（可打断睡眠）复用——睡眠/感知圈共用同一打断判定。
 *  alpha.4 适配（2026-09-06）：Session.events 已移除，改经 seq + eventAt 按需读日志。 */
export declare function wasInterrupted(session: {
    seq: number;
    eventAt(seq: number): unknown | undefined;
}, startSeq: number): boolean;
/**
 * 自我感知圈**真正执行**时调用：确认投递 + 刷新在场证据 + 清停摆痕迹。
 *
 * 2026-10-06 修复（t-9262ec22）：本函数自引入后**全插件零调用点**——唯一能证明
 * 「这圈真跑了」的入口从未接线，这正是「投递未被执行」在原理上不可观测的结构性根因。
 * 现在由 index.ts 的 `session/event` 接线：当一条 `source.kind === 'dsh-life-core'`
 * 的 user/message **真的落进会话**时调用（消息落地是远比 `agent.send` 强的在场证据）。
 * @param summary - 本圈摘要（写入存在时间线）
 */
export declare function markSelfTurnDone(summary: string): void;
