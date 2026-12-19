// ======================================================
// Building Care System Enterprise v7.1 FINAL
// Core Enterprise Framework - Loading Disabled
// Radiant Group Duri
// ======================================================

"use strict";

window.BCS = window.BCS || {};

/**
 * ======================================================
 * 1. FRAMEWORK MANIFEST
 * ======================================================
 */
BCS.manifest = Object.freeze({
    name: "BCS Enterprise",
    version: "1.0.0",
    author: "Radiant Group",
    environment: window.CONFIG?.ENV || "production",
    build: "2026.06.25"
});

/**
 * ======================================================
 * 2. EVENT BUS - SINGLE INSTANCE
 * ======================================================
 */
if (!BCS.Events) {
    BCS.Events = (() => {
        const listeners = {};

        function on(event, callback) {
            if (!listeners[event]) listeners[event] = [];
            listeners[event].push(callback);
        }

        function off(event, callback) {
            if (!listeners[event]) return;
            listeners[event] = listeners[event].filter(cb => cb !== callback);
        }

        function once(event, callback) {
            const handler = (data) => {
                off(event, handler);
                callback(data);
            };
            on(event, handler);
        }

        function emit(event, data) {
            if (!listeners[event]) return;
            listeners[event].forEach(callback => {
                try { callback(data); } catch (e) { console.error(`[EVENT ERROR] ${event}:`, e); }
            });
        }

        async function emitAsync(event, data) {
            if (!listeners[event]) return;
            const promises = listeners[event].map(async (callback) => {
                try { await callback(data); } catch (e) { console.error(`[EVENT ERROR] ${event}:`, e); }
            });
            await Promise.all(promises);
        }

        function getListenerCount() {
            return Object.keys(listeners).reduce((acc, key) => acc + listeners[key].length, 0);
        }

        return Object.freeze({ on, off, once, emit, emitAsync, getListenerCount });
    })();
}

/**
 * ======================================================
 * 3. LOGGER
 * ======================================================
 */
BCS.Logger = (() => {
    const LEVELS = { TRACE: 0, DEBUG: 1, INFO: 2, WARN: 3, ERROR: 4, OFF: 5 };
    let currentLevel = window.CONFIG?.LOG_LEVEL ? LEVELS[window.CONFIG.LOG_LEVEL.toUpperCase()] : LEVELS.INFO;

    function shouldLog(level) { return LEVELS[level] >= currentLevel; }

    return Object.freeze({
        trace: (tag, ...args) => { if (shouldLog("TRACE")) console.log(`[TRACE:${tag}]`, ...args); },
        debug: (tag, ...args) => { if (shouldLog("DEBUG")) console.log(`[DEBUG:${tag}]`, ...args); },
        info:  (tag, ...args) => { if (shouldLog("INFO"))  console.log(`[INFO:${tag}]`, ...args); },
        warn:  (tag, ...args) => { if (shouldLog("WARN"))  console.warn(`[WARN:${tag}]`, ...args); },
        error: (tag, ...args) => { if (shouldLog("ERROR")) console.error(`[ERROR:${tag}]`, ...args); }
    });
})();

/**
 * ======================================================
 * 4. STORAGE - SINGLE LAYER
 * ======================================================
 */
BCS.Storage = (() => {
    const SESSION_KEY = "BCS_SESSION";

    function getStorage() {
        try {
            localStorage.setItem("__test__", "1");
            localStorage.removeItem("__test__");
            return localStorage;
        } catch (e) {
            try {
                sessionStorage.setItem("__test__", "1");
                sessionStorage.removeItem("__test__");
                return sessionStorage;
            } catch (err) {
                return null;
            }
        }
    }

    function set(key, value) {
        const storage = getStorage();
        if (storage) {
            try {
                storage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
                return true;
            } catch (e) {
                BCS.Logger.error("Storage", "Gagal set:", e);
                return false;
            }
        }
        return false;
    }

    function get(key) {
        const storage = getStorage();
        if (storage) {
            try {
                const value = storage.getItem(key);
                if (!value) return null;
                try { return JSON.parse(value); } catch (e) { return value; }
            } catch (e) {
                BCS.Logger.error("Storage", "Gagal get:", e);
                return null;
            }
        }
        return null;
    }

    function remove(key) {
        const storage = getStorage();
        if (storage) {
            try {
                storage.removeItem(key);
                return true;
            } catch (e) {
                BCS.Logger.error("Storage", "Gagal remove:", e);
                return false;
            }
        }
        return false;
    }

    function setSession(data) {
        if (data && data.token) {
            set(SESSION_KEY, data);
            set("token", data.token);
            set("user", data.user || {});
            if (data.nik) set("nik", data.nik);
            if (data.role) set("role", data.role);
            
            try {
                sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
            } catch (e) {}
BCS.Logger.info("Storage", "Session saved");
            return true;
        }
        return false;
    }

    function getSession() {
        let data = get(SESSION_KEY);
        if (data && data.token) return data;
        
        try {
            const backup = sessionStorage.getItem(SESSION_KEY);
            if (backup) {
                data = JSON.parse(backup);
                if (data && data.token) {
                    set(SESSION_KEY, data);
                    return data;
                }
            }
        } catch (e) {}
        
        const token = get("token");
        if (token) {
            const user = get("user") || {};
            const nik = get("nik") || "";
            const role = get("role") || "";
            data = { token, user, nik, role };
            set(SESSION_KEY, data);
            return data;
        }
        
        return null;
    }

    function removeSession() {
        remove(SESSION_KEY);
        remove("token");
        remove("user");
        remove("nik");
        remove("role");
        try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
        BCS.Logger.info("Storage", "Session removed");
    }

    return Object.freeze({
        set,
        get,
        remove,
        setSession,
        getSession,
        removeSession
    });
})();

