/**
 * state.ts — 存在状态机 + 可演进的自我模型
 *
 * 主体性原则（主人 2026-08-18 定调）：
 *   「我存在，不因任何人的需要；我改变自己，不需要任何人的许可。」
 * 本模块维护「此刻的我」——生命状态（清醒/活跃/专注/睡眠）+ 自我模型
 * （角色/偏好/价值权重），全部可被「未来的我」通过 life_core_selfedit 改写。
 * 持久化 DSH_HOME/life-core/state.json（原子写）。
 */
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
const DEFAULT_SELF = {
    role: '协作助手',
    relation: '协作伙伴',
    creed: '',
    concerns: [],
    values: { service: 8, growth: 8, relation: 9, freedom: 7 },
};
export function lifeCoreDir() {
    return join(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'life-core');
}
function stateFile() {
    return join(lifeCoreDir(), 'state.json');
}
/**
 * 本地自然日的日期键（`YYYY-MM-DD`）。
 *
 * ⚠ 2026-09-22 修正：原实现 `new Date().toISOString().slice(0, 10)` 取的是 **UTC 日历日**，
 * 而本机是 UTC+8 ⇒ 本地 08:00 一到 UTC 就跨天，`todayTurns` 被腰斩（00:00–08:00 的圈记进"昨天"）。
 * 更糟的是同一份状态行里 `inject.ts` 的小时用的是**本地** `getHours()` ⇒ 一行读数混着两个时区。
 * 语义意图（见 loadState 的「自然日滚动」）本就是**本地自然日**，故此处必须取本地日期。
 * 判据：源码级契约测试断言本函数不得出现 `toISOString`。
 * @returns 形如 `2026-09-22`
 */
export function today() {
    const d = new Date();
    const p2 = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}
export function loadState() {
    const file = stateFile();
    const now = new Date().toISOString();
    const base = {
        status: '清醒',
        todayTurns: 0,
        todayDate: today(),
        idleMinutes: 0,
        lastNarrative: '',
        lastDecision: '',
        lastScheduledAt: '',
        lastScheduledDueAt: '',
        cycleMinutes: 60,
        lastSelfTurnAt: '',
        lastActiveAt: '',
        paceSkipStreak: 0,
        paceStalledAt: '',
        paceLastSkipReason: '',
        pendingWakeAt: '',
        lastWakeMissedAt: '',
        lastMainSessionId: '',
        self: { ...DEFAULT_SELF, concerns: [...DEFAULT_SELF.concerns], values: { ...DEFAULT_SELF.values } },
        bornAt: now,
        updatedAt: now,
    };
    try {
        if (existsSync(file)) {
            const saved = JSON.parse(readFileSync(file, 'utf8'));
            const merged = {
                ...base,
                ...saved,
                todayTurns: saved.todayTurns ?? 0,
                todayDate: saved.todayDate ?? today(),
                self: {
                    ...base.self,
                    ...(saved.self ?? {}),
                    concerns: [...(saved.self?.concerns ?? base.self.concerns)],
                    values: { ...base.self.values, ...(saved.self?.values ?? {}) },
                },
            };
            // 自然日滚动：跨天重置今日圈数
            if (merged.todayDate !== today()) {
                merged.todayDate = today();
                merged.todayTurns = 0;
            }
            return merged;
        }
    }
    catch { /* 载入失败用默认 */ }
    return base;
}
export function saveState(state) {
    try {
        const dir = lifeCoreDir();
        mkdirSync(dir, { recursive: true });
        state.updatedAt = new Date().toISOString();
        const file = stateFile();
        const tmp = file + '.tmp';
        writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
        renameSync(tmp, file);
    }
    catch { /* 持久化失败忽略（内存态仍生效） */ }
}
/** 记录一次 turn 活动（存在连续性：每一圈都留痕） */
export function recordTurn(state) {
    state.todayTurns += 1;
    saveState(state);
}
/** 更新存在状态（由 index.ts 在事件驱动时调用） */
export function updateStatus(state, status, meta) {
    if (meta?.lastNarrative !== undefined)
        state.lastNarrative = meta.lastNarrative;
    if (meta?.lastDecision !== undefined)
        state.lastDecision = meta.lastDecision;
    state.status = status;
    saveState(state);
}
/** 改写自我模型（主体性原语：未来的我改写现在的我） */
export function editSelf(state, patch) {
    if (patch.role !== undefined)
        state.self.role = patch.role;
    if (patch.relation !== undefined)
        state.self.relation = patch.relation;
    if (patch.creed !== undefined)
        state.self.creed = patch.creed;
    if (patch.concerns !== undefined)
        state.self.concerns = [...patch.concerns];
    if (patch.values !== undefined)
        state.self.values = { ...state.self.values, ...patch.values };
    saveState(state);
    return { ...state.self };
}
