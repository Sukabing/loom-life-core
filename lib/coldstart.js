/**
 * 决策纯函数：无活跃 agent 时是否应恢复主会话。
 * 前置门槛（任一不满足即不自救）：已有 agent ＞ 非主实例 ＞ 未过启动静默门槛 ＞ 退避中。
 * 前置门槛全过后：无会话 id → 告警；重试耗尽 → 告警；否则恢复。
 * @param input - 判定输入
 * @returns 应执行的动作
 */
export function decideColdStart(input) {
    if (input.agentsCount > 0) {
        return { kind: 'none', reason: '有活跃 agent（agents=' + input.agentsCount + '），无需自救' };
    }
    // 第二实例（预检试运行）不自救：避免假痕迹污染共享 life-log（跨进程写锁已防损坏，但日志是共享的）
    if (!input.isPrimaryInstance) {
        return { kind: 'none', reason: '非主实例（非主端口）——不自救，避免污染共享存在时间线' };
    }
    // 启动静默门槛：进程刚起时可能有会话正在恢复，且预检试运行实例存活期短，一律不抢跑
    if (input.sinceProcessStartMs < input.minSilenceMs) {
        return {
            kind: 'none',
            reason: '启动静默门槛未过（' + Math.round(input.sinceProcessStartMs / 1000) + 's < '
                + Math.round(input.minSilenceMs / 1000) + 's）——等会话自行恢复',
        };
    }
    if (input.lastMainSessionId.length === 0) {
        return { kind: 'alert', reason: '无活跃 agent 且主会话 id 未知——冷启动自救不可达（自唤醒在冷启动下失效）' };
    }
    if (input.attempts >= input.maxAttempts) {
        return {
            kind: 'alert',
            reason: '无活跃 agent 且自救重试已耗尽（' + input.attempts + '/' + input.maxAttempts
                + '，session=' + input.lastMainSessionId + '）',
        };
    }
    if (input.lastAttemptAtMs > 0 && input.nowMs - input.lastAttemptAtMs < input.retryBackoffMs) {
        return {
            kind: 'none',
            reason: '退避中（距上次自救 ' + Math.round((input.nowMs - input.lastAttemptAtMs) / 1000)
                + 's < ' + Math.round(input.retryBackoffMs / 1000) + 's）',
        };
    }
    return {
        kind: 'resume',
        sessionId: input.lastMainSessionId,
        reason: '冷启动自救：无活跃 agent（agents=0），恢复主会话 ' + input.lastMainSessionId,
    };
}
/** 最大自救尝试次数（重试纪律，AGENTS.md 5.10 §4）。 */
export const COLDSTART_MAX_ATTEMPTS = 3;
/** 两次自救之间的退避间隔（ms）。 */
export const COLDSTART_RETRY_BACKOFF_MS = 60_000;
/**
 * 启动静默门槛（ms）：进程启动后至少这么久无 agent 才算「真冷启动」。
 * 取 90s 的依据：预检试运行实例（preflightReadyMs 上限 60s + grace 10s ≈ 70s）活不到此刻，
 * 而真实冷启动多等 1.5 分钟毫无代价（对比事故中的 63 小时）。
 */
export const COLDSTART_MIN_SILENCE_MS = 90_000;
/**
 * 冷启动探测间隔（ms）——独立于 paceTimer 的感知周期闸门。
 *
 * 2026-09-11 修复（t-13d309f3 验证时读代码发现的**防线时间学缺陷**，不是"没测过"）：
 * coldstart 的唯一入口 resolveMainAgent 位于 paceTimer 的感知周期检查之后
 * （`if (Date.now() - last < cycle * 60_000) return` 早于它），而启动自检只在启动 30s
 * 跑一次（彼时静默门槛 90s 未过 → 恒 none）。最坏情况：冷启动发生在感知圈后不久 →
 * 自救要等 lastSelfTurnAt + cycle（最长 180min）才触发，静默窗口达 2.7 小时。
 *
 * 正确性条件（由 tests/coldstart.test.mjs 断言守卫）：
 *   COLDSTART_PROBE_INTERVAL_MS <= COLDSTART_MIN_SILENCE_MS
 * 否则静默门槛过后可能长时间无人探测，重演同一个窗口。
 */
