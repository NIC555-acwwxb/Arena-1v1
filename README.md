# Arena 1v1 · 我的世界擂台赛

适用于 Minecraft Java 26.4 的中文数据包。玩家自愿报名，房主点名两人上场，在自己建造的擂台上使用同一套自定义装备对决。

**[下载 Arena-26.4.zip](https://github.com/NIC555-acwwxb/Arena-1v1/releases/latest/download/Arena-26.4.zip)** · [中文使用说明与装备箱布局](./使用说明.md) · [版本记录](https://github.com/NIC555-acwwxb/Arena-1v1/releases)

## 第一场比赛

1. 备份世界，把下载的 `Arena-26.4.zip` 原样放进主世界的 `datapacks` 文件夹，完整重启服务器。请使用发布页的同名附件，GitHub 自动生成的 Source code 压缩包用于开发。
2. 房主用 OP 账号执行 `/function arena:admin`。分别站在主世界的红方、蓝方和返回点记录位置与朝向，保存脚下单箱或自己身上的装备模板。
3. 玩家执行 `/trigger arena` 报名或取消。房主刷新管理菜单，选好红蓝双方后点「开始对决」。
4. 倒计时 5 秒后开战。结束时双方退队并恢复原版背包，死亡者点击重生后返场。其他报名者继续等待，观众留在原位。

房主可开启胜场榜或中止比赛。个人战绩包含胜负、胜率、当前连胜和最高连胜。

## 使用范围

适合可信朋友服。请允许 PvP，隔开观众席和比赛区域。数据包会使用独立空白维度中转物品。支持原版背包、盔甲及副手共 41 格，模组扩展槽不在保护范围内。已在 Java 26.4 内置测试服务器用模拟玩家验证，实际 Fabric 模组组合请先在备份世界试赛。

## 本地构建与测试

使用 Node.js 24、PowerShell 7 和 JDK 25。构建无需安装 npm 依赖。测试时指定本机已安装的 26.4 目录，其中需含同名 JAR 和 JSON，依赖位于游戏目录的 libraries 中。

```powershell
./pack.ps1
./test.ps1 -MC '路径/.minecraft/versions/26.4'
```

构建产物为根目录的 `Arena-26.4.zip`。测试世界保存在本地 `lab` 目录。
