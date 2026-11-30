# 第六阶段：功能接入准备 v1

本文保留接入初期的设计记录。当前已通过本机 H.264 RTSP/TCP 测试流验证 [PeopleCounter 实时监控](PEOPLECOUNTER-LIVE.md)；现场设备和厂商接口仍待联调。运行和验证说明以实时监控文档及项目 README 为准。

## 已落地

- `src/services/dashboard-gateway.mjs`：DashboardSnapshot 类型、运行时结构校验、隔离快照与异步适配器入口 `createDashboardGateway({read})`。
- `src/services/dashboard-source.mjs`：唯一演示源装配。指标卡、区域表、告警、图表、导出均不再直接引用演示数据文件。
- 异常结果区分 `SOURCE_UNAVAILABLE` / `INVALID_DATA`，不返回内部异常字符串，不静默回退demo。
- 当前页面仍消费启动时校验的静态快照；异步gateway尚未接Zustand，**不能宣称实时更新、断线恢复或真实接口已完成**。

## 临时展示契约（不是后端API）

参考 `DashboardSnapshot` JSDoc：source为demo/live；metrics四项id必须为online/total/peak/entries；regions含name/count/share/color；trend含HH:mm时间和total/entry/exit；distribution含label/value；alerts含time/text/severity(info/warning)。人数必须非负安全整数。空数组表示无记录，零表示已观测零值。当前指标value和占比是展示字符串，正式后端契约必须改为数值+格式化映射，颜色应由客户端定义，不要求设备返回色值。

## 接入前必须确定

1. 人流：来源系统/厂商、接口协议、只读授权范围、脱敏响应样本；在楼人数/日累计人流/进出人次各自口径、去重方式。
2. 时间：服务器时区、统计起止日、采样粒度、采集时间、数据延迟；历史记录需完整日期，不能仅HH:mm。
3. 区域：稳定ID、名称、是否覆盖全楼、人数口径；未覆盖全楼时不可强制区域之和等于在楼人数。
4. 告警：事件唯一ID、完整时间戳、来源、等级、确认/解除语义；目前仅展示内置样例，无确认控制写入。
5. 视频：厂商SDK或播放协议、鉴权方案、通道ID；Electron不能原生播放RTSP，需单独评估解码/授权/分发，不把URL直接放进video就声称接入。不在聊天提供账号密码。
6. 规则：规则归属服务端还是本机、阈值/作用区域/生效范围；未确定前按钮仍禁用，不擅自控制设备。

## 下一步边界

数据契约升级为原始业务数值和时间戳→异步gateway接Zustand（loading/ready/stale/error与刷新取消）→主进程只读白名单IPC→实际接口联调。固定域名、最小权限、请求超时与响应大小限制；凭据留主进程，不暴露给渲染进程、不写日志。上述是待实施项，当前没有网络适配器或新增IPC权限。

## 本轮验收

新增三项网关测试先失败再通过：快照隔离、五种畸形载荷拒绝、读取失败脱敏。最终strict/build通过，单测13/13，浏览器范围切换/演示事件/CSV及JSON实际下载回读1/1通过。首次浏览器截图在30s总预算超时，按120s重跑通过。已有ECharts大chunk警告。此次只做数据层迁移无CSS/布局修改，Electron本轮未重跑；Windows、真实接口、实时刷新均未验证。
