export type LifeEventKind = 'turn' | 'self-turn' | 'sleep' | 'wake' | 'checkpoint' | 'evolve' | 'memory' | 'selfedit' | 'restart' | 'status';
export interface LifeEvent {
    at: string;
    kind: LifeEventKind;
    /** 一句话摘要 */
    summary: string;
    /** 关联会话/对象 id（可选） */
    ref?: string;
}
export declare function appendLifeEvent(ev: LifeEvent): void;
/**
 * 读时间线：**最近 `limit` 条**（缺省 50；越界自动收敛到实际行数）。
 *
 * ⚠ 2026-09-25 事故：原实现写作 `lines.slice(-Math.max(limit, lines.length))`——
 * `Math.max` 让「上界」恒等于总行数 ⇒ `slice(-len)` **返回全量**，`limit` 是空转参数。
 * 症状：`life_core_status` 一次吐 **375,580 字节**（自 08-18 起的全部存在事件），
 * 且随天数增长越吐越多——增长型上下文炸弹（§5.9 规则 2 的同族：恒为全量不是判据）。
 * 判据：`tests/timeline-bound.test.mjs`（喂 200 行尸体，断言只回 limit 条；旧实现必红）。
 * `limit <= 0` 显式返回空数组——`slice(-0)` === `slice(0)` 会再变全量，别再踩。
 */
export declare function readTimeline(limit?: number): LifeEvent[];
/** 轮转：时间线过长时压缩（保留最近窗口 + 汇总旧段）——叙事压缩，不丢失 */
export declare function rotateTimeline(maxLines?: number): void;