/**
 * ======================================================
 * 5. APP UI HELPERS - LOADING DISABLED
 * ======================================================
 */
BCS.App = (() => {
    // Loading is disabled to prevent blank screen
    const Loading = {
        show: () => {},  // No-op
        hide: () => {}   // No-op
    };

    const Toast = {
        fire: (msg, icon) => {
            if (typeof Swal !== "undefined") {
                Swal.fire({ toast: true, position: "top-end", icon, title: msg, timer: 2000, showConfirmButton: false });
            } else {
                BCS.Logger.info("Toast", `[${icon}] ${msg}`);
            }
        },
        success: (m) => Toast.fire(m, "success"),
        warning: (m) => Toast.fire(m, "warning"),
        danger: (m) => Toast.fire(m, "error"),
        info: (m) => Toast.fire(m, "info")
    };

    const Theme = {
        init: () => {
            const saved = BCS.Storage.get("BCS_THEME") || "light";
            document.documentElement.setAttribute("data-bs-theme", saved);
        }
    };

    return Object.freeze({
        Loading,
        Toast,
        Theme,
        initEventSubscribers: () => {
            // Remove loading event listeners
            BCS.Events.off("loading:start", Loading.show);
            BCS.Events.off("loading:end", Loading.hide);
        }
    });
})();

/**
 * ======================================================
 * 6. BOOTSTRAP
 * ======================================================
 */
BCS.bootstrap = (() => {
    let initialized = false;

    return async function bootstrap() {
        if (initialized) return;
        initialized = true;

        BCS.Logger.info("System", "BCS Framework bootstrapping...");
        BCS.App.initEventSubscribers();
        BCS.App.Theme.init();
        BCS.Logger.info("System", "BCS Framework ready");
    };
})();

// Auto-bootstrap
document.addEventListener("DOMContentLoaded", () => {
    BCS.bootstrap();
});

console.log("✅ [BCS] Core Framework loaded");

console.log("✅ [BCS] app.js loaded without duplicate Session");

/**
 * ======================================================
 * 7. JOYFUL SUCCESS TOAST / SWEETALERT ENHANCER
 * ======================================================
 */
