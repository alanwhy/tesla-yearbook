# 把日子，开成风景。

[打开 2026 用车回顾](https://alanwhy.github.io/tesla-yearbook/) · [Alan 的主页](https://alanwhy.github.io/)

Alan 与 ITesla（黑色 Model 3 后轮驱动）的年度用车纪念册。移动端优先的七章滚动故事，包含月份里程/次数切换、出发时刻分布、旅途高光、补能、软件更新、每日行车日历，以及本地生成的 PNG 分享海报。支持键盘、减少动态效果设置、打印、加载失败提示。

## 数据

当前快照为 **2026-01-01 至 2026-12-29**，北京时间，最后采样时间 **2026-12-29 07:05**。

| 指标 | 已记录数值 |
| --- | ---: |
| 行程 | 890 次 |
| 行驶里程 | 9,901.34 km |
| 驾驶时间 | 16,270 分钟 |
| 有行程的日期 | 207 天 |
| 有车辆采样的日期 | 219 天 |
| 车辆采样 | 2,806,024 条 |
| 充电 | 59 次 |
| 充入电量 | 1,689.98 kWh |

4 月、7 月无车辆采样，9 月只有 3 个采样日；其余月份也有采集缺口。此报告是**已有记录的回顾**，不声称覆盖完整年度，也不使用里程表差值补齐缺失行程。不能把未记录日期直接视为未出行。

- 行程与充电按开始时间归入统计期。每日行程按出发日期归属，跨日行程不拆分。
- 距离、驾驶分钟、充电电量分别累加 TeslaMate `drives.distance`、`drives.duration_min`、`charging_processes.charge_energy_added`。
- 出发天数与采样覆盖天数分别从行程和采样日期去重，含义不同。
- 省级足迹仅来自已有行程起止地址；缺失地址不补猜，同一行程可涉及多个地区。**不代表所有途经地区**。
- 快充按充电明细 `fast_charger_present` 汇总；平均起止电量为充电事件的算术平均。
- 充电费用均未记录，因此没有“节省油费”“年度电费”等推算。充入电量不等同于行驶耗电。
- 软件更新展示的是记录事件，不保证每个事件都完成安装。
- 展示数字按位数四舍五入；完整统计值见 `data.json`。

`data.json` 仅含汇总、日级行程汇总、省级地区和软件版本。没有 GPS 坐标、详细地址、VIN、账户凭据或原始明细。网页只加载静态文件，不直接连接数据库，无分析追踪、无第三方运行时资源。

## 本地运行

不需要安装依赖或构建：

```sh
python3 -m http.server 8080
```

打开 `http://localhost:8080`。通过 HTTP 运行，避免 `file://` 对 JSON 读取的限制。

## 刷新数据

`tools/export.sql` 使用 `BEGIN READ ONLY` 与语句超时。日期范围、车辆 ID 为当前快照的固定值；新年度需要同时调整 SQL、页面元信息与文案。

在已有授权、SSH 密钥和数据库访问权限的环境中执行：

```sh
ssh your-server 'docker exec -i your-database-container psql -X -qAt -U teslamate -d teslamate -v ON_ERROR_STOP=1' < tools/export.sql > /tmp/tesla-yearbook-data.json
python3 -m json.tool /tmp/tesla-yearbook-data.json > data.json
```

SQL 不查询精确地址或 GPS 坐标。导出后检查月份汇总、总里程、次数与覆盖天数是否一致，再发布。服务器连接信息与密钥由本机管理，不写入此仓库。当前版本是手动快照，没有自动获取车辆数据或定时任务。

## 设计参考

- [网易云音乐 2025 年度报告，数英案例](https://www.digitaling.com/projects/378062.html)：分章叙事、由数据回到记忆。
- [网易云音乐 2026 年度报告](https://www.ithome.com/1/047/942.htm)：四季表达、个性化年度回顾。
- [高德 2025 年度出行报告](https://finance.sina.com.cn/tech/roll/2025-12-26/doc-inhecmrn1011550.shtml)：最长旅程、出发时刻和出行高光。
- [2025 年各 App 年度报告公开案例](https://www.4anet.com/p/01ke3cc2gmaag4ph26j0tsdntf)：QQ 音乐的统一主题视觉与 B站个性化纪念机制。

采用独立创作的蓝色公路矢量场景、章节文案与 Canvas 纪念海报。未复制 App 素材、音乐或品牌专属界面。个人作品，与 Tesla 官方无关联。
