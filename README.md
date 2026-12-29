# 把日子，开成风景。

[打开 2026 用车回顾](https://alanwhy.github.io/tesla-yearbook/) · [Alan 的主页](https://alanwhy.github.io/)

Alan 与 ITesla（黑色 Model 3 后轮驱动）的年度用车纪念册。第二版以 **Three.js 三维车辆光影**和 **Leaflet 交互足迹地图**为主视觉，使用统一蓝调夜航配色。保留七章滚动故事、月份切换、出发时刻、旅途高光、补能、软件更新、行车日历与本地 PNG 海报。

- 三维开场：程序化风格化轿车、物理材质、环境反射、山体、道路、光线与雾；提供追光、侧面、俯瞰机位和暮色/晨光切换。场景属于艺术化示意，不是车辆外观的精确复刻。
- 地图：真实行政区边界，北京、河北、山东的已知省级足迹；支持缩放、拖动、地区聚焦、视野重置、最长单程关系示意与手动播放。省级代表点取公开边界包围盒中心；连线**不是 GPS 行驶路线**，不能据此度量行程距离。
- 海报：直接截取当前三维机位与统计，生成 1080 × 1660 PNG；不支持 WebGL 时使用静态场景。
- 性能：限制像素比，交互期间限制到约 30 帧，稳定后停止重绘，滚出首屏或页面进入后台时暂停；减少动态效果设置下机位直接切换。WebGL 不可用时静态回退，统计和地图可独立使用。
- 核心运行资源、地图几何与字体策略均由本地提供，无 CDN、远程瓦片或第三方追踪依赖。支持键盘、减少动态效果、打印和独立加载失败提示。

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

`data.json` 仅含汇总、日级行程汇总、省级地区和软件版本。没有私人 GPS 坐标、详细地址、VIN、账户凭据或原始明细。`geo/provinces.geojson` 只包含公开行政区几何，与车辆原始位置无关。网页只加载静态文件，不直接连接数据库，无分析追踪、无外部运行时请求。

## 三维与地图资源

- Three.js **0.188.0 / r188**，本地 `vendor/three/`；MIT 授权见对应 `LICENSE`。
- Leaflet **1.9.4**，本地 `vendor/leaflet/`；BSD-2-Clause 授权见对应 `LICENSE`。
- `geo/provinces.geojson`：由 [geoBoundaries CHN ADM1 元数据](https://www.geoboundaries.org/api/current/gbOpen/CHN/ADM1/) 指向的简化行政区数据整理，仅规范化展示属性，保留地理几何。源为 geoBoundaries / Wikimedia Commons，元数据授权 **Public Domain**，代表年份 2019。下载源为 [geoBoundaries 公共发布目录](https://github.com/wmgeolab/geoBoundaries/tree/main/releaseData/gbOpen/CHN/ADM1)。可视范围限制为足迹附近的区域视图；地图始终显示 Leaflet 与 geoBoundaries 署名。
- `scene.js`：原创参数化车辆与场景。`scene-still.png`、`cover.png` 与 PNG 海报均从本地场景渲染，不使用外部车型素材。
- `map-view.js`：行政区加载与交互、区域汇总、示意连线动画。地图按需加载，失败不阻塞其余统计。

更新 Three.js 时将 npm 对应版本 `build/three.module.js`、`build/three.core.js` 与 `LICENSE` 一起复制到 vendor；Leaflet 同样保留 ESM 文件、CSS、images 与 LICENSE。不要只替换单个 Three.js 模块文件。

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

采用独立创作的三维公路场景、风格化车辆、章节文案与 Canvas 纪念海报。未复制 App 素材、音乐或品牌专属界面。个人作品，与 Tesla 官方无关联。
