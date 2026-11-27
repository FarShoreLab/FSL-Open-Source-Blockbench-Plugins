# FarShoreLab 后台渲染

当前版本：v0.1.4。适用于 Blockbench 桌面版，未设 Blockbench 最低版本号，按运行环境提供的可用 API 工作（未对所有历史版本逐一实测）。在「文件 → 插件 → 从文件加载插件」中选择 `fsl_background_render.js`，然后启动渲染。禁用或卸载插件会恢复原来的调度。

窗口可见时继续使用原生调度。窗口隐藏时，插件按约 60 Hz 补发 `requestAnimationFrame`，并接续用于分批计算的 0–1 毫秒 `setTimeout`。渲染插件若在此前缓存了原生调度或取消函数，可在加载本插件后重载。后台运行可能继续占用 CPU 和 GPU。其他定时器仍受 Electron 自身节流，渲染插件自行实现的失焦暂停仍由它控制。

## Windows 后台加速

加载插件后，在「视图 → 后台加速」中开启加速。开关状态会随 Blockbench 保存，并在下次启动时恢复。在无宿主权限提示的旧版中可直接开启使用；若弹出权限提示且希望重启后自动恢复，请对访问当前进程和启动外部程序两项都选择「始终允许此插件」。窗口隐藏时，加速会解除当前渲染进程的 Windows 节能限速，并把正常或更低的进程优先级提高到「高于正常」。回到前台、关闭开关或卸载插件时，恢复由插件施加的调整。[Windows 进程电源调度](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-setprocessinformation)

也可保存工程并退出 Blockbench，再双击 `launch_blockbench_background.cmd`。脚本使用 `--disable-renderer-backgrounding` 从启动时保持后台渲染进程的优先级。[Electron 启动参数](https://www.electronjs.org/docs/latest/api/command-line-switches/#--disable-renderer-backgrounding)

## 验证

1. 在 Blockbench 加载插件，运行同一个模型的长渲染并记录前台用时 → 验证渲染完成并生成预览。
2. 从「视图」开启「后台加速」，开始同一渲染后最小化 → 验证后台完成时间和最终预览。
3. 重启 Blockbench 后再最小化 → 验证开关仍已开启，后台加速自动生效。关闭开关后再重启 → 验证关闭状态也会保留。

## 许可证

本插件按 `GPL-3.0-or-later` 许可发布，详见 [LICENSE](LICENSE)。
