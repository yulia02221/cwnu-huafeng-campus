# 西华师范大学 · 华凤校区高清漫游

在 [view-LXF 的校园漫游](https://github.com/view-LXF/cwnu-huafeng-campus) 基础上改进实体、材质和渲染。保留西河、西山两个片区的 115 处建筑轮廓、251 段道路、117 个观察机位与原有行车路线，支持步行、驾车、飞行和地图定位。

[![晴昼的迎曦湖，均衡档电影巡游第 33 秒的树冠和倒影](docs/yingxi-balanced.jpg)](docs/yingxi-motion.md)

## 打开高清版

用启用硬件加速的 Chrome 或 Edge 打开 **`build/index.html`**。请先按[快速打包](#快速打包)生成这个文件。根目录的 `index.html` 保留第十三版，方便回看。

- **对比湖边树木**　在电影巡游第 33 秒看雕像两侧的树冠、垂柳和湖面倒影。查看[慢移、快转与停稳后的同机位对比](docs/yingxi-motion.md)，或回看[第一轮树冠修复](docs/yingxi.md)。在地址末尾加 `#view-48-1` 可近看西山公寓林荫通道两侧的树枝。[流畅档湖岸](docs/yingxi-shore.jpg)与[均衡档湖岸](docs/yingxi-balanced.jpg)取自同一机位。另有[湖区俯瞰图](docs/lake.jpg)。
- **检查远景**　按 **F** 搜索「朝阳楼远眺」，拖动鼠标慢慢横移，松手后观察窗框、校训金字、连廊和石阶。按 **R** 回到原机位。也可以在本地网页地址末尾加 `#scene-12` 直达。在 WebGL 2 下，三档画质默认开启远景防闪。回退到 WebGL 1 时不启用这项功能，实际状态可在「漫游设置」的画质说明中查看。
- **看细节**　按 **F** 在「精选」里打开「雨霁通贤桥」，绕车查看漆面反射、轮毂和灯组。去「钟鼓楼远眺」看瓦面与山脊，或打开「理科楼窗影」「体育馆旁的单车」「灯塔路电动车」和「五环大道停车区」查看近景。
- **实时 4K**　在右上角设置中勾选「固定 4K 渲染」，推荐使用独立显卡。16∶9 画幅下目标为 3840 × 2160，其他画幅保持比例。勾选「显示帧率与分辨率」可查看实际尺寸。若行车不流畅，可关闭固定 4K，改用均衡档和动态分辨率。
- **保存大图**　按 **O** 打开摄影模式，选择 **4K**，按 **P** 下载无界面的 PNG。拍照分辨率可独立选择。硬件支持浮点混合时，精细档在独显上合成四次采样，减轻栏杆、叶片和车身边缘的锯齿。

**参与建模**　从 [分区源码索引](model/README.md) 找到目标建筑或道路，再看 [修改示例和 PR 流程](CONTRIBUTING.md)。

## 快速打包

下载本分支后，在项目根目录执行以下命令。只需安装 Pillow，即可用仓库内的原始参考场景生成新版网页。

```powershell
python -m pip install -r requirements-web.txt
python -X utf8 build.py --web-only
```

打开 **`build/index.html`**。Windows 双显卡电脑可以双击 [tools/Play.cmd](tools/Play.cmd) 请求使用高性能显卡，实际选择由系统决定。浏览器使用独立的临时配置。右上角设置可显示帧率、渲染尺寸和显卡品牌，也可关闭动态分辨率。

按 **N** 选择路线，**G** 巡航，**C** 换镜头，**T** 在夕照、晴昼、蓝调、微雨和雨后之间切换。按 **F** 搜索地点或选择精选机位，**O** 进入摄影模式，**P** 保存 PNG。另见[操作说明](操作说明.md)和[渲染与测试说明](docs/漫游性能.md)。

鼠标拖动环视，滚轮调焦。WASD 移动，Q 和 E 升降，Shift 加速，M 切换地图，H 隐藏界面。在地址末尾追加 `#view-106` 查看进德楼长梯，也可用 `#road-84` 或 `#osm-1350866719` 定位。

## 从源码构建

以下命令以 Python 3.13 和 Windows PowerShell 为例，从本项目根目录执行。首次安装依赖需要网络，模型生成过程使用仓库内的数据。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe build.py
.\.venv\Scripts\python.exe tools/check.py
```

构建后打开 `build/index.html`。macOS 或 Linux 可将 Python 路径换成 `.venv/bin/python`。此前在 Windows、Python 3.13 和 Chrome 上验证过完整构建。本轮网页构建和渲染回归使用 Linux、Chrome 与 SwiftShader。构建时请预留数 GB 内存。

| 要改的内容 | 文件 |
| --- | --- |
| 楼体、台阶、连廊、道路、水岸、植被 | [model/](model/README.md) 中按编号执行的 32 个 Python 模块 |
| 地图、高程、标牌、机位、建筑检索、车辆与行人 | [data/](data/) |
| 云层、路面、草坪、墙面、法线与水波 | [textures/](textures/) · [遮罩生成器](masks.py) |
| 树干、树冠、楼窗、路灯、桥栏与运动场 | [树木](web/foliage.js) · [玻璃](web/glazing.js) · [街道设施](web/streetcraft.js) · [运动场](web/grounds.js) |
| 驾驶车辆、停车、人物和店铺 | [车身](web/coachwork.js) · [停车](web/parking.js) · [非机动车](web/cycles.js) · [行人](web/pedestrians.js) · [店面](web/kiosks.js) |
| 光照、天气、材质与后处理 | [天空](web/atmosphere.js) · [表面](web/surfaces.js) · [植被和反射](web/landscape.js) · [后处理](web/film.js) |
| 网格、碰撞、相机与分辨率 | [主场景](web/viewer.js) · [空间分块](web/visibility.js) · [帧间隔](web/pacing.js) · [远景重建](web/stability.js) |
| 驾驶和交互 | [导航](web/navigation.js) · [底盘](web/chassis.js) · [手柄](web/gamepad.js) · [界面](web/interface.js) · [页面模板](web/index.template.html) |
| 重建、打包与复核 | [geometry.py](geometry.py) · [build.py](build.py) · [tools/](tools/) |
| 成品网格、元数据、地理轮廓与校准依据 | [reference/](reference/) · [逐栋表](reference/逐栋核查.csv) · [逐路表](reference/逐路核查.csv) |

调整网页、机位或贴图可运行 `python build.py --web-only`。如 `build` 中没有场景文件，该命令会从 `reference` 复制完整的一对文件。自行重建模型后，网页打包会复用 `build` 中的结果。改动岸线或树群后可运行 `python build.py --refresh-masks`，同时更新相关遮罩。更多选项见 [贡献指南](CONTRIBUTING.md)。

## 精度与授权

模型用于校园外景漫游。部分楼高、轮廓、店铺、出入口、坡度和植被依据公开图文估算，具体疑点见 [第十三版核查记录](reference/核查记录.md)。窗后空间、行人、车辆、商品和部分景观按场景需要创作。此个人项目未经学校官方测绘认证。

原创代码使用 [MIT 许可证](LICENSE)。地图、高程、材质、Three.js 及其他第三方内容的许可和署名见 [THIRD_PARTY.md](THIRD_PARTY.md)。
