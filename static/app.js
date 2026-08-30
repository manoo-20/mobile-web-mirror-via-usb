/**
 * Android Web Mirror - Client Interaction & State Manager
 * Handles real-time ADB input translation, polling, and video feed sync.
 */

class AndroidWebMirror {
    constructor() {
        this.selectedSerial = null;
        this.isMirroring = false;
        this.devices = [];
        this.pollTimer = null;

        // Mouse drag state
        this.isMouseDown = false;
        this.startX = 0;
        this.startY = 0;
        this.startTime = 0;
        this.hasMoved = false;

        this.initDOMElements();
        this.bindEvents();
        this.startPolling();
    }

    initDOMElements() {
        this.btnStart = document.getElementById("btnStartMirror");
        this.btnStop = document.getElementById("btnStopMirror");
        this.deviceSelector = document.getElementById("deviceSelector");
        this.headerDeviceLabel = document.getElementById("headerDeviceLabel");
        this.headerStatusDot = document.getElementById("headerStatusDot");

        this.alertBanner = document.getElementById("alertBanner");
        this.alertMessage = document.getElementById("alertMessage");
        this.alertDismiss = document.getElementById("alertDismiss");

        this.screenViewport = document.getElementById("screenViewport");
        this.liveStreamImg = document.getElementById("liveStreamImg");
        this.screenStandby = document.getElementById("screenStandby");
        this.touchRipple = document.getElementById("touchRipple");

        // Hardware nav buttons
        this.btnNavBack = document.getElementById("btnNavBack");
        this.btnNavHome = document.getElementById("btnNavHome");
        this.btnNavRecents = document.getElementById("btnNavRecents");
        this.btnNavPower = document.getElementById("btnNavPower");
        this.btnNavVolUp = document.getElementById("btnNavVolUp");
        this.btnNavVolDown = document.getElementById("btnNavVolDown");

        // Details
        this.badgeDeviceState = document.getElementById("badgeDeviceState");
        this.valModel = document.getElementById("valModel");
        this.valSerial = document.getElementById("valSerial");
        this.valAndroid = document.getElementById("valAndroid");
        this.valResolution = document.getElementById("valResolution");
        this.valBattery = document.getElementById("valBattery");

        // Checklist
        this.itemUsb = document.getElementById("itemUsb");
        this.itemAdb = document.getElementById("itemAdb");
        this.itemScrcpy = document.getElementById("itemScrcpy");

        // Text Form
        this.textForm = document.getElementById("textForm");
        this.phoneTextInput = document.getElementById("phoneTextInput");
    }

