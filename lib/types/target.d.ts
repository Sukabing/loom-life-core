/**
 * 圈（感知圈/唤醒）投递目标选举 —— 纯函数，可离线尸体测试。
 *
 * 事故（2026-09-13 主人：「感知圈怎么发到别的会话了」）：
 *   原实现 `agents.find(a => (a.session.header.delegationDepth ?? 0) === 0)` 取**列表第一个** root agent，
 *   且 `delegationDepth` 缺失时用 `?? 0` 兜底 ⇒ **裸 uuid 的子代理会话被判成 root**，
 *   于是圈被投进子代理会话与「碰巧排在前面」的其他会话（取证：3 个裸 uuid 会话各收到 17 圈）。
 *
 * 纪律（AGENTS.md §5.18 唤醒/通知投递纪律）：
 *   1. `session-*` 才是人用的会话；裸 uuid 是派生（子代理）会话，**永不投递**；
 *   2. 钉住的锚点只在**新鲜/仍在列表里**时优先，否则回退到最近活跃的用户会话；
 *   3. 每次投递留「为什么是这个目标」的证据行。
 *
 * @module target
 */
/** 用户会话判据：DSH 人类会话形如 `session-<uuid>`；子代理是裸 uuid。 */
export declare function isUserSession(sessionId: string): boolean;
export interface TargetCandidate {
    id: string;
    /** 最近一次用户输入时刻（ms）；未知填 0 */
    lastActiveAt: number;
}
export interface ElectOptions {
    /** 配置/状态里钉住的锚点会话 id（可为空） */
    pinned?: string;
    /** 锚点滞后的容忍窗口（ms），超过即判锚点腐化并改投最近活跃用户会话 */
    pinnedFreshMs?: number;
    now?: number;
}
export interface ElectResult {
    targetId: string;
    /** 裁决理由（写进证据行） */
    reason: string;
    /** 被排除的派生会话数（证据行用） */
    excludedDerived: number;
}
/**
 * 选举唯一的圈投递目标。
 * 判据优先级：① 锚点仍在候选且新鲜 → 用它；② 否则最近活跃的用户会话；③ 无用户会话 → null（响亮留痕）。
 */
export declare function electCircleTarget(candidates: readonly TargetCandidate[], options?: ElectOptions): ElectResult | null;
