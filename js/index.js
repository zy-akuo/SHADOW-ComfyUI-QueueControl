/**
 * SHADOW-ComfyUI-QueueControl - 前端入口
 * 通过 ComfyUI 官方侧边栏 API 注册任务与内存控制面板
 */

import { app } from "/scripts/app.js";
import {
    formatTime,
    forceStop,
    freeMemory,
    getStatus,
    interruptCurrent,
} from "./modules/actions.js";

const TAB_ID = "shadow-queue-control";
const SIDEBAR_ICON = "pi pi-bolt";
const LOG_PREFIX = "[SHADOW-QueueControl]";

let sidebarRegistered = false;
let activePanel = null;
let statusTimer = null;

function loadStyles() {
    if (document.getElementById("shadow-qc-styles")) return;
    const link = document.createElement("link");
    link.id = "shadow-qc-styles";
    link.rel = "stylesheet";
    link.href = new URL("./styles/queue-control.css", import.meta.url).href;
    document.head.appendChild(link);
}

function waitForExtensionManager() {
    return new Promise((resolve) => {
        const check = () => {
            if (app.extensionManager?.registerSidebarTab) {
                resolve();
            } else {
                setTimeout(check, 100);
            }
        };
        check();
    });
}

function setResult(panel, message, type = "info") {
    const el = panel.querySelector(".qc-result");
    if (!el) return;
    el.textContent = message;
    el.className = `qc-result qc-result-${type}`;
}

function setButtonsDisabled(panel, disabled) {
    panel.querySelectorAll(".qc-btn").forEach((btn) => {
        btn.disabled = disabled;
    });
}

async function refreshStatus(panel) {
    try {
        const status = await getStatus();
        const runningEl = panel.querySelector(".qc-stat-running .qc-stat-value");
        const pendingEl = panel.querySelector(".qc-stat-pending .qc-stat-value");
        if (runningEl) runningEl.textContent = String(status.running ?? 0);
        if (pendingEl) pendingEl.textContent = String(status.pending ?? 0);
        return status;
    } catch (error) {
        console.error(`${LOG_PREFIX} status refresh failed:`, error);
        setResult(panel, `状态刷新失败: ${error.message}`, "error");
        return null;
    }
}

function startStatusPolling(panel) {
    stopStatusPolling();
    statusTimer = setInterval(() => {
        if (activePanel === panel) {
            refreshStatus(panel);
        }
    }, 3000);
}

function stopStatusPolling() {
    if (statusTimer) {
        clearInterval(statusTimer);
        statusTimer = null;
    }
}

async function runAction(panel, button, actionFn, successMessage) {
    if (button.disabled) return;

    setButtonsDisabled(panel, true);
    button.classList.add("qc-loading");

    try {
        await actionFn();
        setResult(panel, `${successMessage} (${formatTime()})`, "success");
    } catch (error) {
        console.error(`${LOG_PREFIX} action failed:`, error);
        setResult(panel, `操作失败: ${error.message}`, "error");
    } finally {
        button.classList.remove("qc-loading");
        setButtonsDisabled(panel, false);
        await refreshStatus(panel);
    }
}

function renderPanel(el) {
    activePanel = el;
    el.innerHTML = `
        <div class="qc-panel">
            <div class="qc-header">
                <span class="qc-brand">SHADOW</span>
                <h3 class="qc-title">任务与内存控制</h3>
                <p class="qc-subtitle">SHADOW-ComfyUI-QueueControl · 管理执行队列，释放系统内存与显卡显存</p>
            </div>

            <div class="qc-status-card">
                <div class="qc-stat qc-stat-running">
                    <span class="qc-stat-value">0</span>
                    <span class="qc-stat-label">运行中</span>
                </div>
                <div class="qc-stat qc-stat-pending">
                    <span class="qc-stat-value">0</span>
                    <span class="qc-stat-label">等待中</span>
                </div>
            </div>

            <div class="qc-refresh-row">
                <button type="button" class="qc-refresh-btn">刷新状态</button>
            </div>

            <div class="qc-actions">
                <button type="button" class="qc-btn qc-btn-interrupt" data-action="interrupt">
                    <span class="qc-btn-icon"><i class="pi pi-stop"></i></span>
                    <span class="qc-btn-body">
                        <span class="qc-btn-title">中断当前任务</span>
                        <span class="qc-btn-desc">停止正在执行的 workflow，保留队列中等待的任务</span>
                    </span>
                </button>

                <button type="button" class="qc-btn qc-btn-force" data-action="force">
                    <span class="qc-btn-icon"><i class="pi pi-ban"></i></span>
                    <span class="qc-btn-body">
                        <span class="qc-btn-title">强制终止</span>
                        <span class="qc-btn-desc">中断运行中任务并清空全部等待队列，立即释放资源</span>
                    </span>
                </button>

                <button type="button" class="qc-btn qc-btn-free" data-action="free">
                    <span class="qc-btn-icon"><i class="pi pi-trash"></i></span>
                    <span class="qc-btn-body">
                        <span class="qc-btn-title">释放内存 / 显存</span>
                        <span class="qc-btn-desc">卸载已加载模型，清理 RAM 与 VRAM</span>
                    </span>
                </button>
            </div>

            <div class="qc-footer">
                <div class="qc-result">就绪</div>
            </div>
        </div>
    `;

    el.querySelector(".qc-refresh-btn")?.addEventListener("click", () => {
        refreshStatus(el);
    });

    el.querySelector('[data-action="interrupt"]')?.addEventListener("click", (event) => {
        runAction(
            el,
            event.currentTarget,
            interruptCurrent,
            "已发送中断信号"
        );
    });

    el.querySelector('[data-action="force"]')?.addEventListener("click", (event) => {
        const confirmed = confirm(
            "确定要强制终止吗？\n\n这将中断当前任务、清空所有等待中的队列，并立即释放内存与显存。"
        );
        if (!confirmed) return;

        runAction(
            el,
            event.currentTarget,
            forceStop,
            "已强制终止全部任务"
        );
    });

    el.querySelector('[data-action="free"]')?.addEventListener("click", (event) => {
        runAction(
            el,
            event.currentTarget,
            () => freeMemory({ interruptIfRunning: true }),
            "内存与显存释放完成"
        );
    });

    refreshStatus(el);
    startStatusPolling(el);
}

function registerSidebarTab() {
    if (sidebarRegistered) {
        return true;
    }

    if (!app.extensionManager?.registerSidebarTab) {
        console.error(`${LOG_PREFIX} extensionManager 不可用`);
        return false;
    }

    try {
        app.extensionManager.registerSidebarTab({
            id: TAB_ID,
            icon: SIDEBAR_ICON,
            title: "SHADOW Queue Control",
            tooltip: "SHADOW 任务与内存控制",
            type: "custom",
            render: (el) => {
                renderPanel(el);
            },
        });

        sidebarRegistered = true;
        console.log(`${LOG_PREFIX} 侧边栏标签已注册`);
        return true;
    } catch (error) {
        console.error(`${LOG_PREFIX} 注册侧边栏失败:`, error);
        return false;
    }
}

async function initSidebarTab() {
    loadStyles();

    if (registerSidebarTab()) {
        return;
    }

    await waitForExtensionManager();

    for (const delay of [200, 500, 1000]) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        if (registerSidebarTab()) {
            return;
        }
    }

    console.error(`${LOG_PREFIX} 侧边栏注册失败，请刷新页面重试`);
}

app.registerExtension({
    name: "SHADOW.QueueControl",

    async setup() {
        await initSidebarTab();
    },
});
