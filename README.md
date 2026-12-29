# FSL Open Source Blockbench Plugins

FSL 的 Blockbench 开源插件合集。点击插件名称查看使用说明，下载对应的 `.js` 文件后，在 Blockbench 中选择「文件 → 插件 → 从文件加载插件」。

## 插件

| 插件 | 安装文件 |
| --- | --- |
| [原版图像调节：仅作用于选中块](plugins/fsl-native-adjustments-selected-only/) | [fsl_native_adjustments_selected_only.js](plugins/fsl-native-adjustments-selected-only/fsl_native_adjustments_selected_only.js) |
| [后台渲染](plugins/fsl-background-render/) | [fsl_background_render.js](plugins/fsl-background-render/fsl_background_render.js) |
| [UV 边缘防漏色](plugins/fsl-uv-bleed-fix/) | [fsl_uv_bleed_fix.js](plugins/fsl-uv-bleed-fix/fsl_uv_bleed_fix.js) |
| [大纲仅看组](plugins/farshorelab-outliner-groups-only/) | [farshorelab_outliner_groups_only.js](plugins/farshorelab-outliner-groups-only/farshorelab_outliner_groups_only.js) |

## 目录约定

每个插件在 `plugins/` 下独占一个目录。目录名将插件 ID 中的下划线换成连字符，目录内只放三个文件。

- `<插件 ID>.js` 是可直接加载的插件。
- `README.md` 依次列出版本、简介、安装、使用、兼容说明、许可证和更新记录。版本行使用 `版本：vX.Y.Z`，更新记录按新到旧排列，首条标题使用 `### vX.Y.Z · YYYY-MM-DD`，版本号与 JS 注册信息一致。
- `LICENSE` 保存完整许可文本，许可声明与 JS 文件头及 README 一致。

仓库仅收录明确准备开源的插件构建文件和说明，不包含其他库的私人资产或 Git 历史。
更新日期：2026-12-29
