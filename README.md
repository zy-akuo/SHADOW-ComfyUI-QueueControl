# SHADOW-ComfyUI-QueueControl

SHADOW-ComfyUI-QueueControl 是一款 ComfyUI 左侧菜单栏插件，用于快速**管理任务队列**与**释放系统内存 / 显卡显存**。无需修改 ComfyUI 核心代码，安装后即可在侧栏一键中断任务、强制终止队列或清理 VRAM。

![任务与内存控制面板](docs/images/sidebar-panel.png)

## 功能介绍

| 功能 | 说明 |
| :---- | :---- |
| 中断当前任务 | 优雅中断正在执行的 workflow，保留队列中等待的任务 |
| 强制终止 | 中断运行中任务、清空待执行队列，并立即释放内存与显存 |
| 释放内存 / 显存 | 卸载已加载模型，清理 RAM 与 VRAM |
| 队列状态 | 实时显示「运行中 / 等待中」任务数量，支持手动刷新 |

## 安装方法

将插件放入 ComfyUI 的 `custom_nodes` 目录，重启 ComfyUI 即可。

```sh
cd ComfyUI/custom_nodes
git clone https://github.com/zy-akuo/SHADOW-ComfyUI-QueueControl.git
```

或手动下载本仓库，解压为 `custom_nodes/SHADOW-ComfyUI-QueueControl`。

**依赖**：无额外 Python 包，仅依赖 ComfyUI 自带环境。

## 使用方法

1. 重启 ComfyUI 后，在**左侧菜单栏**找到 **闪电图标**（tooltip：**SHADOW 任务与内存控制**）。
2. 点击图标，在侧边面板中查看当前队列状态。
3. 根据需要点击对应按钮：
   - **中断当前任务** — 仅停止正在执行的任务；
   - **强制终止** — 会弹出确认框，确认后将清空全部等待队列并释放资源；
   - **释放内存 / 显存** — 卸载模型并清理内存（若仍有任务运行会先发送中断信号）。

## 界面说明

| 区域 | 说明 |
|------|------|
| SHADOW 标识 | 面板顶部品牌标签 |
| 运行中 / 等待中 | 当前队列任务数量，每 3 秒自动刷新 |
| 刷新状态 | 手动立即更新队列计数 |
| 操作按钮 | 三项核心功能，带图标与简要说明 |
| 底部状态栏 | 显示最近一次操作结果与时间 |

## 插件 API（内部）

自定义节点路由注册在根路径（非 `/api` 前缀）：

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/queue_control/status` | 获取运行中 / 等待中任务数 |
| POST | `/queue_control/force_stop` | 强制终止并立即释放资源 |
| POST | `/queue_control/free_now` | 立即卸载模型并清理内存 |

ComfyUI 内置接口（通过官方 API）：

- `POST /interrupt` — 中断当前执行任务
- `POST /free` — 请求卸载模型并释放内存（执行循环内生效）

## 注意事项

- **中断为协作式停止**：需当前节点执行到检查点才会终止，无法像进程 kill 一样瞬间结束。
- **强制终止会清空等待队列**：请谨慎使用，操作前会弹出确认对话框。
- 若侧栏未出现图标，请硬刷新浏览器（`Ctrl+F5`）或重启 ComfyUI。

## 项目结构

```
SHADOW-ComfyUI-QueueControl/
├── __init__.py          # 插件入口，注册路由与前端目录
├── server.py            # 后端 API
├── pyproject.toml       # Comfy Registry 元数据
├── js/
│   ├── index.js         # 侧边栏扩展入口
│   ├── modules/actions.js
│   └── styles/queue-control.css
└── docs/images/         # 文档截图
```

## 相关项目

- [SHADOW-ComfyUI-Studio](https://github.com/zy-akuo/SHADOW-ComfyUI-Studio) — 模型管理器
- [ComfyUI-TrainingDataEditor](https://github.com/zy-akuo/ComfyUI-TrainingDataEditor) — 训练素材编辑器

## License

MIT — 详见 [LICENSE](LICENSE)