    bindEvents() {
        // Start / Stop mirroring
        this.btnStart.addEventListener("click", () => this.startMirroring());
        this.btnStop.addEventListener("click", () => this.stopMirroring());

        // Device selector change
        this.deviceSelector.addEventListener("change", (e) => this.selectDevice(e.target.value));

        // Dismiss alert
        this.alertDismiss.addEventListener("click", () => {
            this.alertBanner.style.display = "none";
        });

        // Touch & Drag on Phone Screen
        this.screenViewport.addEventListener("mousedown", (e) => this.handleMouseDown(e));
        this.screenViewport.addEventListener("mousemove", (e) => this.handleMouseMove(e));
        this.screenViewport.addEventListener("mouseup", (e) => this.handleMouseUp(e));
        this.screenViewport.addEventListener("mouseleave", (e) => this.handleMouseUp(e));

        // Prevent default drag image behavior
        this.liveStreamImg.addEventListener("dragstart", (e) => e.preventDefault());

        // Mouse Wheel Scrolling
        this.screenViewport.addEventListener("wheel", (e) => this.handleWheel(e), { passive: false });

        // Keyboard Typing Forwarding
        this.screenViewport.addEventListener("keydown", (e) => this.handleKeyDown(e));

        // Hardware Controls
        this.btnNavBack.addEventListener("click", () => this.sendKeyEvent("BACK"));
        this.btnNavHome.addEventListener("click", () => this.sendKeyEvent("HOME"));
        this.btnNavRecents.addEventListener("click", () => this.sendKeyEvent("RECENTS"));
        this.btnNavPower.addEventListener("click", () => this.sendKeyEvent("POWER"));
        this.btnNavVolUp.addEventListener("click", () => this.sendKeyEvent("VOLUME_UP"));
        this.btnNavVolDown.addEventListener("click", () => this.sendKeyEvent("VOLUME_DOWN"));

        // Text injection form
        this.textForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const text = this.phoneTextInput.value.trim();
            if (text) {
                this.sendText(text);
                this.phoneTextInput.value = "";
            }
        });
    }

    startPolling() {
        this.fetchStatus();
        this.pollTimer = setInterval(() => this.fetchStatus(), 1500);
    }

    async fetchStatus() {
        try {
            const res = await fetch("/api/status");
            if (!res.ok) return;
            const data = await res.json();
            this.updateUI(data);
        } catch (err) {
            console.warn("Status fetch error:", err);
        }
    }

    updateUI(state) {
        this.devices = state.devices || [];
        this.selectedSerial = state.selected_serial;
        this.isMirroring = state.is_mirroring;

        // Update Device Selector dropdown
        if (this.devices.length > 1) {
            this.deviceSelector.style.display = "block";
            this.deviceSelector.innerHTML = '<option value="">Select Device...</option>';
            this.devices.forEach(d => {
                const opt = document.createElement("option");
                opt.value = d.serial;
                opt.textContent = `${d.model || d.serial} (${d.state})`;
                opt.selected = (d.serial === this.selectedSerial);
                this.deviceSelector.appendChild(opt);
            });
        } else {
            this.deviceSelector.style.display = "none";
        }

        // Active Device Info
        const active = state.active_device;
        if (active) {
            this.headerDeviceLabel.textContent = `${active.model} (${active.serial})`;
            this.headerStatusDot.className = "status-indicator-dot connected";

            this.valModel.textContent = active.model;
            this.valSerial.textContent = active.serial;
            this.valAndroid.textContent = `Android ${active.android_version}`;
            this.valResolution.textContent = `${active.screen_width} × ${active.screen_height}`;
            this.valBattery.textContent = active.battery_level;

            this.badgeDeviceState.textContent = "Authorized";
            this.badgeDeviceState.className = "status-badge connected";

            this.itemUsb.className = "status-item active";
            this.itemAdb.className = "status-item active";

            this.screenStandby.style.display = this.isMirroring ? "none" : "flex";
            if (!this.isMirroring) {
                document.getElementById("standbyTitle").textContent = `${active.model} Ready`;
                document.getElementById("standbyDesc").textContent = "Click START MIRRORING to display and control phone.";
            }
        } else {
            const hasUnauthorized = this.devices.some(d => d.state === "unauthorized");
            if (hasUnauthorized) {
                this.headerDeviceLabel.textContent = "Device Unauthorized";
                this.headerStatusDot.className = "status-indicator-dot warning";
                this.badgeDeviceState.textContent = "Unauthorized";
                this.badgeDeviceState.className = "status-badge unauthorized";
                this.itemUsb.className = "status-item active";
                this.itemAdb.className = "status-item";
            } else {
                this.headerDeviceLabel.textContent = "No Device Connected";
                this.headerStatusDot.className = "status-indicator-dot";
                this.badgeDeviceState.textContent = "Disconnected";
                this.badgeDeviceState.className = "status-badge";
                this.itemUsb.className = "status-item";
                this.itemAdb.className = "status-item";
            }

            this.valModel.textContent = "--";
            this.valSerial.textContent = "--";
            this.valAndroid.textContent = "--";
            this.valResolution.textContent = "--";
            this.valBattery.textContent = "--";

            this.screenStandby.style.display = "flex";
            document.getElementById("standbyTitle").textContent = "No Android Device Active";
            document.getElementById("standbyDesc").textContent = "Connect phone via USB and enable USB debugging to begin.";
        }

        // Mirroring status
        if (this.isMirroring) {
            this.itemScrcpy.className = "status-item active";
            this.btnStart.disabled = true;
            this.btnStop.disabled = false;
        } else {
            this.itemScrcpy.className = "status-item";
            this.btnStart.disabled = !active;
            this.btnStop.disabled = true;
        }

        // Show warnings / banner messages if any
        if (state.status_message && !active) {
            this.showAlert(state.status_message);
        } else {
            this.alertBanner.style.display = "none";
        }
    }

    showAlert(msg) {
        this.alertMessage.textContent = msg;
        this.alertBanner.style.display = "flex";
    }

    // ---------------- Actions ----------------

    async selectDevice(serial) {
        if (!serial) return;
        try {
            await fetch("/api/select_device", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ serial })
            });
            this.fetchStatus();
        } catch (err) {
            console.error(err);
        }
    }

    async startMirroring() {
        this.btnStart.disabled = true;
        try {
            const res = await fetch("/api/start_mirror", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ max_size: 1080, bit_rate: "8M" })
            });
            const data = await res.json();
            if (data.success) {
                this.isMirroring = true;
                this.refreshStreamImage();
            } else {
                this.showAlert(data.message || "Failed to start scrcpy.");
            }
            this.fetchStatus();
        } catch (err) {
            this.showAlert("Error starting mirror process.");
        }
    }

    async stopMirroring() {
        try {
            await fetch("/api/stop_mirror", { method: "POST" });
            this.isMirroring = false;
            this.fetchStatus();
        } catch (err) {
            console.error(err);
        }
    }

    refreshStreamImage() {
        this.liveStreamImg.src = "/video_feed?t=" + Date.now();
    }

    // ---------------- Mouse Input Translation ----------------

    getNormalizedCoords(e) {
        const rect = this.screenViewport.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;
        const y = (e.clientY - rect.top) / rect.height;
        return {
            x: Math.max(0, Math.min(1, x)),
            y: Math.max(0, Math.min(1, y)),
            px: e.clientX - rect.left,
            py: e.clientY - rect.top
        };
    }

    showTouchRipple(px, py) {
        this.touchRipple.style.left = `${px}px`;
        this.touchRipple.style.top = `${py}px`;
        this.touchRipple.classList.add("active");
        setTimeout(() => this.touchRipple.classList.remove("active"), 300);
    }

    handleMouseDown(e) {
        if (!this.selectedSerial) return;
        this.isMouseDown = true;
        this.hasMoved = false;
        const coords = this.getNormalizedCoords(e);
        this.startX = coords.x;
        this.startY = coords.y;
        this.startTime = Date.now();
        this.showTouchRipple(coords.px, coords.py);

        // Focus viewport so keyboard inputs are captured
        this.screenViewport.focus();
    }

    handleMouseMove(e) {
        if (!this.isMouseDown) return;
        const coords = this.getNormalizedCoords(e);
        const dist = Math.hypot(coords.x - this.startX, coords.y - this.startY);
        if (dist > 0.02) {
            this.hasMoved = true;
        }
    }

    async handleMouseUp(e) {
        if (!this.isMouseDown) return;
        this.isMouseDown = false;

        const coords = this.getNormalizedCoords(e);
        const elapsed = Date.now() - this.startTime;
        const dist = Math.hypot(coords.x - this.startX, coords.y - this.startY);

        if (dist < 0.02 && elapsed > 650) {
            // Long Press
            await this.postInput("/api/long_press", {
                x: this.startX,
                y: this.startY,
                duration_ms: elapsed
            });
        } else if (this.hasMoved || dist >= 0.02) {
            // Drag / Swipe
            await this.postInput("/api/swipe", {
                x1: this.startX,
                y1: this.startY,
                x2: coords.x,
                y2: coords.y,
                duration_ms: Math.max(150, Math.min(elapsed, 600))
            });
        } else {
            // Normal Tap
            await this.postInput("/api/tap", {
                x: this.startX,
                y: this.startY
            });
        }
    }

    async handleWheel(e) {
        e.preventDefault();
        if (!this.selectedSerial) return;

        const scrollUp = e.deltaY < 0;
        const x = 0.5;
        const y1 = scrollUp ? 0.35 : 0.65;
        const y2 = scrollUp ? 0.65 : 0.35;

        await this.postInput("/api/swipe", {
            x1: x,
            y1: y1,
            x2: x,
            y2: y2,
            duration_ms: 200
        });
    }

    // ---------------- Keyboard & Keyevents ----------------

    async handleKeyDown(e) {
        if (!this.selectedSerial) return;

        // Skip if typing in the form input
        if (document.activeElement === this.phoneTextInput) return;

        if (e.key === "Escape") {
            e.preventDefault();
            this.sendKeyEvent("BACK");
        } else if (e.key === "Enter") {
            e.preventDefault();
            this.sendKeyEvent("ENTER");
        } else if (e.key === "Backspace") {
            e.preventDefault();
            this.sendKeyEvent("DEL");
        } else if (e.key === "Tab") {
            e.preventDefault();
            this.sendKeyEvent("TAB");
        } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
            e.preventDefault();
            this.sendText(e.key);
        }
    }

    async sendKeyEvent(keyName) {
        await this.postInput("/api/keyevent", { key: keyName });
    }

    async sendText(text) {
        await this.postInput("/api/text", { text: text });
    }

    async postInput(endpoint, payload) {
        try {
            await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
        } catch (err) {
            console.error("Input send error:", err);
        }
    }
}

// Initialize on DOM Ready
document.addEventListener("DOMContentLoaded", () => {
    window.mirrorApp = new AndroidWebMirror();
});
