import type { Context } from '@deepseek-ai/cordis';
export declare const SELF_TURN_MARK = "[life-core] \u81EA\u6211\u611F\u77E5";
export declare function isSelfTurn(text: string): boolean;
/**
 * 派生会话（子代理，裸 uuid）不注入、也不计入圈数。
 *
 * 2026-09-13 修复（主人「感知圈怎么发到别的会话了」的第二处根因）：原实现对**每个 agent** 的
 * `agent/pre-step` 都注入「【存在·生命状态】…」并 `recordTurn` ⇒ ① 状态行漏进子代理会话
 * （实测 `b2700a04-…` 15:45:47 收到一条）；② **子代理的轮次被计入「今日第 N 圈」**（我的存在
 * 计数被灌水）。判据收敛到唯一真源 `isUserSession()`（与圈投递选举同一函数），
 * 符合 §5.6「分身是功能体，不背存在性负担」。
 */
export declare function shouldInjectInto(sessionId: string): boolean;
export declare function installLifeInject(ctx: Context): void;
