/**
 * SHADOW-ComfyUI-QueueControl - API actions
 */

import { api } from "/scripts/api.js";

const PLUGIN_PREFIX = "/queue_control";

function buildHeaders(options = {}) {
    const headers = { ...(options.headers || {}) };
    if (api?.user) {
        headers["Comfy-User"] = api.user;
    }
    return headers;
}

function resolveUrl(path) {
    if (api?.fileURL) {
        return api.fileURL(path);
    }
    return path;
}

/**
 * 插件自定义路由需走 fileURL（根路径），不能用 fetchApi（会加 /api 前缀导致 404）
 */
async function qcFetch(path, options = {}) {
    const url = resolveUrl(path);
    let resp;

    try {
        resp = await fetch(url, {
            cache: "no-cache",
            ...options,
            headers: buildHeaders(options),
        });
    } catch (error) {
        if (error?.name === "AbortError") {
            throw error;
        }
        throw new Error(error?.message || "网络请求失败");
    }

    const text = await resp.text();
    let data = {};

    if (text?.trim()) {
        try {
            data = JSON.parse(text);
        } catch {
            if (!resp.ok) {
                throw new Error(`HTTP ${resp.status}: 无效响应`);
            }
        }
    }

    if (!resp.ok) {
        throw new Error(data.error || data.message || `Request failed (${resp.status})`);
    }

    return data;
}

async function postJson(path, body) {
    return qcFetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
    });
}

async function getJson(path) {
    return qcFetch(path);
}

export async function getStatus() {
    return getJson(`${PLUGIN_PREFIX}/status`);
}

export async function interruptCurrent() {
    await api.fetchApi("/interrupt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
    });
    return { ok: true, message: "已发送中断信号" };
}

export async function forceStop() {
    return postJson(`${PLUGIN_PREFIX}/force_stop`);
}

export async function freeMemory({ interruptIfRunning = true } = {}) {
    const status = await getStatus();
    if (status.running > 0 && interruptIfRunning) {
        await interruptCurrent();
    }

    const result = await postJson(`${PLUGIN_PREFIX}/free_now`);

    await api.fetchApi("/free", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unload_models: true, free_memory: true }),
    }).catch(() => {});

    return result;
}

export function formatTime(date = new Date()) {
    return date.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    });
}
