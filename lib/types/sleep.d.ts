/**
 * sleep.ts — 可打断睡眠原语（life_sleep，2026-08-19 从 dsh-agent-life 迁入合并）
 *
 * 生命循环的「离线休息」原语：安排一次可打断的睡眠，到期自动自我唤醒。
 * 主人消息随时打断（事件一到即取消定时器；到期时 inbox 已有待处理输入则不重复唤醒）。
 * 每次睡眠都是 agent 的自主决策：reason 必填，记入决策日志 + 存在时间线。
 *
 * 与 activate.ts（自我感知圈）的关系：感知圈是「呼吸」，睡眠是「长休息」——
 * 机制同源（到期 send 唤醒 + 可打断性），语义不同（睡眠醒来继续，感知圈醒来判断）。
 * 打断判定共用 activate.ts 的 wasInterrupted（精确版：排除自身 plugin 注入）。
 */
import type { Agent } from '@deepseek-ai/dsh-agent';
/** 单次睡眠上限（7 天，防手误）；agent 决策理应远小于此。 */
export declare const MAX_SLEEP_MINUTES: number;
export interface SleepPlan {
    readonly until: string;
    readonly reason: string;
}
export interface SleepDecision {
    readonly sessionId: string;
    readonly at: string;
    readonly minutes: number;
    readonly reason: string;
}
/** 安排一次可打断睡眠（重复决策：旧安排作废，新决策生效）。 */
export declare function scheduleSleep(agent: Agent, minutes: number, reason: string, incidentPath: string, taskboardFile?: string): SleepPlan;
export declare function restoreSleep(agent: Agent, incidentPath: string, taskboardFile?: string): boolean;
export declare function interruptSleep(sessionId: string): void;
/** 查询当前睡眠安排（供 life_core_status 呈现）。 */
export declare function getSleepPlan(sessionId: string): SleepPlan | undefined;
/** Date → 'HH:MM'（本地时区）。 */
export declare function fmtClock(d: Date): string;
/**
 * ISO 时间串（`toISOString()` 产出的 **UTC** 形式）→ 本地 'HH:MM'。
 *
 * 存在理由（2026-10-29 实测）：`life_core_status` 的 render 曾对 `sleep.until` /
 * `paceStalledAt` / 时间线 `at` 三处各自就地 `.slice(11, 16)` —— 那截出的是 **UTC
 * 的小时分钟**，而人读的是本地时刻。本机 UTC+8 下「睡眠至 08:03」被显示成「至 00:03」，
 * 我据此差点判定「睡眠根本没排上」，白查了 state.json 与决策日志。
 *
 * 同错误被写了三遍的根因：`fmtClock` 一直存在且正确（唤醒消息在用），但**没导出**，
 * render 那边拿不到 ⇒ 三处各自就地截取。单一真源不导出，等于不存在。
 *
 * 失败行为：空 → 空串；不可解析 → **原样返回入参**（不伪造 'NaN:NaN'）——
 * 保留坏值让它在读数里露出来，而不是变成一个看起来正常的时间。
 */
export declare function fmtIsoClock(iso: unknown): string;
/** 读取守护事故记录（life_core_status 呈现用；无文件返回 null）。 */
export declare function readIncident(incidentPath: string): string | null;
