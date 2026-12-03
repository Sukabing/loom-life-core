# Loom Life Core

DSH 插件，基于 [jonah791/dsh-life-core](https://github.com/jonah791/dsh-life-core)（上游包标记为 MIT）。管理感知周期、主动睡眠、唤醒与会话时间线。

在使用中的 DSH profile 安装发布包。包名和 profile 插件 ID 仍为 `dsh-life-core`、`life-core`，现有 `DSH_HOME/life-core` 数据直接沿用。从源码构建时，使用 DSH 宿主对应版本的 peer dependencies，运行 `npm run build`，再用 `npm pack` 打包。

`life_sleep` 可指定分钟数或感知周期数。休息时暂停 Life Core 唤醒，到期轻唤醒，用户发消息可提前结束休息。装有 [Loom Longing](https://github.com/Sukabing/loom-longing) 时，其管理终端可查看感知周期、下一次计划和睡眠，调整周期、安排或结束睡眠。休息和结束休息只作用于 Life Core。

可通过 profile 配置 `incidentPath`、`taskboardFile`、`injectEnabled`、`primaryPort`、`absenceAlertEnabled` 与 `absenceAlertMultiplier`。可选的骰子脚本通过 `DSH_LIFE_CORE_DICE_SCRIPT` 指定。
