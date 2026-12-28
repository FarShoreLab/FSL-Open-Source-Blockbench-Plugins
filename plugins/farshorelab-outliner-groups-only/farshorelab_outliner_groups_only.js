/* =========================
 * FarShoreLab Blockbench 大纲仅看组
 * SPDX-License-Identifier: GPL-3.0-or-later
 * ========================= */
(function () {
    const zh = Language.code.startsWith('zh');
    const name = zh ? '仅看组' : 'Groups Only';
    const title = zh ? 'FarShoreLab 大纲仅看组' : 'FarShoreLab Outliner Groups Only';
    const description = zh
        ? '只显示大纲中的组，再点恢复。视口不变，右侧计数仍统计全部元素。'
        : 'Show only groups in the Outliner. Click again to restore all rows. The viewport and element count stay unchanged.';
    const PLUGIN_ID = 'farshorelab_outliner_groups_only';
    const PLUGIN_VERSION = '1.0.0';
    let toggle, filter, authorAction;

    // FSL author module for the open-source collection.
    const tr = (cn, en) => zh ? cn : en;
    const ABOUT_DIALOG_ID = PLUGIN_ID + '_author_dialog';
    let authorStyle;

    function ensureStyles() {
        if (authorStyle) return;
        authorStyle = Blockbench.addCSS(`
            .fsl-ogo-author { width:100%; min-width:0; color:var(--color-text); }
            .fsl-ogo-author .fsl-ogo-author-link { display:inline-flex; align-items:center; min-width:0; height:auto; min-height:20px; padding:0; border:0; box-shadow:none; background:transparent; color:var(--color-accent); font:inherit; line-height:inherit; vertical-align:baseline; cursor:pointer; white-space:nowrap; }
            .fsl-ogo-author .fsl-ogo-author-link:is(:hover,:focus-visible) { text-decoration:underline; text-underline-offset:3px; }
            .fsl-ogo-author .fsl-ogo-author-link:disabled { cursor:wait; }
            .fsl-ogo-author-info { padding-top:12px; margin-bottom:15px; text-align:center; color:var(--color-subtle_text); font-size:11px; line-height:18px; }
            .fsl-ogo-author-info h3 { margin:0 0 8px; font-size:17px; color:var(--color-text); }
            .fsl-ogo-author-version { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; margin:4px 0; color:var(--color-text); font-size:12px; line-height:20px; }
            .fsl-ogo-author-version .fsl-ogo-author-link::before { content:""; height:11px; margin:0 7px; border-left:1px solid var(--color-subtle_text); opacity:.55; }
            .fsl-ogo-author-date { color:var(--color-subtle_text); font-size:11px; margin:3px 0; }
            .fsl-ogo-author [data-result].failed { color:var(--color-error); }
            .fsl-ogo-author-links { display:grid; gap:8px; padding-bottom:2px; }
            .fsl-ogo-author-links .btn { width:100%; display:flex; align-items:center; justify-content:center; gap:8px; color:white; border:none; }
            .fsl-ogo-releases { display:flex; flex-direction:column; min-height:0; max-height:min(435px, 100vh - 170px); font-size:13px; }
            .fsl-ogo-release-row { display:flex; align-items:center; justify-content:space-between; gap:8px; flex:none; padding:6px 0; }
            .fsl-ogo-release-row select { min-width:0; max-width:55%; font:inherit; }
            .fsl-ogo-release-row [hidden] { display:none; }
            .fsl-ogo-release-body { overflow:auto; overflow-wrap:anywhere; overscroll-behavior:contain; line-height:1.7; user-select:text; padding:6px 5px 6px 0; }
            .fsl-ogo-release-body ul { margin:0; padding-left:20px; list-style:disc; }
            .fsl-ogo-release-body li + li { margin-top:8px; }
            .fsl-ogo-release-body li::marker { color:var(--color-accent); }
            .fsl-ogo-releases .fsl-ogo-release-row:last-child { border-top:1px solid var(--color-border); font-size:12px; color:var(--color-subtle_text); }
        `);
    }

    // Bind the content directly. Older Dialog versions lack onBuild, onOpen and onClose.
    class AuthorDialog extends Dialog {
        constructor({html, onBuild, ...options}) {
            const template = document.createElement('template');
            template.innerHTML = html;
            const root = template.content.firstElementChild;
            super({...options, lines: [root], buttons: []});
            onBuild.call(this, root);
        }
        hide() {
            cancelAuthorRequest(this);
            this.resetCheck?.();
            return super.hide();
        }
    }

    const LOCAL_AUTHOR_LINKS = {
        "updateDate": "2026-05-16",
        "locales": {
            "zh": {
                "title": "关于作者",
                "message": "实验是一种生活方式",
                "license": "开源许可 GPL-3.0-or-later · LICENSE 相关条款",
                "links": [
                    { "type": "url", "title": "Bilibili哔哩哔哩 (主推)", "url": "https://space.bilibili.com/3494365045459688", "color": "#FF6699", "icon": "subscriptions" },
                    { "type": "url", "title": "小红书", "url": "https://www.xiaohongshu.com/user/profile/64e75d2b000000000200f7f9", "color": "#FF2442", "icon": "bookmark" },
                    { "type": "copy", "title": "FSL 插件频道 (点击复制 ID)", "text": "pd31262197", "color": "#0099FF", "icon": "hub", "copyType": "腾讯频道" },
                    { "type": "url", "title": "Twitter (𝕏)", "url": "https://x.com/FarShoreLab", "color": "#000000", "icon": "𝕏" },
                    { "type": "url", "title": "Discord (Under Construction)", "url": "https://discord.gg/H3fhBAZVtQ", "color": "#5865F2", "icon": "forum" },
                    { "type": "url", "title": "GitHub", "url": "https://github.com/FarShoreLab", "color": "#6e5494", "icon": "code" },
                    { "type": "copy", "title": "QQ 闲聊群 1013352982 (点击复制)", "text": "1013352982", "color": "#12B7F5", "icon": "people", "copyType": "QQ 交流群" }
                ]
            },
            "en": {
                "title": "About Author",
                "message": "Experimentation is a lifestyle",
                "license": "Open source under GPL-3.0-or-later · LICENSE",
                "links": [
                    { "type": "none", "title": "Patreon (Coming soon)", "color": "#FF424D", "icon": "favorite" },
                    { "type": "url", "title": "Twitter (𝕏)", "url": "https://x.com/FarShoreLab", "color": "#000000", "icon": "𝕏" },
                    { "type": "url", "title": "Discord", "url": "https://discord.gg/H3fhBAZVtQ", "color": "#5865F2", "icon": "forum" },
                    { "type": "url", "title": "GitHub", "url": "https://github.com/FarShoreLab", "color": "#6e5494", "icon": "code" },
                    { "type": "copy", "title": "farshorelab@gmail.com", "text": "farshorelab@gmail.com", "color": "#4285F4", "icon": "email", "copyType": "Email" },
                    { "type": "url", "title": "Bilibili", "url": "https://space.bilibili.com/3494365045459688", "color": "#FF6699", "icon": "subscriptions" },
                    { "type": "url", "title": "Rednote", "url": "https://www.xiaohongshu.com/user/profile/64e75d2b000000000200f7f9", "color": "#FF2442", "icon": "bookmark" },
                    { "type": "copy", "title": "Tencent Channel (Click to copy ID)", "text": "pd31262197", "color": "#0099FF", "icon": "hub", "copyType": "Tencent Channel" }
                ]
            }
        }
    };

    function escapeHTML(str) {
        if (typeof str !== 'string') return '';
        return str.replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    const REPO = 'FarShoreLab/FSL-Open-Source-Blockbench-Plugins';
    const DIRECTORY = 'plugins/farshorelab-outliner-groups-only/';
    const README = DIRECTORY + 'README.md';
    const PUBLIC_URL = 'https://github.com/' + REPO + '/blob/main/' + DIRECTORY;
    const LICENSE_URL = PUBLIC_URL + 'LICENSE';
    let authorDialog, instructionsDialog, releaseDialog;

    function cancelAuthorRequest(dialog) {
        dialog.request?.abort();
        dialog.request = null;
    }

    // Only static, public release metadata is read. No installation identifiers are sent.
    async function readAuthorDocument(dialog, path, render, fail) {
        cancelAuthorRequest(dialog);
        const request = dialog.request = new AbortController();
        const timer = setTimeout(() => request.abort(), 5000);
        try {
            const options = { signal: request.signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' };
            let response;
            try {
                response = await fetch('https://raw.githubusercontent.com/' + REPO + '/main/' + path, options);
            } catch (error) {
                if (request.signal.aborted) throw error;
                response = await fetch('https://api.github.com/repos/' + REPO + '/contents/' + path + '?ref=main', {
                    ...options, headers: { Accept: 'application/vnd.github.raw+json' }
                });
            }
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const reader = response.body.getReader(), decoder = new TextDecoder();
            let total = 0, text = '';
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                total += value.byteLength;
                if (total > 256 * 1024) {
                    reader.cancel();
                    throw new Error('Release document too large');
                }
                text += decoder.decode(value, { stream: true });
            }
            if (dialog.request === request) render(text + decoder.decode());
        } catch {
            if (dialog.request === request) fail(request.signal.aborted);
        } finally {
            clearTimeout(timer);
            if (dialog.request === request) dialog.request = null;
        }
    }

    // The collection uses one version line and newest-first release headings in each README.
    function pluginReleases(markdown) {
        const text = markdown.replace(/\r/g, '');
        const latest = text.match(/^版本：v(\d+\.\d+\.\d+)\s*$/m)?.[1];
        const history = text.split(/^## 更新记录[ \t]*$/m)[1] || '';
        const releases = Array.from(history.matchAll(/^### v(\d+\.\d+\.\d+) · (\d{4}-\d{2}-\d{2})[ \t]*$/gm),
            ([, version, published]) => ({ version, published }));
        if (!latest || releases[0]?.version !== latest) throw new Error('Invalid release version');
        return releases;
    }

    function releaseSummary(markdown, version) {
        const section = markdown.replace(/\r/g, '').split(/^### v/m)
            .find(block => block.startsWith(version + ' · '));
        const items = section?.split(/^## /m, 1)[0].match(/^- .+/gm);
        if (!items?.length) throw new Error('Missing update summary');
        return items.map(item => item.slice(2).replace(/\*\*/g, ''));
    }

    function showAuthorSteps() {
        if (!instructionsDialog) {
            instructionsDialog = new AuthorDialog({
                id: ABOUT_DIALOG_ID + '_steps', title: tr('获取更新步骤', 'Update instructions'),
                width: 340,
                html: `<div class="fsl-ogo-author" style="padding:10px; font-size:13px; line-height:1.8">
                    <p>1. ${tr('打开 GitHub 上的插件文件，点击下载原始文件。', 'Open the plugin on GitHub and download the raw file.')}</p>
                    <button type="button" class="fsl-ogo-author-link" data-source>${PLUGIN_ID}.js</button>
                    <p>2. ${tr('用新文件替换原来的 JS，在插件管理器中重载。', 'Replace the local JS file and reload the plugin in the plugin manager.')}</p>
                    <p>3. ${tr('按 F 搜索「作者链接」，核对正式版号。', 'Press F, search for Author Links and verify the installed version.')}</p>
                    <div class="fsl-ogo-author-date">${tr('流程最后同步', 'Steps last synced')}　2026-12-28</div>
                    <div>${tr('使用交流 · 腾讯频道', 'Support · Tencent Channel')}
                        <button type="button" class="fsl-ogo-author-link" data-channel>pd31262197</button>
                    </div>
                </div>`,
                onBuild(root) {
                    root.querySelector('[data-source]').addEventListener('click', () => Blockbench.openLink(PUBLIC_URL + PLUGIN_ID + '.js'));
                    root.querySelector('[data-channel]').addEventListener('click', () =>
                        copyFslText('pd31262197', tr('腾讯频道 ID', 'Tencent Channel ID')));
                }
            });
        }
        instructionsDialog.show();
    }

    async function copyFslText(text, type) {
        try {
            if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
            else await Clipbench.setText(text);
            Blockbench.showQuickMessage(tr(`✅ ${type} 已复制到剪贴板: ${text}`, `✅ ${type} copied to clipboard: ${text}`), 3000);
        } catch {
            Blockbench.showQuickMessage(tr(`❌ 复制失败，请手动复制: ${text}`, `❌ Failed to copy, please copy manually: ${text}`), 3000);
        }
    }

    function showReleaseNotes(releases) {
        if (!releaseDialog) {
            releaseDialog = new AuthorDialog({
                id: ABOUT_DIALOG_ID + '_notes', title: tr('更新记录', 'Release notes'), width: 360,
                html: `<div class="fsl-ogo-author fsl-ogo-releases">
                    <div class="fsl-ogo-release-row"><strong>${tr('大纲仅看组', 'Outliner Groups Only')}</strong>
                        <span data-version></span><select aria-label="${tr('查看其他版本', 'Select version')}"></select></div>
                    <div class="fsl-ogo-release-body" aria-live="polite"></div>
                    <div class="fsl-ogo-release-row"><span data-count></span>
                        <button type="button" class="fsl-ogo-author-link" data-steps>${tr('更新步骤', 'Update steps')}</button></div>
                </div>`,
                onBuild(root) {
                    const picker = root.querySelector('select'), body = root.querySelector('.fsl-ogo-release-body');
                    const count = root.querySelector('[data-count]');
                    const load = () => {
                        const row = this.releases[picker.selectedIndex];
                        count.textContent = row.published || '';
                        body.textContent = tr('正在读取更新记录…', 'Loading release notes…');
                        body.scrollTop = 0;
                        readAuthorDocument(this, README, text => {
                            const items = releaseSummary(text, row.version);
                            const list = document.createElement('ul');
                            for (const text of items) {
                                const li = document.createElement('li');
                                const parts = text.match(/^([^：]{1,24}：)\s*(.*)$/);
                                if (parts) {
                                    const label = document.createElement('strong');
                                    label.textContent = parts[1];
                                    li.append(label, parts[2]);
                                } else li.textContent = text;
                                list.append(li);
                            }
                            body.replaceChildren(list);
                            body.scrollTop = 0;
                            count.textContent = [row.published, tr(`共 ${items.length} 项`, `${items.length} items`)].filter(Boolean).join('　');
                        }, timeout => {
                            body.textContent = timeout ? tr('更新记录读取超时。', 'Request timed out. ') : tr('更新记录暂时无法加载。', 'Release notes unavailable. ');
                            const retry = document.createElement('button');
                            retry.className = 'fsl-ogo-author-link';
                            retry.textContent = tr('重新加载', 'Retry');
                            retry.addEventListener('click', load);
                            body.append(retry);
                        });
                    };
                    picker.addEventListener('change', load);
                    root.querySelector('[data-steps]').addEventListener('click', showAuthorSteps);
                    this.showLatest = () => {
                        const label = root.querySelector('[data-version]');
                        label.textContent = this.releases[0].version;
                        label.hidden = this.releases.length > 1;
                        picker.hidden = !label.hidden;
                        picker.replaceChildren(...this.releases.map((r,i) => new Option(r.version + (i ? '' : tr('（最新）', ' (latest)')), r.version)));
                        picker.selectedIndex = 0;
                        load();
                    };
                }
            });
        }
        releaseDialog.releases = releases;
        releaseDialog.showLatest();
        releaseDialog.show();
    }

    function showAboutDialog() {
        ensureStyles();
        if (authorDialog) return authorDialog.show();
        const t = LOCAL_AUTHOR_LINKS.locales[tr('zh', 'en')];
        const links = t.links;
        const buttons = links.map((link, i) => {
            // Older bundled Material Icons do not include the channel glyph.
            const icon = link.icon === 'hub' && Blockbench.isOlderThan('4.10.0') ? 'content_copy' : link.icon;
            return `<button type="button" class="btn" data-author-link="${i}" style="background:${link.color}" ${link.type === 'none' ? 'disabled' : ''}>
                ${icon === '𝕏' ? '𝕏' : `<i class="material-icons" aria-hidden="true">${icon}</i>`} ${escapeHTML(link.title)}
            </button>`;
        }).join('');
        const license = t.license.replace(tr('LICENSE 相关条款', 'LICENSE'),
            '<button type="button" class="fsl-ogo-author-link" data-license>$&</button>');
        const checkLabel = tr('检测正式版', 'Check stable release');
        authorDialog = new AuthorDialog({
            id: ABOUT_DIALOG_ID, title: t.title, width: tr(320, 380),
            html: `<div class="fsl-ogo-author">
                <div class="fsl-ogo-author-info">
                    <h3>FarShoreLab</h3>
                    <div>${escapeHTML(t.message)}</div>
                    <div class="fsl-ogo-author-version">
                        <span>${tr('正式版', 'Release')} ${PLUGIN_VERSION}</span>
                        <button type="button" class="fsl-ogo-author-link" data-check>${checkLabel}</button>
                        <button type="button" class="fsl-ogo-author-link" data-steps>${tr('更新步骤', 'Update steps')}</button>
                    </div>
                    <div data-result role="status" hidden></div>
                    <div class="fsl-ogo-author-date">${tr('作者链接最后更新', 'Author links last updated')}　${LOCAL_AUTHOR_LINKS.updateDate}</div>
                    <div>${license}</div>
                </div>
                <div class="fsl-ogo-author-links">${buttons}</div>
            </div>`,
            onBuild(root) {
                const check = root.querySelector('[data-check]'), result = root.querySelector('[data-result]');
                const finish = (label, message, error = false) => {
                    check.disabled = false;
                    check.textContent = label;
                    result.hidden = !message;
                    result.classList.toggle('failed', error);
                    result.textContent = message;
                };
                this.resetCheck = () => {
                    this.releases = null;
                    finish(checkLabel, '');
                };
                check.addEventListener('click', () => {
                    if (this.releases) return showReleaseNotes(this.releases);
                    const failed = timeout => finish(tr('重新检测', 'Retry'), timeout
                        ? tr('连接超时，暂时无法判断。', 'Connection timed out.')
                        : tr('无法获取版本信息，请重试。', 'Could not check releases. Please try again.'), true);
                    check.disabled = true;
                    check.textContent = tr('正在检测', 'Checking…');
                    result.hidden = true;
                    readAuthorDocument(this, README, text => {
                        this.releases = pluginReleases(text);
                        const version = this.releases[0].version;
                        finish(tr('查看记录', 'View notes'), tr(`最新正式版 ${version}`, `Latest stable release ${version}`));
                    }, failed);
                });
                root.querySelector('[data-license]').addEventListener('click', () => Blockbench.openLink(LICENSE_URL));
                root.querySelector('[data-steps]').addEventListener('click', showAuthorSteps);
                root.querySelectorAll('[data-author-link]').forEach((button, i) => {
                    const link = links[i];
                    if (link.type === 'url') button.addEventListener('click', () => Blockbench.openLink(link.url));
                    if (link.type === 'copy') button.addEventListener('click', () => copyFslText(link.text, link.copyType));
                });
            }
        });
        authorDialog.show();
    }

    function closeAuthorDialogs() {
        for (const dialog of [instructionsDialog, releaseDialog, authorDialog]) {
            if (!dialog) continue;
            if (dialog.object?.isConnected) dialog.hide();
            else cancelAuthorRequest(dialog);
            dialog.delete();
        }
        instructionsDialog = releaseDialog = authorDialog = null;
        authorStyle?.delete();
        authorStyle = null;
    }

    function setGroupsOnly(enabled) {
        // The root and nested rows share these classes across Blockbench versions.
        if (enabled) {
            filter = Blockbench.addCSS('body[mode="edit"] #cubes_list .outliner_object:not(.group) { display: none !important; }');
        } else {
            filter.delete();
            filter = null;
        }

        // Keep the selected group in reach when thousands of rows reappear.
        const row = document.querySelector('#cubes_list .outliner_object.group.selected')
            || (!enabled && document.querySelector('#cubes_list .outliner_object.selected'));
        if (row) row.scrollIntoView({block: 'center'});
    }

    Plugin.register(PLUGIN_ID, {
        title,
        author: 'FarShoreLab',
        description,
        icon: 'account_tree',
        version: PLUGIN_VERSION,
        variant: 'both',
        onload() {
            toggle = new Toggle('farshorelab_outliner_groups_only_toggle', {
                name, description,
                icon: 'account_tree',
                category: 'view',
                condition: {modes: ['edit']},
                onChange: setGroupsOnly
            });
            const toolbar = Toolbars.outliner;
            toolbar.add(toggle, toolbar.children.indexOf(BarItems.add_group) + 1);
            MenuBar.addAction(toggle, 'view');
            authorAction = new Action('farshorelab_outliner_groups_only_author_links', {
                name: (zh ? '作者链接 · ' : 'Author Links · ') + title,
                icon: 'public',
                click() {
                    // Older action pickers clear the active dialog after dispatching the click.
                    queueMicrotask(() => { if (authorAction) showAboutDialog(); });
                }
            });
        },
        onunload() {
            if (!toggle) return;
            if (filter) setGroupsOnly(false);
            closeAuthorDialogs();
            authorAction.delete();
            toggle.delete();
            authorAction = toggle = null;
        }
    });
})();
