// Exercise the event bridge without opening a socket or connecting to Luna.
const assert = require('assert');
const EventEmitter = require('events');
const DeviceEvents = require('../webos10/helper/device-events');
const subs = [], responses = [];
const service = {
    subscribe(uri, params) {
        assert(params.subscribe);
        const sub = new EventEmitter();
        sub.cancel = () => { sub.cancelled = true; };
        subs.push(sub);
        return sub;
    }
};
const events = new DeviceEvents(service, (res, status, body) => {
    responses.push({status, body});
    res.emit('finish');
});
const first = new EventEmitter();
events.wait(first);
assert.strictEqual(subs.length,2);
for (const sub of subs) sub.emit('response',{payload:{returnValue:true}});
assert.deepStrictEqual(events.pending,{});
subs[0].emit('response',{payload:{returnValue:false}});
assert.deepStrictEqual(events.pending,{});
subs[0].emit('response',{payload:{devices:[]}});
subs[1].emit('response',{payload:{change:'added'}});
events.changed('foreground');
events.flush();
assert.deepStrictEqual(responses,[{status:200,body:{devices:true,apps:true,foreground:true}}]);
assert(events.idle);
const next = new EventEmitter();
events.wait(next);
assert.strictEqual(subs.length,2);
next.emit('close');
assert.strictEqual(events.waiters.size,0);
events.stop();
assert(subs.every(s=>s.cancelled));
subs[0].emit('response',{payload:{devices:[]}});
assert.deepStrictEqual(events.pending,{});
const fallback = new DeviceEvents({subscribe() { throw Error('unsupported'); }}, res=>res.emit('finish'));
fallback.wait(new EventEmitter());
fallback.flush();
fallback.stop();
console.log('PASS change hints, coalescing, cancellation, unsupported subscriptions and session cleanup');
