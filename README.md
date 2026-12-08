# CSGO 开箱模拟

一个纯静态的 Counter-Strike 开箱模拟演示，包含梦魇武器箱、淬火爱好者、古神的低语、爱不释手套、你真牛大了、二次元赛高、大地球滑布、就差一点点 8 种玩法，并支持自定义最终奖励。

## 本地运行

页面通过 `fetch` 读取玩法 JSON，需要使用本地 HTTP 服务打开，不要直接双击 `index.html`。

Windows 用户可双击 `start-site.cmd`，然后访问 <http://localhost:4173/>。

其他系统需要安装 Python 3。在项目根目录运行：

```sh
python -m http.server 4173
```

然后在浏览器访问 <http://localhost:4173/>。退出服务时，在终端按 `Ctrl+C`。

## 玩法与操作

- 通过左上角菜单切换玩法，点击“开启”开始开箱。
- 点击“自定义”可从当前玩法中选择奖励，或上传图片并填写自定义奖励信息。自定义奖励会替换最终结果。
- 自定义大奖只保存在当前浏览器的 `localStorage` 中，不依赖后端，也不会上传到服务器。
- 梦魇武器箱、大地球滑布、就差一点点采用 CS 箱子的品质概率，同品质物品均分；其他玩法中的物品按单件等概率抽取。
- 大地球滑布的伽玛多普勒蝴蝶刀固定出现在中奖格前一格；就差一点点的蝴蝶刀固定出现在中奖格后一格。两者仅影响动画展示位置。

## 资源与数据

- 玩法与物品配置位于 `assets/crates/modes.json`；每种玩法的箱子、钥匙和物品图片位于 `assets/crates/<玩法 ID>/`。
- 物品名称、品质、磨损范围等数据参考 [ByMykel CSGO-API](https://github.com/ByMykel/CSGO-API) 的简体中文数据；项目将玩法配置和图片保存在仓库中，运行时不需要访问该 API。

## 许可与素材说明

- 本项目代码按仓库中的 [MIT License](LICENSE) 发布。
- MIT 许可仅适用于本项目代码，不代表本项目拥有或再授权 Counter-Strike/CSGO/CS2 的名称、商标、游戏内物品图片或其他 Valve 素材。
- 本项目为独立的粉丝模拟演示，与 Valve 或 Steam 无关联，也未获其认可。若要再发布或商用游戏素材，请自行确认相应权利与许可。

## 致谢

- 开箱效果参考：[CSGO 开箱演示](https://www.bilibili.com/toy/csbox/)
- 物品数据使用：[ByMykel CSGO-API](https://github.com/ByMykel/CSGO-API)
