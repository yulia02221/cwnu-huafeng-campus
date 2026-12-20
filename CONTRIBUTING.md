# 如何改模型和提交 PR

先在 GitHub 上 Fork 本仓库，克隆自己的 Fork，在独立分支上改动。使用 [README](README.md) 的环境安装步骤，下文的 `python` 指安装过依赖的虚拟环境解释器。所有命令从项目根目录执行。

## 第一次改动可以试钟鼓楼

1. 打开 [钟鼓楼模块](model/18_tower.py)。函数 `_huafeng_tower` 中的 `base("stone", 0, 0, -0.12, 13.56, 13.56, 0.13)` 定义台基面层。
2. 在测试分支把两处 13.56 改为 13.96，运行 `python build.py`。打开 `build/index.html#view-7`，与根目录的 `index.html#view-7` 比较。相同中心位置下，四条边各向外移动 20 厘米。这只是验证编辑流程的例子。
3. 运行 `python tools/check.py` 检查元数据、网格格式、桥下车道、地下通道入口、围栏净距和水岸统计。程序通过只说明所测项目符合断言，仍需检查相邻建筑、铺装和行走路径。
4. 提交实际修订时请注明观察依据和估算项。请勿把练习改动当作实测尺寸。

## 构建与复核

| 命令 | 作用 |
| --- | --- |
| `python build.py` | 生成几何、元数据、网页资源和可离线使用的单文件漫游 |
| `python build.py --web-only` | 复用 build/scene.json 和 build/scene.gz，只更新网页、贴图及交互数据。首次打包可从 reference/ 自动复制原始场景 |
| `python build.py --refresh-masks` | 重算湖岸和树冠遮罩，检查 textures/bank.png 和 textures/crown.png 的变化 |
| `python tools/roads.py` | 检查中心线、路宽、坡度与碰撞区关系，输出 build/build-width.csv |
| `python tools/layout.py` | 依据道路和碰撞区生成新的车辆、自行车和行人布局候选，输出 build/layout.json。确认满意后再替换 data/layout.json 并重新打包 |
| `python tools/check.py --release` | 仅用于未修改的第十三版，逐字节验证重建结果。主动修改几何后应使用不带 --release 的检查 |

现有铭牌几何放在 `data/signs.json`。如要增加新字样，设置环境变量 `CWNU_FONT` 指向可用的中文字体文件，运行 `python build.py --export-signs` 并检查新标牌。不要提交字体文件。更改 OSM 轮廓或楼号后，同时核对建模分派、建筑索引、机位、碰撞区及相应数据表。

## 高清实体与贴图

只改浏览器中的外观时，用 `python -X utf8 build.py --web-only` 更新 `build/index.html`。网页内嵌全部资源，换图后需要重新打包并刷新浏览器。若更改建筑或道路本身，再按上面的步骤完整重建。

- **贴图**　七套近景表面使用 2048 × 2048 的颜色图和数据图。数据图的 R、G 为 OpenGL 切线空间法线的 X、Y，B 为粗糙度。换图时保持两张图的取景、朝向和重复周期一致，数据图用 4∶4∶4 采样以免损失通道细节。路面、树皮、岸石、混凝土和砖地采用同名的 `N` 后缀。草地和墙面分别使用 `lawnDetail.jpg` 配 `lawnN.jpg`、`wall.jpg` 配 `plasterN.jpg`。
- **树木和楼窗**　`textures/sprigs.webp` 包含四个带透明通道的叶簇，布局由 `web/foliage.js` 的 `sprigUV` 读取。改动后要同时查看叶片和投影。窗格的局部坐标由 `web/glazing.js` 生成，在 `web/visibility.js` 里切分网格时保留。
- **街边近景**　`web/parking.js` 和 `web/cycles.js` 使用 `data/layout.json` 中的停车点。调整车辆位置或排列后，在 `web/interface.js` 复核精选机位的车辆下标。晴天查看 `#scene-9` 和 `#scene-10` 的轮胎、路缘和支架，雨后查看 `#scene-0` 的车漆、玻璃和路面倒影。
- **精选预览**　`textures/shot0.jpg` 至 `textures/shot12.jpg` 均为 576 × 324。用对应的 `#scene-0` 至 `#scene-12` 机位拍摄，保留相同画幅。新增素材需记录来源及许可，见 [THIRD_PARTY.md](THIRD_PARTY.md)。

## 浏览器检查和对照图

安装桌面 Chrome 后，可以运行以下命令。使用 Edge 时可运行 `python tools/smoke.py build/index.html msedge`，渲染命令可加 `--channel msedge`。

```shell
python -m pip install -r requirements-test.txt
python tools/smoke.py
python tools/render.py 7 106 --model index.html --out build/before
python tools/render.py 7 106 --out build/after
```

浏览器检查会验证道路定位、统计机位与阻挡状态、捕获页面错误，并保存六个机位的截图。静帧工具按固定时刻输出 16∶9 图片，支持 `--width 3840`。可使用 `--light 0`、`--light 1`、`--light 2` 分别选择夕照、晴昼和蓝调，或用 `--gallery` 渲染第十三版的 112 组机位与光照组合。

新版还支持 `--light 3` 微雨和 `--light 4` 雨后。手柄、摄影、导航、相机连续性和帧间隔的复测方法见[渲染与测试说明](docs/漫游性能.md)。本分支完整验证请运行 `python tools/check.py`。根目录的网页仍保留第十三版，因此 `--release` 不适用于改版后的网页。

## 提交修改

- 将改动集中在相关源文件、输入数据和必要测试。默认构建只写入已忽略的 `build/`，根目录网页和 `reference/` 留作第十三版基准，避免 PR 混入大型二进制差异。
- 把分支推送至自己的 Fork，向 `yulia02221/cwnu-huafeng-campus` 的 `main` 分支发起 Pull Request。
- 写明建筑名称、OSM ID、道路编号或相机编号。建议附相同镜位和光照的对照截图、公开依据、验证结果和仍需核实的部分。
- 请尊重第三方授权和隐私。不要提交视频、私人照片、登录凭据、含会话参数的链接或本机环境目录。
