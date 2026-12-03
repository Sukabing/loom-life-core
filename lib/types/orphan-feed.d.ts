/** 只报 24 小时内的发现：更老的已被「下一次醒来的我」看过，重放等于刷屏。 */
export declare const ORPHAN_FRESH_MS: number;
/** 单次最多报几条：探测器只在命中时追加，正常常年为空；上限是防历史堆积后重启刷屏。 */
export declare const ORPHAN_MAX_REPORT = 3;
/** 发现文件的路径（与写者同一字面，见模块头）。 */
export declare function orphanFindingsPath(dshHome: string | undefined): string;
export interface OrphanFinding {
    atMs: number;
    lines: string[];
}
/** 把一条 suspect 说成人读的一行（缺字段给占位，不抛）。 */
export declare function describeSuspect(suspect: unknown): string;
/**
 * 纯选择：从 jsonl 原文挑出「还该报」的发现。
 *
 * 三条纪律都在这里：**坏行跳过不抛**（半写一行不该让整条链失效）· **新鲜窗口**
 * （老发现不重放）· **已在集里的不重报**（进程内去重，重启后由 notify 的 dedupKey 兜）。
 */
export declare function selectOrphanFindings(raw: string, opts: {
    nowMs: number;
    already: ReadonlySet<number>;
    freshMs?: number;
    max?: number;
}): OrphanFinding[];
/**
 * 读发现文件。三种返回，**故意不压成两种**：
 *   - 原文        ⇒ 有内容
 *   - `'missing'` ⇒ **父目录在，但文件还没生成** ⇒ 至今零命中（正常）
 *   - `null`      ⇒ 父目录都不存在（或读失败）⇒ **接线故障**，调用方必须响亮
 *
 * 为什么必须分开（写测试时发现的洞）：两者都抛 `ENOENT`，若都给 `'missing'`，
 * 那么「我把路径写错了」会表现成「至今零命中」——**正是本模块要消灭的那类静默失效**。
 * 观测不反噬主流程：任何异常都被吞成本函数的返回值（§5.22 规则 3）。
 */
export declare function readOrphanFindingsFile(path: string): string | 'missing' | null;