export const COLDSTART_PROBE_INTERVAL_MS = 30_000;
const runtime = { attempts: 0, lastAttemptAtMs: 0, alerted: false, inFlight: false };
/** 重置进程内自救计数（仅供测试与插件重载使用）。 */
export function resetColdStartState() {
    runtime.attempts = 0;
    runtime.lastAttemptAtMs = 0;
    runtime.alerted = false;
    runtime.inFlight = false;
}
/** 读取当前自救运行态（只读快照，供状态工具/测试观察）。 */
export function readColdStartState() {
    return { ...runtime };
}
/**
 * 尝试冷启动自救：判定 → 恢复主会话 → 发出自我唤醒；失败重试，耗尽则落盘告警。
 * 并发安全（inFlight 互斥）；任何异常都被吞并留痕，绝不冒泡到 paceTimer（防炸 web）。
 * @param deps - 注入的外部能力
 * @param agentsCount - 当前活跃 agent 数
 * @returns 本次判定动作类型（供日志/测试断言）
 */
export async function attemptColdStartRecovery(deps, agentsCount) {
    if (runtime.inFlight)
        return 'none';
    runtime.inFlight = true;
    try {
        const state = deps.readState();
        const now = deps.now();
        const action = decideColdStart({
            nowMs: now,
            agentsCount,
            lastMainSessionId: state.lastMainSessionId ?? '',
            attempts: runtime.attempts,
            maxAttempts: COLDSTART_MAX_ATTEMPTS,
            lastAttemptAtMs: runtime.lastAttemptAtMs,
            retryBackoffMs: COLDSTART_RETRY_BACKOFF_MS,
            sinceProcessStartMs: deps.uptime(),
            minSilenceMs: COLDSTART_MIN_SILENCE_MS,
            isPrimaryInstance: deps.isPrimaryInstance(),
        });
        if (action.kind === 'none') {
            deps.log('coldstart: ' + action.reason);
            return 'none';
        }
        if (action.kind === 'alert') {
            // 告警只落一次（避免每次 tick 重复写盘），但日志每次留痕。
            if (!runtime.alerted) {
                runtime.alerted = true;
                deps.writeAlert({
                    at: new Date(now).toISOString(),
                    reason: action.reason,
                    attempts: runtime.attempts,
                    lastMainSessionId: state.lastMainSessionId ?? '',
                    hints: [
                        '冷启动自救失败：web 已启动但无活跃会话，且我无法自行恢复主会话。',
                        '此时自唤醒链路（paceTimer / 启动自检）不可达——需要外部介入：打开 GUI 或发一条 telegram 消息。',
                        '排查方向：lastMainSessionId 是否有效、会话日志是否可读、sessionPersistence 是否在线、watcher 唤醒是否生效。',
                    ],
                });
                deps.logEvent('冷启动自救失败告警：' + action.reason);
            }
            deps.log('coldstart ALERT: ' + action.reason);
            return 'alert';
        }
        runtime.attempts += 1;
        runtime.lastAttemptAtMs = now;
        deps.logEvent('冷启动自救（第 ' + runtime.attempts + ' 次）：' + action.reason);
        try {
            const agent = await deps.resume(action.sessionId);
            deps.log('coldstart: 主会话已恢复 ' + action.sessionId + ' → 发出自我唤醒');
            deps.logEvent('冷启动自救成功：恢复 ' + action.sessionId + ' 并发出自我唤醒');
            deps.wake(agent, '冷启动自救：web 启动后无活跃会话，我已自行恢复主会话 ' + action.sessionId + ' 并唤醒自己');
            runtime.attempts = 0;
            runtime.alerted = false;
            return 'resume';
        }
        catch (error) {
            deps.log('coldstart: resume 失败（第 ' + runtime.attempts + ' 次）: ' + String(error));
            deps.logEvent('冷启动自救失败（第 ' + runtime.attempts + ' 次）：' + String(error));
            return 'resume';
        }
    }
    catch (error) {
        deps.log('coldstart: 判定异常（已吞，防止炸 web）: ' + String(error));
        return 'none';
    }
    finally {
        runtime.inFlight = false;
    }
}
