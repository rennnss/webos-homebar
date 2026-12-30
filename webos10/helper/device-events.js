// Change hints only. The panel asks for complete snapshots so partial events
// (or a rejected subscription on an older TV) cannot look like removals.
'use strict';

class DeviceEvents {
    constructor(service, send) {
        this.service = service;
        this.send = send;
        this.waiters = new Set();
        this.pending = {};
        this.subscriptions = [];
        this.listening = false;
    }

    start() {
        this.listening = true;
        const watch = (key, uri, params) => {
            try {
                const sub = this.service.subscribe('luna://' + uri, Object.assign({subscribe: true}, params));
                this.subscriptions.push(sub);
                let initial = true;
                sub.on('response', m => {
                    if (this.subscriptions.indexOf(sub) < 0 || !m.payload || m.payload.returnValue === false) return;
                    // The opening scan already covers the initial inventory.
                    if (!initial) this.changed(key);
                    initial = false;
                });
            } catch (e) { /* Only one-shot reads supported. */ }
        };
        watch('devices', 'com.webos.service.attachedstoragemanager/listDevices', {deviceType: ['usb']});
        watch('apps', 'com.webos.applicationManager/listLaunchPoints', {});
    }

    changed(key) {
        if (!this.listening) return;
        this.pending[key] = true;
        if (!this.flushTimer) this.flushTimer = setTimeout(() => this.flush(), 150);
    }

    wait(res) {
        if (this.waiters.size >= 2) return this.send(res, 429, {ok: false});
        clearTimeout(this.idle);
        this.waiters.add(res);
        const timer = setTimeout(() => this.flush(), 12000);
        const release = () => {
            res.removeListener('finish', release);
            res.removeListener('close', release);
            clearTimeout(timer);
            this.waiters.delete(res);
            // Leave time for the next long poll, then release every listener.
            if (!this.waiters.size) {
                clearTimeout(this.idle);
                this.idle = setTimeout(() => this.stop(), 1200);
            }
        };
        res.once('finish', release);
        res.once('close', release);
        if (!this.listening) this.start();
        if (Object.keys(this.pending).length && !this.flushTimer) this.flush();
    }

    flush() {
        clearTimeout(this.flushTimer);
        this.flushTimer = null;
        if (!this.waiters.size) return;
        const hints = this.pending;
        this.pending = {};
        for (const res of this.waiters) {
            this.waiters.delete(res);
            this.send(res, 200, hints);
        }
    }

    stop() {
        clearTimeout(this.idle);
        clearTimeout(this.flushTimer);
        this.flushTimer = null;
        this.listening = false;
        this.pending = {};
        for (const sub of this.subscriptions.splice(0)) {
            try { sub.cancel(); } catch (e) { /* already ended */ }
        }
    }
}
module.exports = DeviceEvents;
