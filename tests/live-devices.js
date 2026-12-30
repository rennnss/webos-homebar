// Run the actual panel functions with synchronous property bindings and fake
// service replies. No TV, timers, local HTTP server or external apps required.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const source = fs.readFileSync(__dirname + '/../ui/Launcher.qml', 'utf8');
const timer = () => ({running: false, restart() { this.running = true; }, stop() { this.running = false; }});
const ctx = {
    foreground: true, monitoring: true, scans: {}, deviceBaseline: {}, missingDevices: {},
    verifyDisconnect: timer(), noticeExpiry: timer(), holdTimer: timer(), okRelease: timer(),
    settings: {wallpaper: 'deserts'}, wallpaperHome: false, fallbackWallpaper: false,
    appStep: '', appTarget: null, buttonStep: '', nowId: '', nowTitle: '', inputFocusPending: false,
    valueKey: '', pane: 0, page: 'home', selected: 0, inventoryRevision: 0,
    editIndex: -1, editSourceIndex: -1, editActionIndex: -1, editInputIcon: false,
    okHeld: false, discardOk: false, pendingRemoval: '', deviceNotice: '',
    applications: [], allInputs: [], usbDrives: [], homeActions: [{action: 'system'}],
    get allSources() {return this.allInputs.concat(this.usbDrives);},
    get apps() {return this.applications;},
    get actionStart() {return this.allSources.length;},
    itemAt(i) {return ctx.page === 'apps' ? ctx.apps[i] : ctx.allSources[i] || ctx.homeActions[0];},
    sourceAt(i) {return i < ctx.allSources.length ? i : -1;},
    closeAppMenu() {ctx.appStep = ''; ctx.appTarget = null;},
    forceActiveFocus() {}, t: k => k, Strings: {format: (k, p) => k + ' ' + p.device},
    inputTexts: d => ({primary: d.name || d.title}), focusCurrentInput() {}
};
function extract(name) {
    const start = source.indexOf('    function ' + name + '(');
    assert(start >= 0, name);
    const end = source.indexOf('\n', start);
    if (source.slice(start, end).endsWith('}')) return source.slice(start, end);
    return source.slice(start, source.indexOf('\n    }', start) + 6);
}
vm.createContext(ctx);
vm.runInContext(['scan','cancelScan','clearScans','deviceMessage','same','inputsFrom','usbFrom',
    'receiveDevices','inventoryKey','savePosition','restorePosition','cancelInventoryPress',
    'showWallpaperHome','replaceApplications','appById','describe',
    'updateForeground','homePressed'].map(extract).join('\n'),ctx);
const mode = () => vm.runInContext('(function() ' + source.match(/property string wallpaperMode: (\{[\s\S]*?\n    \})/)[1] + ')()', ctx);
const hdmi = (port, plugged, name) => ({appId: 'com.webos.app.hdmi' + port, port, hdmiPlugIn: plugged,
    subList: name ? [{id:'SIMPLINK',osdName:name}] : []});
const usb = id => ({deviceType:'usb', deviceId:id, deviceName:id, portNum:1});
const inputs = (...devices) => ctx.receiveDevices('inputs', {devices});
const drives = (...devices) => ctx.receiveDevices('usb', {devices});
inputs(hdmi(1,false),hdmi(2,true)); drives(usb('A'));
assert.strictEqual(ctx.deviceNotice,'');
ctx.selected = 2;
inputs(hdmi(1,true),hdmi(2,true));
assert(ctx.deviceNotice.includes('connected HDMI 1'));
inputs(hdmi(1,true,'Console'),hdmi(2,true));
assert.strictEqual(ctx.allInputs[0].name,'Console');
assert.strictEqual(ctx.wallpaperHome,false);
drives(usb('B'),usb('A'));
assert.strictEqual(ctx.selected,3,'focus follows A by identity');
ctx.receiveDevices('usb',{returnValue:false,devices:[]});
ctx.receiveDevices('usb',{}); drives(null); inputs();
assert.strictEqual(ctx.usbDrives.length,2);
drives(); assert(ctx.verifyDisconnect.running); drives(usb('B'),usb('A'));
assert.strictEqual(ctx.wallpaperHome,false,'temporary disappearance');
ctx.okHeld=true; ctx.editSourceIndex=3; ctx.editInputIcon=true;
drives(usb('B')); drives(usb('B'));
assert.strictEqual(mode(),'deserts');
assert(ctx.discardOk && !ctx.okHeld && ctx.editSourceIndex === -1 && !ctx.editInputIcon);
assert(ctx.deviceNotice.includes('disconnected USB'));
ctx.homePressed(); assert.strictEqual(mode(),'off');
ctx.page='settings'; ctx.settings.wallpaper='off';
for (let i=0;i<2;i++) inputs(hdmi(1,false,'Console'),hdmi(2,true));
assert.strictEqual(ctx.page,'home'); assert.strictEqual(mode(),'farm');
assert.strictEqual(ctx.settings.wallpaper,'off');
ctx.homePressed(); assert.strictEqual(mode(),'off');
ctx.clearScans(); ctx.monitoring=false; drives();
ctx.monitoring=true; inputs(hdmi(1,false),hdmi(2,false)); drives();
assert.strictEqual(ctx.deviceNotice,''); assert.strictEqual(mode(),'off','no hidden fallback');
ctx.page='apps'; ctx.selected=0; ctx.applications=[{id:'a'},{id:'b'}];
ctx.replaceApplications([{id:'b'},{id:'a'}]); assert.strictEqual(ctx.selected,1);
ctx.appTarget={id:'a'}; ctx.appStep='confirm'; ctx.okRelease.running=true;
ctx.replaceApplications([{id:'b'}]); assert.strictEqual(ctx.selected,0);
assert(!ctx.okRelease.running && !ctx.appStep);
ctx.updateForeground({foregroundAppInfo:[{appId:'org.rawin.launcher'},{appId:'b'}]});
assert.strictEqual(ctx.nowId,'b');
let reply, starts=0, accepted=0;
const start = done => { ++starts; reply=done; };
ctx.scan('usb',start,()=>++accepted); ctx.scan('usb',start,()=>++accepted);
assert.strictEqual(starts,1);
const stale=reply; ctx.clearScans(); ctx.scan('usb',start,()=>++accepted);
stale({}); reply({}); assert.strictEqual(accepted,1);
console.log('PASS hot-plug, identity, removal confirmation, hidden sessions, wallpaper fallback, stale replies and input safety');
