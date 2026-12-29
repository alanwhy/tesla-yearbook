# 把日子，开成风景。

[打开 2026 用车回顾](https://alanwhy.github.io/tesla-yearbook/) · [Alan 的主页](https://alanwhy.github.io/)

Alan 与 ITesla 的 2026 用车纪念册。第五版面向桌面浏览器。银灰色 Model 3 始终在画面里，滚动依次展开序章、里程、月份、日常、远行、补能、日历和纪念八个章节。

- 加载时，山间行车动画显示资源下载、模型解码和画面准备阶段。等待统计数据和三维首帧就绪后进入页面。WebGL 不可用、加载出错或等待超过 30 秒时切换到本地静态画面，仍可查看统计、地图和生成海报。
- 默认跟拍沿车身平滑切换角度，可手动选择前侧、侧面、后侧、俯瞰，点击「跟拍」恢复自动镜头。左侧数据随滚动渐显，可点击底部导航直接跳转。
- 「随行」光线沿滚动进度从白天过渡到夜晚。序章和里程从春日城区与樱花大道出发，月份和日常经过夏日湖岸与风机，远行和补能转向秋日山林与夕照，日历和纪念抵达初雪与星夜。反向滚动可回看，手动选择晨光、暮色或夜晚时锁定光线，仍可滚动换景。
- 车辆使用 Ameer Studio 的 Tesla 2018 Model 3。前后轮分别按轮胎半径与路面位移同步旋转。草地、护栏、路标、林地与远山形成视差。车漆、天气、公路和速度均为艺术化演示。四季按章节编排，不代表当次旅程的时间、地点或实况。
- 地图：真实行政区边界，北京、河北、山东的已知省级足迹；支持缩放、拖动、地区聚焦、视野重置、最长单程关系示意与手动播放。省级代表点取公开边界包围盒中心；连线**不是 GPS 行驶路线**，不能据此度量行程距离。
- 海报：直接截取当前三维机位与统计，生成 1080 × 1660 PNG；不支持 WebGL 时使用静态场景。
- 可随时暂停或继续行驶。后台暂停绘制，系统开启「减少动态效果」时默认停车，机位直接切换。渲染限制像素比，复用固定光源下的车辆阴影。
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
- Model 3：**[Tesla 2018 Model 3](https://sketchfab.com/3d-models/tesla-2018-model-3-5ef9b845aaf44203b6d04e2c677e444f)**，作者 **[Ameer Studio](https://sketchfab.com/uchiha.321abc)**，**CC BY 4.0**。原始 GLB 自带对应署名与授权；本地资源及改动见 `models/model-3/CREDITS.md`、`manifest.json`。原模型 684,315 三角面，经简化后为 288,969 面，按车身和前后轮轴分别合并相同材质并量化压缩，资源约 3.75 MB。银灰色车漆、玻璃和灯光在运行时适配，保留原车型网格。
- HDR：**[Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky)**，Greg Zaal / Jarod Guest，Poly Haven **CC0**，本地 1K HDR 用于天空云层和 PMREM 环境照明。署名与来源见 `environment/CREDITS.md`。
- `scene.js`：车型加载与材质适配、自制循环公路和地形、滚动跟拍、手动机位与滚动分镜。`scene-still.png`、`cover.png` 与 PNG 海报均从本地场景渲染。静态回退仍显示真实 Model 3 场景。
- `landscape.js` 使用 Three.js 实例化几何、程序生成的纹理和着色器绘制城市、花树、湖面、帆船、风机、林地和木屋。通过滚动进度控制景物分布、灯光与雾色，使用行驶距离驱动风叶、花瓣、落叶与飘雪，暂停行驶时这些动态同步停止。
- `map-view.js`：行政区加载与交互、区域汇总、示意连线动画。地图按需加载，失败不阻塞其余统计。

更新 Three.js 时将 npm 对应版本 `build/three.module.js`、`build/three.core.js` 与 `LICENSE` 一起复制到 vendor；Leaflet 同样保留 ESM 文件、CSS、images 与 LICENSE。不要只替换单个 Three.js 模块文件。

GLTFLoader、HDRLoader、Meshopt 解码器及其工具依赖也保留在本地 `vendor/three/addons/`，版本与 Three.js 对齐。模型压缩使用 Meshoptimizer 1.3.0；源码与运行时均不引入音频。

## 重建车型资源

取得上述授权来源的原始 GLB 后，在仓库根目录运行：

```sh
blender --background --python tools/prepare-model.py -- /path/to/original.glb /tmp/model3-prepared.glb
npm install --prefix tools
node tools/compress-model.mjs /path/to/original.glb /tmp/model3-prepared.glb models/model-3/model.glb
```

脚本按本次选用资产的原始轴向规范化至 4.69 m 展示长度，保留与该文件对应的作者和授权。更新后同步生成静态回退、分享封面和主页缩略图；勿把本脚本的轴向假设直接套用于其他车型。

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

公路场景、章节文案与 Canvas 纪念海报独立创作；第三方车型和 HDR 按上述授权使用并署名。未复制 App 素材、音乐或品牌专属界面。个人作品，与 Tesla 官方无关联。
