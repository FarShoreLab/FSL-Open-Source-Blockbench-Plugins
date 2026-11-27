# FarShoreLab UV 边缘防漏色

版本：v0.1.0

用于处理 Blockbench 预览中方块和网格的 UV 边缘接缝及串色问题（依赖 WebGL 2）。

## 安装

在 Blockbench 中通过「文件 → 插件 → 从文件加载插件」加载 `fsl_uv_bleed_fix.js`。

## 兼容说明

- 此前实测于 Blockbench 4.12.6，启用插件后测试模型不再出现该接缝。
- 高版本似乎已改善此问题，若原生预览显示正常则无需安装。

## 许可证

GPL-3.0-or-later，详见 [LICENSE](LICENSE)。
