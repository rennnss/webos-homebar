// Exercise the shared QML opening handler with service and timer spies.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const source = fs.readFileSync(__dirname + '/../ui/Launcher.qml', 'utf8');
const host = fs.readFileSync(__dirname + '/../webos10/app/main.qml', 'utf8');
assert(!host.includes('home.loadInputs('), 'the panel owns input refresh');
const handler = source.match(/    function refreshHome\(\) \{[\s\S]*?\n    \}/)[0];
for (const cached of [false, true]) {
    const calls = [];
    const record = name => () => calls.push(name);
    const context = {
        applications: cached ? [{id:'example'}] : [],
        preloadInventory: {stop: record('cancel preload')},
        catalog: {callService: record('apps')},
        foregroundInfo: {callService: record('foreground')},
        loadInputs: record('inputs'),
        refreshCatalog: {restart: record('queue apps')},
        refreshExtras: {restart: record('queue extras')},
        refreshUpdates: {restart: record('queue updates')}
    };
    vm.runInNewContext(handler + '\nrefreshHome()', context);
    assert.deepStrictEqual(calls, ['cancel preload', 'foreground', 'inputs',
        cached ? 'queue apps' : 'apps', 'queue extras', 'queue updates']);
}
console.log('PASS cold and cached HOME refresh, single input scan');
