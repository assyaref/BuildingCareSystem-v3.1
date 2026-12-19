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
@keyframes bcsJoyShine { 0% { opacity: 0; transform: translateX(-130%) rotate(18deg); } 22% { opacity: .8; } 100% { opacity: 0; transform: translateX(230%) rotate(18deg); } }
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
.swal2-popup.bcs-swal-joy-popup.swal2-hide {
    animation: swal2-hide .1s forwards !important;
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
.swal2-popup.bcs-mr-dialog:not(.bcs-swal-joy-popup) {
    border-radius: 24px !important;
    border: 1px solid rgba(14, 165, 233, .18) !important;
    box-shadow: 0 22px 60px rgba(15, 23, 42, .18) !important;
    padding: 26px 26px 22px !important;
    font-family: inherit !important;
    background: linear-gradient(160deg, #ffffff 0%, #f8fafc 60%, #eff6ff 100%) !important;
}
.swal2-popup.bcs-mr-dialog.swal2-icon-warning:not(.bcs-swal-joy-popup) {
    background: linear-gradient(160deg, #ffffff 0%, #fffdf5 55%, #fef3c7 100%) !important;
    border-color: rgba(245, 158, 11, .3) !important;
}
.swal2-popup.bcs-mr-dialog.swal2-icon-error:not(.bcs-swal-joy-popup) {
    background: linear-gradient(160deg, #ffffff 0%, #fff5f5 55%, #fee2e2 100%) !important;
    border-color: rgba(239, 68, 68, .25) !important;
}
.swal2-popup.bcs-mr-dialog.swal2-icon-question:not(.bcs-swal-joy-popup) {
    background: linear-gradient(160deg, #ffffff 0%, #f8fafc 55%, #dbeafe 100%) !important;
    border-color: rgba(59, 130, 246, .25) !important;
}
.swal2-popup.bcs-mr-dialog .swal2-title {
    font-family: inherit !important;
    font-weight: 800 !important;
    color: #0f172a !important;
    font-size: 1.35rem !important;
    letter-spacing: -.02em;
}
.swal2-popup.bcs-mr-dialog .swal2-html-container {
    font-family: inherit !important;
    color: #475569 !important;
    font-size: .95rem !important;
    line-height: 1.55 !important;
}
.swal2-popup.bcs-mr-dialog .swal2-styled.swal2-confirm {
    border-radius: 12px !important;
    padding: 11px 22px !important;
    font-weight: 700 !important;
    box-shadow: 0 10px 22px rgba(37, 99, 235, .22) !important;
}
.swal2-popup.bcs-mr-dialog .swal2-styled.swal2-cancel {
    border-radius: 12px !important;
    padding: 11px 20px !important;
    font-weight: 600 !important;
}
.swal2-popup.bcs-mr-dialog .swal2-input,
.swal2-popup.bcs-mr-dialog .swal2-textarea {
    border-radius: 12px !important;
    border: 1px solid #cbd5e1 !important;
    font-family: inherit !important;
}
.swal2-popup.bcs-mr-dialog .swal2-timer-progress-bar {
    background: linear-gradient(90deg, #22c55e, #38bdf8, #f59e0b, #ec4899, #22c55e) !important;
    background-size: 200% 100% !important;
    animation: bcsJoyBar 1.6s linear infinite;
}
.swal2-popup.bcs-swal-joy-popup.bcs-mr-joy-popup {
    width: 440px;
    padding: 32px 28px 30px !important;
}
.swal2-popup.bcs-mr-joy-popup .swal2-actions {
    width: 100%;
    margin: 18px auto 0 !important;
}
.swal2-popup.bcs-mr-joy-popup .swal2-styled.swal2-confirm {
    background: linear-gradient(135deg, #0b2a5b, #1f5bbf) !important;
    border-radius: 999px !important;
    padding: 11px 30px !important;
    font-weight: 800 !important;
    font-size: .92rem !important;
    box-shadow: 0 12px 24px rgba(11, 42, 91, .25) !important;
}
.bcs-mr-joy-body {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    margin-top: 4px;
}
.bcs-joy-kicker {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 12px;
    border-radius: 999px;
    background: rgba(16, 185, 129, .12);
    border: 1px solid rgba(16, 185, 129, .25);
    color: #047857;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: .14em;
    text-transform: uppercase;
}
.bcs-joy-kicker::before {
    content: "";
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #22c55e;
    box-shadow: 0 0 0 3px rgba(34, 197, 94, .18);
}
.bcs-joy-subtitle {
    font-size: 14px;
    line-height: 1.5;
    color: #475569;
}
.bcs-joy-ticket {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    padding: 12px 16px;
    border-radius: 16px;
    border: 1px dashed rgba(22, 163, 74, .35);
    background: linear-gradient(135deg, #ecfdf5, #eff6ff);
}
.bcs-joy-ticket-label {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .08em;
    text-transform: uppercase;
    color: #047857;
}
.bcs-joy-ticket-code {
    padding: 4px 10px;
    border-radius: 8px;
    border: 1px solid rgba(22, 163, 74, .2);
    background: #fff;
    color: #065f46;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 15px;
    font-weight: 800;
    box-shadow: 0 2px 6px rgba(22, 163, 74, .12);
}
.bcs-joy-meta {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 8px;
    width: 100%;
}
.bcs-joy-meta-item {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 10px 12px;
    border-radius: 14px;
    border: 1px solid rgba(148, 163, 184, .2);
    background: rgba(255, 255, 255, .8);
    box-shadow: 0 4px 12px rgba(15, 23, 42, .04);
    text-align: left;
}
.bcs-joy-meta-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    flex: 0 0 32px;
    border-radius: 10px;
    background: linear-gradient(135deg, #dcfce7, #e0f2fe);
    color: #0f766e;
}
.bcs-joy-meta-icon svg {
    width: 17px;
    height: 17px;
}
.bcs-joy-meta-text {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
}
.bcs-joy-meta-label {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: .06em;
    text-transform: uppercase;
    color: #64748b;
}
.bcs-joy-meta-value {
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
    line-height: 1.35;
    word-break: break-word;
}
.bcs-joy-note {
    width: 100%;
    padding: 9px 12px;
    border-radius: 12px;
    border: 1px solid rgba(148, 163, 184, .2);
    background: rgba(255, 255, 255, .7);
    color: #475569;
    font-size: 12.5px;
    line-height: 1.5;
    text-align: center;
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

                const keepConfirm = opts.showConfirmButton === true;
                if (!keepConfirm) {
                    const numericTimer = Number(opts.timer);
                    if (!Number.isFinite(numericTimer) || numericTimer <= 0) {
                        opts.timer = opts.toast ? 2200 : (opts.html ? 3200 : 2100);
                    } else {
                        opts.timer = Math.max(numericTimer, 1500);
                    }
                    opts.showConfirmButton = false;
                    opts.timerProgressBar = true;
                } else if (!(Number(opts.timer) > 0)) {
                    delete opts.timer;
                    opts.timerProgressBar = false;
                }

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

    function escapeHtml(value) {
        return String(value ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
    }

    const icons = {
        room: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/></svg>',
        calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
        clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
        user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>',
        sparkles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z"/></svg>',
        check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>'
    };

    function joyFire(options) {
        const opts = Object.assign({}, options || {});
        if (typeof Swal === "undefined" || !Swal || typeof Swal.fire !== "function") {
            console.warn("[BCS] Swal unavailable");
            return Promise.resolve({ isConfirmed: false, isDismissed: true });
        }
        const customClass = Object.assign({}, opts.customClass || {});
        customClass.popup = (customClass.popup ? customClass.popup + " " : "") + "bcs-mr-dialog";
        opts.customClass = customClass;
        return Swal.fire(opts);
    }

    function joySuccess(options) {
        const opts = options || {};
        const meta = Array.isArray(opts.meta) ? opts.meta.filter((m) => m && m.value !== undefined && m.value !== null && String(m.value).trim() !== "") : [];
        let html = '<div class="bcs-mr-joy-body">';
        html += '<div class="bcs-joy-kicker">' + escapeHtml(opts.kicker || "Meeting Room") + "</div>";
        if (opts.subtitle) html += '<div class="bcs-joy-subtitle">' + escapeHtml(opts.subtitle) + "</div>";
        if (opts.code) {
            html += '<div class="bcs-joy-ticket"><span class="bcs-joy-ticket-label">Kode Booking</span><span class="bcs-joy-ticket-code">' + escapeHtml(opts.code) + "</span></div>";
        }
        if (meta.length) {
            html += '<div class="bcs-joy-meta">' + meta.map((m) => {
                const icon = icons[m.icon] || icons.sparkles;
                return '<div class="bcs-joy-meta-item"><span class="bcs-joy-meta-icon">' + icon + '</span><span class="bcs-joy-meta-text"><span class="bcs-joy-meta-label">' + escapeHtml(m.label || "") + '</span><span class="bcs-joy-meta-value">' + escapeHtml(m.value) + "</span></span></div>";
            }).join("") + "</div>";
        }
        if (opts.note) html += '<div class="bcs-joy-note">' + escapeHtml(opts.note) + "</div>";
        html += "</div>";

        const wantsClose = opts.closeButton === true || opts.showConfirmButton === true;
        const payload = {
            icon: "success",
            title: opts.title || "Berhasil",
            html,
            customClass: { popup: "bcs-mr-joy-popup" }
        };
        if (wantsClose) {
            payload.showConfirmButton = true;
            payload.confirmButtonText = opts.closeButtonText || opts.confirmButtonText || "Tutup";
            payload.confirmButtonColor = opts.confirmButtonColor || "#0b2a5b";
            payload.showCloseButton = true;
            const closeTimer = Number(opts.timer);
            if (Number.isFinite(closeTimer) && closeTimer > 0) {
                payload.timer = closeTimer;
                payload.timerProgressBar = opts.timerProgressBar === true;
            } else {
                payload.timerProgressBar = false;
            }
        } else {
            payload.timer = Number(opts.timer) > 0 ? Number(opts.timer) : (opts.code ? 3400 : 2400);
            payload.timerProgressBar = true;
            payload.showConfirmButton = false;
        }
        return joyFire(payload);
    }

    BCS.Joy = Object.freeze({
        fire: joyFire,
        success: joySuccess,
        icons
    });

    injectStyle();
    patch();
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => { injectStyle(); patch(); });
    }
    window.addEventListener("load", () => { injectStyle(); patch(); });
})();