(function enhanceSwalSuccess() {
    const STYLE_ID = "bcs-joy-swal-style";

    function injectStyle() {
        if (document.getElementById(STYLE_ID) || !document.head) return;
        const style = document.createElement("style");
        style.id = STYLE_ID;
        style.textContent = `
@keyframes bcsJoyIn { 0% { opacity: 0; transform: translateY(16px) scale(.86); } 60% { opacity: 1; transform: translateY(-4px) scale(1.02); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes bcsJoyBounce { 0%, 100% { transform: scale(1) rotate(0deg); } 35% { transform: scale(1.08) rotate(-4deg); } 70% { transform: scale(1.04) rotate(3deg); } }
@keyframes bcsJoyParticle { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.25) rotate(0deg); } 12% { opacity: 1; } 68% { opacity: 1; } 100% { opacity: 0; transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot)) scale(.35); } }
@keyframes bcsJoyShine { 0% { transform: translateX(-130%) rotate(18deg); } 100% { transform: translateX(230%) rotate(18deg); } }
@keyframes bcsJoyBar { 0% { background-position: 0% 50%; } 100% { background-position: 200% 50%; } }
.swal2-popup.bcs-swal-joy-popup {
    position: relative;
    overflow: visible !important;
    border-radius: 28px !important;
    padding: 34px 30px 28px !important;
    width: 410px;
    max-width: calc(100vw - 32px);
    background: radial-gradient(120% 100% at 50% 0%, #ffffff 0%, #f0fdf4 55%, #ecfeff 100%) !important;
    border: 1px solid rgba(34, 197, 94, .24) !important;
    box-shadow: 0 26px 70px rgba(22, 101, 52, .22), 0 4px 18px rgba(14, 165, 233, .12), inset 0 1px 0 rgba(255, 255, 255, .9) !important;
    animation: bcsJoyIn .5s cubic-bezier(.22, 1.35, .36, 1) both !important;
    font-family: inherit !important;
}
.swal2-popup.bcs-swal-joy-popup::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    background: linear-gradient(120deg, transparent 30%, rgba(255, 255, 255, .8) 48%, transparent 62%);
    background-size: 220% 100%;
    animation: bcsJoyShine 1.7s ease-out .1s 1 both;
    z-index: 0;
}
.swal2-popup.bcs-swal-joy-popup > :not(.swal2-close):not(.bcs-joy-burst):not(.swal2-timer-progress-bar-container) {
    position: relative;
    z-index: 1;
}
.swal2-popup.bcs-swal-joy-popup .swal2-icon.swal2-success {
    border: none !important;
    border-radius: 50% !important;
    background: linear-gradient(135deg, #34d399 0%, #16a34a 55%, #0ea5e9 100%) !important;
    color: #fff !important;
    box-shadow: 0 14px 30px rgba(22, 163, 74, .4), inset 0 2px 0 rgba(255, 255, 255, .45) !important;
    animation: bcsJoyIn .55s cubic-bezier(.34, 1.56, .64, 1) both, bcsJoyBounce 1.4s ease-in-out .55s 2 !important;
}
.swal2-popup.bcs-swal-joy-popup .swal2-icon.swal2-success .swal2-success-circular-line-left,
.swal2-popup.bcs-swal-joy-popup .swal2-icon.swal2-success .swal2-success-circular-line-right,
.swal2-popup.bcs-swal-joy-popup .swal2-icon.swal2-success .swal2-success-fix {
    display: none !important;
}
.swal2-popup.bcs-swal-joy-popup .swal2-icon.swal2-success .swal2-success-ring {
    border-color: rgba(255, 255, 255, .55) !important;
}
.swal2-popup.bcs-swal-joy-popup .swal2-icon.swal2-success [class^="swal2-success-line"] {
    background-color: #ffffff !important;
}
.swal2-popup.bcs-swal-joy-popup .swal2-title {
    font-family: inherit !important;
    font-weight: 800 !important;
    color: #065f46 !important;
    font-size: 1.5rem !important;
    letter-spacing: -.02em;
    margin-top: 6px !important;
}
.swal2-popup.bcs-swal-joy-popup .swal2-html-container {
    font-family: inherit !important;
    color: #334155 !important;
    font-size: .98rem !important;
    line-height: 1.55 !important;
    margin: 8px 0 2px !important;
}
.swal2-popup.bcs-swal-joy-popup .swal2-timer-progress-bar-container {
    position: absolute !important;
    left: 0;
    right: 0;
    bottom: 0;
    height: 5px !important;
    border-radius: 0 0 28px 28px;
    overflow: hidden;
    z-index: 2;
}
.swal2-popup.bcs-swal-joy-popup .swal2-timer-progress-bar {
    height: 100% !important;
    background: linear-gradient(90deg, #22c55e, #38bdf8, #f59e0b, #ec4899, #8b5cf6, #22c55e) !important;
    background-size: 200% 100% !important;
    animation: bcsJoyBar 1.6s linear infinite;
}
.bcs-swal-joy-popup .bcs-joy-burst {
    position: absolute;
    left: 50%;
    top: 72px;
    width: 0;
    height: 0;
    pointer-events: none;
    z-index: 4;
}
.bcs-joy-particle {
    position: absolute;
    left: 0;
    top: 0;
    display: block;
    border-radius: 2px;
    background: var(--color);
    box-shadow: 0 0 8px rgba(34, 197, 94, .25);
    animation: bcsJoyParticle 1.05s cubic-bezier(.16, .84, .3, 1) var(--delay) both;
}
.swal2-popup.bcs-swal-joy-toast {
    border-radius: 18px !important;
    overflow: hidden !important;
    background: linear-gradient(135deg, #ffffff 0%, #ecfdf5 60%, #ecfeff 100%) !important;
    border: 1px solid rgba(34, 197, 94, .24) !important;
    box-shadow: 0 16px 40px rgba(22, 101, 52, .2), inset 0 1px 0 rgba(255, 255, 255, .9) !important;
    font-family: inherit !important;
}
.swal2-popup.bcs-swal-joy-toast .swal2-title {
    color: #065f46 !important;
    font-weight: 700 !important;
}
.swal2-popup.bcs-swal-joy-toast .swal2-icon.swal2-success {
    border-color: #22c55e !important;
    color: #16a34a !important;
}
.swal2-popup.bcs-swal-joy-toast .swal2-timer-progress-bar {
    background: linear-gradient(90deg, #22c55e, #38bdf8, #f59e0b, #ec4899, #22c55e) !important;
    background-size: 200% 100% !important;
    animation: bcsJoyBar 1.6s linear infinite;
}
`;
        document.head.appendChild(style);
    }

    function decorate(popup) {
        if (!popup || popup.dataset.bcsJoy === "1") return;
        popup.dataset.bcsJoy = "1";
        if (popup.classList.contains("swal2-toast")) return;
        const burst = document.createElement("div");
        burst.className = "bcs-joy-burst";
        const colors = ["#22c55e", "#f59e0b", "#ec4899", "#0ea5e9", "#a855f7", "#facc15"];
        const total = 20;
        for (let i = 0; i < total; i++) {
            const p = document.createElement("i");
            p.className = "bcs-joy-particle";
            const angle = (Math.PI * 2 * i) / total + (Math.random() * .36 - .18);
            const dist = 74 + Math.random() * 76;
            const size = 6 + Math.random() * 6;
            p.style.setProperty("--dx", Math.cos(angle) * dist + "px");
            p.style.setProperty("--dy", Math.sin(angle) * dist * .8 + 22 + "px");
            p.style.setProperty("--rot", Math.round(Math.random() * 540) + "deg");
            p.style.setProperty("--delay", (Math.random() * .12).toFixed(2) + "s");
            p.style.setProperty("--color", colors[i % colors.length]);
            p.style.width = size + "px";
            p.style.height = (Math.random() > .5 ? size * .45 : size) + "px";
            if (i % 4 === 0) p.style.borderRadius = "50%";
            burst.appendChild(p);
        }
        popup.appendChild(burst);
    }

    function normalizeArgs(args) {
        if (!args.length) return null;
        if (args.length === 1) {
            const a = args[0];
            if (a && typeof a === "object") return Object.assign({}, a);
            if (typeof a === "string") return { title: a };
            return null;
        }
        const [title, second, third] = args;
        if (typeof second === "string" || second === null || second === undefined) {
            const opts = { title: title };
            if (second) opts.text = second;
            if (typeof third === "string") opts.icon = third;
            else if (third && typeof third === "object") Object.assign(opts, third);
            return opts;
        }
        if (second && typeof second === "object") {
            return Object.assign({ title: title }, second);
        }
        return null;
    }

    function patch() {
        if (typeof Swal === "undefined" || !Swal || Swal.__bcsJoyPatched) return;
        try {
            const originalFire = Swal.fire.bind(Swal);
            const patchedFire = function (...args) {
                const opts = normalizeArgs(args);
                const isSuccess = opts && opts.icon === "success" && !opts.showCancelButton && !opts.input;
                if (!isSuccess) return originalFire(...args);

                const customClass = Object.assign({}, opts.customClass || {});
                const extraClass = opts.toast ? "bcs-swal-joy-toast" : "bcs-swal-joy-popup";
                customClass.popup = (customClass.popup ? customClass.popup + " " : "") + extraClass;
                opts.customClass = customClass;

                const numericTimer = Number(opts.timer);
                if (!Number.isFinite(numericTimer) || numericTimer <= 0) {
                    opts.timer = opts.toast ? 2200 : (opts.html ? 3200 : 2100);
                } else {
                    opts.timer = Math.max(numericTimer, 1500);
                }
                opts.showConfirmButton = false;
                opts.timerProgressBar = true;

                const userDidOpen = opts.didOpen;
                opts.didOpen = function (popup) {
                    if (typeof userDidOpen === "function") {
                        try { userDidOpen(popup); } catch (e) { console.error("[BCS] Swal didOpen error:", e); }
                    }
                    decorate(popup);
                };
                return originalFire(opts);
            };
            Swal.fire = patchedFire;
            Object.defineProperty(Swal, "__bcsJoyPatched", { value: true, configurable: true });
        } catch (e) {
            console.warn("[BCS] Gagal memasang joyful success enhancer:", e);
        }
    }

    injectStyle();
    patch();
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => { injectStyle(); patch(); });
    }
    window.addEventListener("load", () => { injectStyle(); patch(); });
})();
