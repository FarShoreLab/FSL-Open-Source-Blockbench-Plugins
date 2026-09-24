/* =========================
 * FarShoreLab Blockbench 原生图像调节选中块选项
 * SPDX-License-Identifier: GPL-3.0-or-later
 * ========================= */
(() => {
    const pluginId = 'fsl_native_adjustments_selected_only';
    const actionIds = [
        'adjust_brightness_contrast',
        'adjust_saturation_hue',
        'adjust_curves',
        'adjust_opacity'
    ];
    const originalClicks = new Map();
    const activeDialogs = new Set();

    function getTextures() {
        return Texture.selected
            ? Texture.all.filter(texture => texture.selected || texture.multi_selected)
            : Texture.all;
    }

    function makeMask(texture) {
        const width = texture.width;
        const height = texture.height;
        const frameHeight = texture.display_height || height;
        const frameCount = texture.frameCount || 1;
        const mask = new Uint8Array(width * height);
        const elements = [...Cube.selected, ...Mesh.selected];
        const scaleX = width / texture.getUVWidth();
        const scaleY = frameHeight / texture.getUVHeight();
        let found = false;

        function mark(x, y) {
            if (x < 0 || x >= width || y < 0 || y >= frameHeight) return;
            for (let frame = 0; frame < frameCount; frame++) {
                const index = (y + frame * frameHeight) * width + x;
                if (index < mask.length) mask[index] = 1;
            }
            found = true;
        }

        elements.forEach(element => {
            Object.values(element.faces || {}).forEach(face => {
                if (face.getTexture() !== texture) return;
                if (element instanceof Mesh) {
                    if (face.vertices.length <= 2) return;
                    const occupation = face.getOccupationMatrix(true, [0, 0]);
                    for (const x in occupation) {
                        for (const y in occupation[x]) {
                            if (occupation[x][y]) mark(Number(x), Number(y));
                        }
                    }
                } else if (element.getTypeBehavior('cube_faces')) {
                    const rect = face.getBoundingRect();
                    for (let x = Math.floor(rect.ax * scaleX); x < Math.ceil(rect.bx * scaleX); x++) {
                        for (let y = Math.floor(rect.ay * scaleY); y < Math.ceil(rect.by * scaleY); y++) {
                            mark(x, y);
                        }
                    }
                }
            });
        });
        return found ? mask : null;
    }

    function attach(dialog, textures) {
        const vue = dialog.content_vue;
        const content = dialog.object?.querySelector('.dialog_content');
        if (!vue || !content || typeof vue.change !== 'function') return;

        const masks = new Map(textures.map(texture => [texture, makeMask(texture)]));
        const snapshots = new Map(textures.map(texture => {
            const {canvas, ctx, offset} = texture.getActiveCanvas();
            return [texture, {image: ctx.getImageData(0, 0, canvas.width, canvas.height), offset}];
        }));
        const row = document.createElement('div');
        row.className = 'bar flex';
        row.style.alignItems = 'center';
        row.style.margin = '8px 0 4px';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = `${pluginId}_${dialog.id}`;
        const label = document.createElement('label');
        label.htmlFor = checkbox.id;
        label.textContent = '仅作用于选中块';
        row.append(checkbox, label);
        content.append(row);

        const originalChange = vue.change;
        const originalHide = dialog.hide;
        let enabled = false;
        function changeWithMask(...args) {
            const edits = [];
            if (enabled) {
                textures.forEach(texture => {
                    const originalEdit = texture.edit;
                    const snapshot = snapshots.get(texture);
                    const mask = masks.get(texture);
                    texture.edit = function(callback, options) {
                        return originalEdit.call(this, (canvas, env) => {
                            const result = callback(canvas, env);
                            const ctx = canvas.getContext('2d', {willReadFrequently: true});
                            const current = ctx.getImageData(0, 0, canvas.width, canvas.height);
                            const offset = env?.offset || snapshot.offset || [0, 0];
                            for (let y = 0; y < canvas.height; y++) {
                                for (let x = 0; x < canvas.width; x++) {
                                    if (mask?.[(y + offset[1]) * texture.width + x + offset[0]]) continue;
                                    const index = (y * canvas.width + x) * 4;
                                    current.data.set(snapshot.image.data.subarray(index, index + 4), index);
                                }
                            }
                            ctx.putImageData(current, 0, 0);
                            return result;
                        }, options);
                    };
                    edits.push([texture, originalEdit]);
                });
            }
            try {
                return originalChange.apply(this, args);
            } finally {
                edits.forEach(([texture, edit]) => { texture.edit = edit; });
            }
        }
        vue.change = changeWithMask;
        checkbox.addEventListener('change', () => {
            enabled = checkbox.checked;
            if (enabled) textures.forEach(texture => masks.set(texture, makeMask(texture)));
            vue.change();
        });

        function cleanup() {
            vue.change = originalChange;
            dialog.hide = originalHide;
            row.remove();
            activeDialogs.delete(cleanup);
        }
        dialog.hide = function(...args) {
            cleanup();
            return originalHide.apply(this, args);
        };
        activeDialogs.add(cleanup);
    }

    Plugin.register(pluginId, {
        title: 'FarShoreLab 原版图像调节：仅作用于选中块',
        author: 'FarShoreLab',
        version: '0.1.0',
        description: '为原版四个图像调节对话框添加仅作用于选中块选项。',
        onload() {
            actionIds.forEach(id => {
                const action = BarItems[id];
                if (!action || typeof action.click !== 'function') return;
                const originalClick = action.click;
                originalClicks.set(id, originalClick);
                action.click = function(...args) {
                    const textures = getTextures();
                    const result = originalClick.apply(this, args);
                    if (Dialog.open?.id === id) attach(Dialog.open, textures);
                    return result;
                };
            });
        },
        onunload() {
            originalClicks.forEach((click, id) => { BarItems[id].click = click; });
            originalClicks.clear();
            [...activeDialogs].forEach(cleanup => cleanup());
        }
    });
})();
