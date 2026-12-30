// Native HOME only. An initial Active is also sent after helper restarts,
// installations and app updates. Only an observed standby arms a wake.
'use strict';

class PowerHome {
    constructor({ownsHome, launch, log, now = Date.now, later = setTimeout, cancel = clearTimeout}) {
        this.ownsHome = ownsHome;
        this.launch = launch;
        this.log = log;
        this.now = now;
        this.later = later;
        this.cancel = cancel;
        this.asleep = false;
        this.pending = null;
        this.until = 0;
    }

    observe(state) {
        if (['Active Standby', 'Suspend', 'Power Off'].indexOf(state) >= 0) {
            this.dismiss();
            this.asleep = this.ownsHome();
            if (this.asleep) this.log('native standby: ' + state);
            return;
        }
        if (state !== 'Active' || !this.asleep) return;
        this.asleep = false;
        if (!this.ownsHome()) return;
        // Let SAM finish restoring the card. The launch is a request for a
        // particular view, never a simulated HOME press or repeated toggle.
        this.until = this.now() + 6000;
        this.log('native wake: waiting for the restored card');
        this.pending = this.later(() => {
            this.pending = null;
            if (this.asleep || !this.ownsHome()) return;
            this.launch();
        }, 1200);
    }

    suppressReturn() {
        return this.asleep || this.pending !== null || this.now() < this.until;
    }

    dismiss() {
        if (this.pending !== null) this.cancel(this.pending);
        this.pending = null;
        this.until = 0;
    }
}
module.exports = PowerHome;
