'use strict';
const assert = require('assert'), fs = require('fs'), vm = require('vm');
const PowerHome = require('../webos10/helper/power-home');
const {AfterExit} = require('../webos10/helper/after-exit');
let native = true, now = 0, pending = null, starts = 0;
const power = new PowerHome({
    ownsHome: () => native, launch: () => ++starts, log: () => {}, now: () => now,
    later: (fn,ms) => { assert.strictEqual(ms,1200); pending = fn; return fn; },
    cancel: fn => { if (pending === fn) pending = null; }
});
function run() { const fn = pending; pending = null; if (fn) fn(); }
for (const state of ['Active','Active','Screen Saver','Active','Screen Off','Active']) power.observe(state);
assert(!pending && !power.suppressReturn(), 'startup and screensaver are not wake events');
power.observe('Active Standby');
power.observe('Suspend');
assert(power.suppressReturn());
power.observe('Active');
power.observe('Active');
run();
assert.strictEqual(starts,1);
assert(power.suppressReturn());
now += 7000;
assert(!power.suppressReturn());
power.observe('Power Off'); power.observe('Active'); power.dismiss(); run();
assert.strictEqual(starts,1,'BACK cancels pending wake');
power.observe('Suspend'); power.observe('Active'); native = false; run();
assert.strictEqual(starts,1,'do not take another launcher’s HOME');
power.observe('Suspend'); power.observe('Active'); run();
assert.strictEqual(starts,1,'overlay excluded');
native=true;
power.observe('Suspend'); power.observe('Active'); power.observe('Active Standby'); run();
assert.strictEqual(starts,1,'returned to standby before launch');

// Exercise the helper's actual foreground wiring during transitions.
const service = fs.readFileSync(__dirname + '/../webos10/helper/service.js','utf8');
const foreground = service.slice(service.indexOf('function onForeground(payload)'),service.indexOf('let preloadSoon'));
const targets=[];
const returner = new AfterExit({nativeHome:()=>true,lastInput:'com.webos.app.livetv',launch:id=>targets.push(id)});
const ctx={powerHome:power,returner,cardOf:r=>r.card,deviceEvents:{changed(){}},note(){},
    frontState:'free', foregroundSafe:()=>true,clearTimeout(){},setTimeout(){},preloadSoon:null};
vm.runInNewContext(foreground,ctx);
const card = id => ctx.onForeground({card:id,foregroundAppInfo:[{appId:id}]});
card('youtube'); card(''); power.observe('Active'); run(); card('netflix'); card('');
assert.deepStrictEqual(targets,[],'no Live TV during suspend or wake');
now+=7000;
card('netflix'); card('');
assert.deepStrictEqual(targets,['com.webos.app.livetv'],'normal after-exit preference restored');

// Startup and relaunch both request the wallpaper explicitly. No HOME key synthesis.
const qml = fs.readFileSync(__dirname + '/../webos10/app/main.qml','utf8');
const handler = qml.match(/    function showPowerHome\(p\) \{[\s\S]*?\n    \}/)[0];
let shows=0,wallpapers=0;
const win={nativeHome:true,lastWakeId:'',backFallback:{stop(){}},note(){},
    show(){shows++;},home:{showWallpaperHome(){wallpapers++;}}};
vm.runInNewContext(handler,win);
assert(!win.showPowerHome({})); assert(!win.showPowerHome({preload:true}));
for (const id of ['boot','boot','wake1','wake1','wake2'])
    assert(win.showPowerHome({wallpaperStart:true,wakeId:id}));
assert.strictEqual(shows,3); assert.strictEqual(wallpapers,3);
win.nativeHome=false;
assert(!win.showPowerHome({wallpaperStart:true,wakeId:'wake3'}));
console.log('PASS native standby, duplicate events, screensaver, BACK, ownership, Live TV suppression and normal returns');
