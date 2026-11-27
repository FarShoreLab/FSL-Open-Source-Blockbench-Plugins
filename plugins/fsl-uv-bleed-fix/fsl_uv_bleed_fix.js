/* =========================
 * FarShoreLab Blockbench UV 边缘防漏色
 * SPDX-License-Identifier: GPL-3.0-or-later
 * ========================= */
(() => {
    const id = 'fsl_uv_bleed_fix';
    const attribute = 'fslFaceBounds';
    const varying = 'flat varying vec4 fslUvLimits;\n';
    const vertexHeader = 'attribute vec4 ' + attribute + ';\n' + varying;
    const assign = 'fslUvLimits = ' + attribute + ';';
    const sampler = /texture2D\(\s*(map|t[012])\s*,\s*vUv\s*\)/g;
    const fragmentHeader = varying + `
vec2 fslSafeUV(vec2 uv, sampler2D atlas) {
    if (fslUvLimits.z <= fslUvLimits.x || fslUvLimits.w <= fslUvLimits.y) return uv;
    vec2 size = vec2(textureSize(atlas, 0));
    vec2 first = floor(fslUvLimits.xy * size) + 0.5;
    vec2 last = ceil(fslUvLimits.zw * size) - 0.5;
    return clamp(uv * size, first, max(first, last)) / size;
}
`;
    const cleanup = new Map(), listeners = [];
    const box = new THREE.Box2(), point = new THREE.Vector2();
    const forget = event => cleanup.delete(event.target);
    const removeBounds = geometry => geometry.deleteAttribute(attribute);

    function track(resource, restore) {
        cleanup.set(resource, restore);
        resource.addEventListener('dispose', forget);
    }

    function restoreMaterial(material) {
        material.vertexShader = material.vertexShader.replace(vertexHeader, '').replace(assign, '');
        material.fragmentShader = material.fragmentShader.replace(fragmentHeader, '').replace(
            /texture2D\((map|t[012]), fslSafeUV\(vUv, \1\)\)/g, 'texture2D($1,vUv)');
        material.needsUpdate = true;
    }

    function protectMaterial(material) {
        if (!material?.isShaderMaterial || cleanup.has(material)) return;
        const main = /void\s+main\s*\([^)]*\)\s*\{/;
        if (!main.test(material.vertexShader)) return;
        const fragment = material.fragmentShader.replace(sampler, (_, name) =>
            'texture2D(' + name + ', fslSafeUV(vUv, ' + name + '))');
        if (fragment === material.fragmentShader) return;
        material.vertexShader = vertexHeader + material.vertexShader.replace(main, '$&' + assign);
        material.fragmentShader = fragmentHeader + fragment;
        material.needsUpdate = true;
        track(material, restoreMaterial);
    }

    function updateMaterials({element}) {
        const material = element.mesh?.material;
        if (Array.isArray(material)) material.forEach(protectMaterial);
        else protectMaterial(material);
    }

    function updateBounds({element}) {
        const geometry = element.mesh?.geometry;
        const uv = geometry?.attributes.uv;
        if (!uv) return;
        let bounds = geometry.getAttribute(attribute);
        if (!bounds || bounds.count !== uv.count) {
            bounds = new THREE.Float32BufferAttribute(new Float32Array(uv.count * 4), 4);
            geometry.setAttribute(attribute, bounds);
        }
        if (!cleanup.has(geometry)) track(geometry, removeBounds);
        // Use the host's final UVs, including face rotation, mirroring and animated texture frames.
        let start = 0;
        function writeFace(count) {
            const end = start + count;
            box.makeEmpty();
            for (let i = start; i < end; i++) box.expandByPoint(point.fromBufferAttribute(uv, i));
            for (let i = start; i < end; i++) bounds.setXYZW(i, box.min.x, box.min.y, box.max.x, box.max.y);
            start = end;
        }
        if (element instanceof Cube) {
            for (let i = 0; i < 6; i++) writeFace(4);
        } else {
            for (const face of Object.values(element.faces)) {
                if (face.vertices.length >= 3) writeFace(face.vertices.length);
            }
        }
        bounds.needsUpdate = true;
    }

    function refresh() {
        if (!listeners.length || !Project) return;
        for (const element of [...Cube.all, ...Mesh.all]) {
            updateBounds({element});
            updateMaterials({element});
        }
    }

    Plugin.register(id, {
        title: 'UV 边缘防漏色', author: 'FarShoreLab', icon: 'texture',
        description: '限制方块和网格面在贴图上的采样范围，修正像素贴图边缘串色。',
        version: '0.1.0', variant: 'both',
        onload() {
            if (!Preview.selected?.renderer.capabilities.isWebGL2) {
                Blockbench.showQuickMessage('UV 边缘防漏色需要 WebGL 2');
                return;
            }
            for (const controller of [Cube.preview_controller, Mesh.preview_controller]) {
                listeners.push(controller.on('update_uv', updateBounds), controller.on('update_faces', updateMaterials));
            }
            listeners.push(Blockbench.on('select_project', () => queueMicrotask(refresh)));
            refresh();
        },
        onunload() {
            listeners.splice(0).forEach(listener => listener.delete());
            for (const [resource, restore] of cleanup) {
                restore(resource);
                resource.removeEventListener('dispose', forget);
            }
            cleanup.clear();
        }
    });
})();
