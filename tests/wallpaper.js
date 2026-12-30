// Exercise the panel's actual menu and saved settings without a Qt runtime.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const source = fs.readFileSync(__dirname + '/../ui/Launcher.qml', 'utf8');
function extract(name) {
    const start = source.indexOf('    function ' + name + '(');
    assert(start >= 0);
    return source.slice(start, source.indexOf('\n    }', start) + 6);
}
const context = {
    Strings: {languages: []}, Themes: {ids: []}, t: key => key,
    DeviceIcons: {assignments: () => ({}), tvIcon: () => ({id: ''})},
    sourceOrderFor: () => [], homeActionOrderFor: () => [], memoryOptimizerAvailable: false
};
vm.runInNewContext(['homePressed', 'wallpaperPresets', 'optionsFor', 'validSettings', 'setSetting', 'saveSettings'].map(extract).join('\n'), context);
const options = context.optionsFor('wallpaper');
assert.deepStrictEqual(Array.from(options, option => option.id), ['off', 'farm', 'deserts', 'moraine', 'iceland', 'newyork', 'tokyo', 'carina', 'quintet', 'image', 'video']);
let saved;
context.save = (value, key) => {
    assert.strictEqual(key, 'settings');
    saved = JSON.stringify(value);
};
context.settings = context.validSettings({});
assert.strictEqual(context.settings.wallpaper, 'farm');
let closes = 0;
Object.assign(context, {fallbackWallpaper: false, wallpaperHome: false, page: 'apps', appStep: '', buttonStep: '',
    closeHome: () => { closes++; },
    forceActiveFocus() {} });
context.homePressed();
assert.strictEqual(context.wallpaperHome, true);
assert.strictEqual(context.page, 'home');
assert.strictEqual(closes, 0);
context.homePressed();
assert.strictEqual(context.wallpaperHome, false);
for (let i = 0; i < 10; i++) {
    context.homePressed();
    assert.strictEqual(context.wallpaperHome, i % 2 === 0);
}
assert.strictEqual(closes, 0);
context.wallpaperHome = false;
context.settings = context.validSettings({wallpaper: 'off'});
context.homePressed();
assert.strictEqual(closes, 0);
assert.strictEqual(context.wallpaperHome, false);
assert(!source.includes('closeHome("pointer")'));
assert(!source.includes('inactivityTimer'));
assert.strictEqual(context.validSettings({wallpaper: 'unknown'}).wallpaper, 'off');
for (const id of [...context.wallpaperPresets(), 'farm-morning.processed', 'deserts-processed']) {
    const jpeg = fs.readFileSync(__dirname + '/../ui/wallpapers/' + id + '.jpg');
    // Baseline JPEG frame header stores height then width after the precision byte.
    const frame = jpeg.indexOf(Buffer.from([0xff, 0xc0]));
    assert(frame > 0, id);
    assert.strictEqual(jpeg.readUInt16BE(frame + 5), 2160, id);
    assert.strictEqual(jpeg.readUInt16BE(frame + 7), 3840, id);
}
for (const mode of ['farm', 'deserts', ...context.wallpaperPresets(), 'image', 'video', 'off']) {
    context.setSetting('wallpaper', mode);
    context.settings = context.validSettings(JSON.parse(saved));
    assert.strictEqual(context.settings.wallpaper, mode);
}
console.log('PASS wallpaper options, defaults and persistence');
