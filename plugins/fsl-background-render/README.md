# FarShoreLab 后台渲染

版本：v0.1.4

在 Blockbench 窗口隐藏或最小化时，继续调度渲染帧和短延时任务。

## 安装

在 Blockbench 中通过「文件 → 插件 → 从文件加载插件」加载 [fsl_background_render.js](fsl_background_render.js)。

## 使用

- 加载插件后启动渲染。窗口可见时使用原生调度，隐藏时插件按约 60 Hz 补发 `requestAnimationFrame`，并接续用于分批计算的 0–1 毫秒 `setTimeout`。禁用或卸载插件会恢复原来的调度。
- Windows 用户可在「视图 → 后台加速」中开启加速。窗口隐藏时，插件解除当前渲染进程的 Windows 节能限速，并把正常或更低的进程优先级提高到「高于正常」。回到前台、关闭开关或卸载插件时，恢复由插件施加的调整。[Windows 进程电源调度](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-setprocessinformation)
- 开关状态会随 Blockbench 保存。旧版若无权限提示，可直接开启。若弹出权限提示且希望重启后自动恢复，请对访问当前进程和启动外部程序两项都选择「始终允许此插件」。

**验证后台加速**

1. 在 Blockbench 加载插件，运行同一个模型的长渲染并记录前台用时 → 验证渲染完成并生成预览。
2. 从「视图」开启「后台加速」，开始同一渲染后最小化 → 验证后台完成时间和最终预览。
3. 重启 Blockbench 后再最小化 → 验证开关仍已开启，后台加速自动生效。关闭开关后再重启 → 验证关闭状态也会保留。

## 兼容说明

- 适用于 Blockbench 桌面版。未设最低版本，按运行环境提供的 API 工作，未逐一实测所有历史版本。
- 若渲染插件已缓存原生调度或取消函数，可在加载本插件后重载渲染插件。其他定时器仍受 Electron 节流，渲染插件自行实现的失焦暂停仍由它控制。
- 后台运行可能继续占用 CPU 和 GPU。

## 许可证

GPL-3.0-or-later，详见 [LICENSE](LICENSE)。

## 更新记录

### v0.1.4 · 2026-11-27

- 支持在窗口隐藏时继续调度渲染任务，并记住 Windows 后台加速开关的状态。
