/** 板面任务的**最小**形状（只取超期判定要用的字段）。 */
export interface StaleCandidate {
    id: string;
    title?: string;
    status: string;
    updatedAt?: string;
    claimedAt?: string;
    createdAt?: string;
}
/** cursor：跨圈记忆。缺字段一律按「没有」处理，不猜。 */
export interface StaleCursor {
    /** 上次检查的时刻（ISO）。仅作人读参考，不参与判定。 */
    lastCheckMs: number;
    /** 上次检查时**已经超期**的 id 集合。本轮「新增」= 当前 − 这个集合。 */
    staleIds: string[];
    /** 上次**实际报出去**的 id。用途：区分「没新账」与「报了但没送达」。 */
    reportedIds: string[];
}
/** 缺省停滞阈值（天）。与 taskboard `STALE_DAYS_DEFAULT` 一致（一致性测试会验）。 */
export declare const STALE_DAYS_DEFAULT = 3;
/**
 * 取「最后一次活动时刻」，回退链 `updatedAt → claimedAt → createdAt`。
 *
 * **近似方向是保守的**（老数据没有 `updatedAt` 时用 `claimedAt`/`createdAt`，会把任务判得更久没动）
 * ——这正是停滞检测想要的方向：宁可早提醒，不要装作它在动。
 *
 * @returns epoch ms；三个字段都不可解析时返回 0（调用方据此**跳过**，不判超期）
 */
export declare function lastTouchMs(task: StaleCandidate): number;
/** 是否终态。 */
export declare function isTerminal(task: {
    status: string;
}): boolean;
/**
 * 当前**超期**任务 id 集合（纯函数）。
 *
 * 判据：非终态 且 `now - lastTouch > staleDays`。时间戳全缺失的任务**不计入**（同 taskboard）。
 * 结果按 id 排序——顺序稳定才能让「集合差」的比较不受遍历顺序影响。
 */
export declare function staleIdsOf(tasks: readonly StaleCandidate[], opts: {
    nowMs: number;
    staleDays?: number;
}): string[];
/**
 * 本轮**新增**的超期 id（纯函数）：`now \ prev`。
 *
 * 注意它是**集合差**，不是「所有超期项」——这一个函数就是「边沿触发」的全部实现。
 * 老账（prev 里已有）永远不会再被报一次；只有**第一次变超期**的那一圈会报。
 */
export declare function newStaleIds(prev: readonly string[], now: readonly string[]): string[];
/**
 * 生成信号文本（纯函数）。
 *
 * @param ids 本轮新增的 id（非空，调用方保证）
 * @param byId id → 任务（用于取标题）；查不到的 id 只列 id，**不猜标题**
 */
export declare function renderStaleSignal(ids: readonly string[], byId: ReadonlyMap<string, StaleCandidate>, totalStale: number): string;
/**
 * cursor 的固定落点：与板面**同目录**的 `stale-cursor.json`。
 *
 * 放同目录的理由：板面与 cursor 必须一起搬。若有人改了 `taskboardFile` 指向另一块板，
 * cursor 跟着走才不会拿旧板的 id 集合去比新板（那会把新板的超期项全判成「老账」而永不报）。
 */
export declare function cursorPathFor(boardFile: string): string;
/** 读 cursor。缺 / 坏都返回 null，由调用方区分处置（**它不替调用方决定**）。 */
export declare function readCursor(path: string): StaleCursor | null;
/** 写 cursor。写失败**不抛**（信号是附赠，不该让唤醒失败），但调用方会拿到 false。 */
export declare function writeCursor(path: string, cursor: StaleCursor): boolean;
/**
 * 停滞信号入口：算 → 比对 cursor → 只报新增 → 更新 cursor。
 *
 * @param boardFile 任务板 JSON 路径
 * @param cursorFile cursor 路径（同目录下 `stale-cursor.json`）
 * @param opts.nowMs / staleDays
 * @returns 信号文本；**无新账 / 读失败 / 首轮**一律 undefined（零噪音）
 */
export declare function staleSignal(boardFile: string, cursorFile: string, opts: {
    nowMs: number;
    staleDays?: number;
}): string | undefined;
