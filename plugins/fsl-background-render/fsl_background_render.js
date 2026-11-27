/* =========================
 * FarShoreLab Blockbench 后台渲染
 * SPDX-License-Identifier: GPL-3.0-or-later
 * ========================= */
(() => {
    const id = 'fsl_background_render';
    const windowCleanup = Symbol.for(id);
    const frameInterval = 1000 / 60;
    let restorePlugin;

    const priorityApi = `
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;

public static class FslRenderPriority {
    const int PowerThrottling = 4;
    const uint ExecutionSpeed = 1;
    const uint AboveNormal = 0x8000;

    [StructLayout(LayoutKind.Sequential)]
    struct PowerState { public uint Version, Control, State; }

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern uint GetPriorityClass(IntPtr handle);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool SetPriorityClass(IntPtr handle, uint priority);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool GetProcessInformation(IntPtr handle, int type, ref PowerState power, uint size);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool SetProcessInformation(IntPtr handle, int type, ref PowerState power, uint size);

    static bool HasFastPower(uint[] state) {
        return (state[1] & ExecutionSpeed) != 0 && (state[2] & ExecutionSpeed) == 0;
    }

    static void Apply(IntPtr handle, uint[] current, uint[] next) {
        bool priorityChanged = current[0] != next[0];
        if (priorityChanged && !SetPriorityClass(handle, next[0])) throw new Win32Exception();
        if (current[1] == next[1] && current[2] == next[2]) return;
        var power = new PowerState { Version = 1, Control = next[1], State = next[2] };
        if (!SetProcessInformation(handle, PowerThrottling, ref power, 12)) {
            var error = new Win32Exception();
            if (priorityChanged) SetPriorityClass(handle, current[0]);
            throw error;
        }
    }

    public static string Run(int pid, string operation, string values) {
        // PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_SET_INFORMATION
        IntPtr handle = OpenProcess(0x1200, false, pid);
        if (handle == IntPtr.Zero) throw new Win32Exception();
        try {
            uint priority = GetPriorityClass(handle);
            if (priority == 0) throw new Win32Exception();
            var power = new PowerState { Version = 1 };
            if (!GetProcessInformation(handle, PowerThrottling, ref power, 12)) throw new Win32Exception();
            uint[] current = { priority, power.Control, power.State };
            if (operation == "read") return String.Join(",", current);

            uint[] next = (uint[])current.Clone();
            if (operation == "boost") {
                if (priority == 0x20 || priority == 0x40 || priority == 0x4000) next[0] = AboveNormal;
                next[1] |= ExecutionSpeed;
                next[2] &= ~ExecutionSpeed;
            } else {
                var saved = Array.ConvertAll(values.Split('/'), state => Array.ConvertAll(state.Split(','), UInt32.Parse));
                var before = saved[0];
                var applied = saved[1];
                var baseline = saved[2];
                if (before[0] != applied[0] && current[0] == applied[0]) next[0] = baseline[0];
                if (!HasFastPower(before) && HasFastPower(current)) {
                    next[1] = (current[1] & ~ExecutionSpeed) | (baseline[1] & ExecutionSpeed);
                    next[2] = (current[2] & ~ExecutionSpeed) | (baseline[2] & ExecutionSpeed);
                }
            }
            Apply(handle, current, next);
            return String.Join(",", current) + "/" + String.Join(",", next);
        } finally { CloseHandle(handle); }
    }
}
'@
`;

    function priorityCommand(showPermissionDialog) {
        const options = { show_permission_dialog: showPermissionDialog, message: '调整当前 Blockbench 渲染进程的 Windows 后台调度。' };
        const process = require('process', options);
        if (!process) return;
        const native = require('child_process', options);
        if (!native) return;
        const { Buffer } = require('buffer');
        const { join } = require('path');
        const powershell = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
        return (operation, ...states) => new Promise((resolve, reject) => {
            const command = `${priorityApi}\n[FslRenderPriority]::Run(${process.pid}, '${operation}', '${states.join('/')}')`;
            const encoded = Buffer.from(command, 'utf16le').toString('base64');
            native.execFile(powershell, ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], { windowsHide: true },
                (error, stdout) => {
                    if (error) reject(error);
                    else resolve(stdout.trim().split('/').map(state => state.split(',').map(Number)));
                });
        });
    }

    function addAccelerationAction(previousCleanup) {
        const platform = typeof SystemInfo === 'undefined' ? Blockbench.platform : SystemInfo.platform;
        if (platform !== 'win32' || typeof Toggle !== 'function') return;
        const actionId = `${id}_acceleration`;
        const preference = `bar_item_value.${actionId}`;
        let invoke;
        let foreground;
        let boosted;
        let disposed = false;
        let queue = Promise.resolve(previousCleanup);
        const action = new Toggle(actionId, {
            name: '后台加速',
            description: '提高此窗口后台渲染进程的调度优先级。',
            icon: 'speed',
            default: localStorage.getItem(preference) === 'true',
            onChange() {
                updateSelection(true);
                localStorage.setItem(preference, String(action.value));
            }
        });

        function showOff() {
            action.value = false;
            action.updateEnabledState();
        }

        function updateSelection(showPermissionDialog) {
            if (action.value) {
                if (!invoke) invoke = priorityCommand(showPermissionDialog);
                if (!invoke) return showOff();
            }
            update();
        }

        function update() {
            const hidden = document.hidden;
            queue = queue.then(async () => {
                const enabled = action.value && !disposed;
                if (enabled && !hidden && !document.hidden && !foreground && !boosted) {
                    const [current] = await invoke('read');
                    if (!document.hidden) foreground = current;
                }
                if (enabled && hidden && document.hidden) {
                    if (!boosted) boosted = await invoke('boost');
                    return;
                }
                if (boosted) {
                    // A window that loaded while hidden has no saved foreground state.
                    const baseline = document.hidden ? boosted[0] : (foreground || [0x20, 0, 0]);
                    await invoke('restore', ...boosted, baseline);
                    boosted = undefined;
                }
                if (!enabled) foreground = undefined;
            }).catch(error => {
                console.error('Blockbench background acceleration:', error);
                if (!disposed) {
                    showOff();
                    Blockbench.showQuickMessage('后台加速设置失败');
                }
            });
            return queue;
        }

        MenuBar.addAction(action, 'view');
        document.addEventListener('visibilitychange', update);
        if (action.value) updateSelection(false);
        return () => {
            disposed = true;
            document.removeEventListener('visibilitychange', update);
            action.delete();
            return update();
        };
    }

    Plugin.register(id, {
        title: 'FarShoreLab 后台渲染',
        author: 'FarShoreLab',
        description: '切到其他程序或最小化时，继续调度 Blockbench 的渲染帧和短延时任务。',
        icon: 'timelapse',
        version: '0.1.4',
        variant: 'desktop',
        onload() {
            if (restorePlugin) return;
            const { setTimeout, clearTimeout, setImmediate, clearImmediate } = require('timers');
            const previous = window[windowCleanup];
            const previousCleanup = typeof previous === 'function' ? previous() : previous;
            const original = {};
            const pending = new Map();
            const shortTimeouts = new Map();
            let active = true;
            let cancelFrameWake;
            let nextFrameAt = 0;

            function runBackgroundCallback(callback, ...args) {
                try {
                    callback(...args);
                } catch (error) {
                    if (typeof window.reportError === 'function') window.reportError(error);
                    else console.error(error);
                }
            }

            function scheduleBackgroundFrame() {
                if (!document.hidden || !pending.size || cancelFrameWake) return;
                const wake = () => {
                    cancelFrameWake = undefined;
                    if (!document.hidden) return;

                    const timestamp = performance.now();
                    // Keep the cadence when a timer wakes a little late or a frame does real work.
                    nextFrameAt = Math.max(nextFrameAt + frameInterval, timestamp);
                    for (const [id, callback] of pending) {
                        // Let microtasks from one frame callback run before the next callback.
                        setImmediate(() => {
                            if (!document.hidden || !pending.delete(id)) return;
                            original.cancelAnimationFrame.call(window, id);
                            runBackgroundCallback(callback, timestamp);
                        });
                    }
                };
                const wait = Math.floor(nextFrameAt - performance.now());
                if (wait > 0) {
                    const timer = setTimeout(wake, wait);
                    cancelFrameWake = () => clearTimeout(timer);
                } else {
                    const immediate = setImmediate(wake);
                    cancelFrameWake = () => clearImmediate(immediate);
                }
            }

            function requestFrame(callback) {
                if (!active || typeof callback !== 'function') return original.requestAnimationFrame.call(window, callback);
                // Keep native IDs so a request can be cancelled from either visibility state.
                const id = original.requestAnimationFrame.call(window, timestamp => {
                    pending.delete(id);
                    callback(timestamp);
                });
                pending.set(id, callback);
                scheduleBackgroundFrame();
                return id;
            }

            function cancelFrame(id) {
                id = id >>> 0;
                pending.delete(id);
                original.cancelAnimationFrame.call(window, id);
            }

            function clearFallback(id) {
                clearTimeout(shortTimeouts.get(id));
                shortTimeouts.delete(id);
            }

            function requestTimeout(callback, delay = 0, ...args) {
                if (!active || !document.hidden || typeof callback !== 'function' || (delay !== 0 && delay !== 1)) {
                    return original.setTimeout.call(window, callback, delay, ...args);
                }

                const run = () => Reflect.apply(callback, window, args);
                const id = original.setTimeout.call(window, () => {
                    clearFallback(id);
                    run();
                }, delay);
                shortTimeouts.set(id, setTimeout(() => {
                    if (!shortTimeouts.delete(id) || !document.hidden) return;
                    original.clearTimeout.call(window, id);
                    runBackgroundCallback(run);
                }, 4));
                return id;
            }

            function cancelTimer(name, id) {
                id |= 0;
                clearFallback(id);
                original[name].call(window, id);
            }

            const hooks = {
                requestAnimationFrame: requestFrame, cancelAnimationFrame: cancelFrame,
                setTimeout: requestTimeout,
                clearTimeout: id => cancelTimer('clearTimeout', id),
                clearInterval: id => cancelTimer('clearInterval', id)
            };
            for (const name of Object.keys(hooks)) {
                original[name] = window[name];
                window[name] = hooks[name];
            }
            document.addEventListener('visibilitychange', scheduleBackgroundFrame);
            const removeAcceleration = addAccelerationAction(previousCleanup);
            restorePlugin = () => {
                active = false;
                document.removeEventListener('visibilitychange', scheduleBackgroundFrame);
                if (cancelFrameWake) cancelFrameWake();
                pending.clear();
                for (const fallback of shortTimeouts.values()) clearTimeout(fallback);
                shortTimeouts.clear();
                for (const name of Object.keys(hooks)) {
                    if (window[name] === hooks[name]) window[name] = original[name];
                }
                restorePlugin = undefined;
                const cleanup = Promise.resolve(removeAcceleration && removeAcceleration());
                window[windowCleanup] = cleanup;
                cleanup.then(() => {
                    if (window[windowCleanup] === cleanup) delete window[windowCleanup];
                });
                return cleanup;
            };
            window[windowCleanup] = restorePlugin;
        },
        onunload() {
            if (restorePlugin) restorePlugin();
        }
    });
})();
