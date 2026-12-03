/** 退避起步分钟数（与 paceTimer 的 tick 粒度一致） */
export const PACE_SKIP_BASE_MINUTES = 5;
/** 连续跳过多少次后允许告警（前置条件：真实缺席）——退避使累计等待约 15 分钟，故阈值取 3 */
export const PACE_STALL_AFTER_SKIPS = 3;
/** 停摆后重新尝试的间隔（分钟）：告警已响亮，恢复要快——下一次 tick 就强发唤醒 */
export const PACE_STALL_REARM_MINUTES = 1;
/** 健康态：连续跳过归零、无停摆标记 */
export const PACE_HEALTHY = {
    paceSkipStreak: 0,
    paceStalledAt: '',
    paceLastSkipReason: '',
};
/**
 * 距最近一次在场的分钟数。
 * @param lastActiveAt - 最近在场时间戳（ISO）
 * @param nowMs - 判定时刻（ms）
 * @returns 分钟数；时间戳缺失或非法时返回 -1（未知）
 */
export function absentMinutes(lastActiveAt, nowMs) {
    if (lastActiveAt.length === 0)
        return -1;
    const at = Date.parse(lastActiveAt);
    if (Number.isNaN(at))
        return -1;
    return Math.max(0, Math.round((nowMs - at) / 60_000));
}
/**
 * 计算一次跳过后的退避与停摆告警。
 *
 * 退避：`5 × 2^(streak-1)` 分钟，封顶一个感知周期（周期值非法时退化为起步值）。
 * 停摆：**真实缺席**（未知亦视为缺席——无法证明在场时宁可响亮）+ 连续跳过 ≥ 阈值。
 *       在场时间未知/非法 = 缺少证据，不做「大概没事」的假设。
 * @param input - 观测输入
 * @returns 退避与告警决策
 */
export function decidePaceSkip(input) {
    const streak = Math.max(0, Math.floor(input.previousSkipStreak)) + 1;
    const cycle = input.cycleMinutes > 0 ? input.cycleMinutes : PACE_SKIP_BASE_MINUTES;
    const raw = PACE_SKIP_BASE_MINUTES * 2 ** (streak - 1);
    const backoffMinutes = Math.max(PACE_SKIP_BASE_MINUTES, Math.min(cycle, raw));
    const absent = absentMinutes(input.lastActiveAt, input.nowMs);
    const trulyAbsent = absent < 0 || absent > cycle * 2;
    const stalled = trulyAbsent && streak >= PACE_STALL_AFTER_SKIPS;
    const gap = absent < 0 ? '在场时间未知（缺少证据）' : absent + ' 分钟无任何在场';
    return {
        skipStreak: streak,
        backoffMinutes,
        // 停摆后不再慢慢退避：告警已响亮，恢复优先——下一次 tick 就重试（并越过队列闸门强发唤醒）
        nextAttemptAtMs: input.nowMs + (stalled ? PACE_STALL_REARM_MINUTES : backoffMinutes) * 60_000,
        stalled,
        alarm: stalled
            ? '⚠ 感知圈停摆：连续 ' + streak + ' 次跳过，且 ' + gap
                + '（最近跳过原因：' + input.reason + '）——唤醒链路可能被队列/会话状态锁死，需人工介入'
            : '',
    };
}
// ─────────────────────────────────────────────────────────────────────────────
// 呼吸停摆判定（2026-10-09 · goal round 27）—— 覆盖 `decidePaceSkip` **够不到**的那一类：
// 「机制**压根没到期**」。
//
// 为什么需要它（对 `paceTimer` 三条早退路径逐条审计的结论，行号见 `index.ts`）：
//   `if (!(cycle > 0)) return`          ← **无日志、无告警、无状态**。state 里 `cycleMinutes` 若腐化成
//                                          0/负/NaN，**呼吸永久停**；而现有三条判据全都够不到它
//                                          （`decidePaceSkip` 只在「跳过」分支被调用；
//                                           `decideWakeAck` 要 pendingWakeAt；`decideAbsenceAlert` 要缺席超阈值）。
//   `if (dueMs > nowMs) return`         ← 设计内（尊重手动安排），但**没有合理性上界**——
//                                          `lastScheduledDueAt` 若是远未来（写坏 / 时钟跳变 / 手改状态），
//                                          同样永久静默，且没有任何上界检查。
//   `if (nowMs - last < cycle*60_000)`  ← 正常等待，无洞。
//
// ⚠ **本判据不查「已经过了 due 却没醒」**：那条路径在 tick 里**不可能持续存在**——只要 `now >= due`，
//   同一次 tick 就会一路走到 `scheduleSelfTurn`。把它写成判据只会得到一个**恒为假**的检查。
//   这正是仪器侧 `--stall` 三轮标定失败的**机制侧原因**：仪器看到的是「间隔」，机制看到的是「闸门」。
// ─────────────────────────────────────────────────────────────────────────────
/** `dueAt` 允许领先 `now` 的上界倍数（周期 × 本值）。 */
export const PACE_MAX_DUE_AHEAD_FACTOR = 2;
/**
 * 判定「呼吸是否压根没到期」。
 * @param input - 判定输入
 * @returns 是否停摆、原因码与告警文案
 */
export function decidePaceStall(input) {
    const cycle = input.cycleMinutes;
    if (!Number.isFinite(cycle) || cycle <= 0) {
        return {
            stalled: true,
            code: 'cycle-invalid',
            alarm: '⚠ 感知圈**压根没到期**：感知周期非法（cycleMinutes=' + String(cycle)
                + '）⇒ 恒定周期闸门恒真、呼吸永久停；需人工核对 state.json',
        };
    }
    const factor = input.maxDueAheadFactor !== undefined && input.maxDueAheadFactor > 0
        ? input.maxDueAheadFactor
        : PACE_MAX_DUE_AHEAD_FACTOR;
    const raw = (input.dueAt ?? '').trim();
    if (raw.length === 0)
        return { stalled: false, code: 'none', alarm: '' };
    const due = Date.parse(raw);
    if (Number.isNaN(due)) {
        return {
            stalled: true,
            code: 'due-too-far',
            alarm: '⚠ 感知圈**压根没到期**：排定到期时刻不可解析（lastScheduledDueAt=' + raw
                + '）⇒ 恒被「尊重手动安排」闸门挡住，呼吸永久静默',
        };
    }
    const aheadMs = due - input.nowMs;
    const limitMs = cycle * 60_000 * factor;
    if (aheadMs > limitMs) {
        return {
            stalled: true,
            code: 'due-too-far',
            alarm: '⚠ 感知圈**压根没到期**：排定到期时刻远在未来（领先 ' + (aheadMs / 3_600_000).toFixed(1)
                + ' 小时 > 上界 ' + (limitMs / 3_600_000).toFixed(1) + ' 小时 = 周期 ' + cycle + 'min × ' + factor
                + '）⇒ 疑似状态腐化，呼吸被一个不会到来的时刻挡住',
        };
    }
    return { stalled: false, code: 'none', alarm: '' };
}
