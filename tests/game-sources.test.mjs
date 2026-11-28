import test from 'node:test';
import assert from 'node:assert/strict';
import { createContextAdapter, parseIMO } from '../server/game-sources.mjs';
const html='<p>Number of confirmed incidents as at 27&nbsp;November&nbsp;2026: <strong>146</strong></p>';
test('official tally parser extracts only a dated aggregate and fails closed on format changes',()=>{
  assert.deepEqual(parseIMO(html),{asOf:'2026-11-27',confirmedIncidents:146});
  assert.deepEqual(parseIMO(html.replaceAll('&nbsp;','&#160;').replace('2026:','2026&#58;')),{asOf:'2026-11-27',confirmedIncidents:146});
  assert.throws(()=>parseIMO('unavailable'));
  assert.throws(()=>parseIMO(html.replace('27&nbsp;November','31&nbsp;November')));
});
test('source adapter caches, merges concurrent requests, and labels stale data on a failed refresh',async()=>{
  let time=Date.parse('2026-11-28T12:00:00Z'),calls=0,fail=false;
  const adapter=createContextAdapter({now:()=>time,ttl:1000,fetcher:async()=>{calls++;await Promise.resolve();if(fail)throw new Error('offline');return new Response(html);}});
  const [a,b]=await Promise.all([adapter(),adapter()]);assert.deepEqual(a,b);assert.equal(calls,1);assert.equal(a.status,'live');
  await adapter();assert.equal(calls,1);
  time+=1100;fail=true;const stale=await adapter();assert.equal(stale.status,'stale');assert.equal(stale.retrievedAt,a.retrievedAt);assert.equal(stale.confirmedIncidents,146);
});
test('unreachable or malformed feeds use an explicitly dated snapshot, never a fake live status',async()=>{
  const offline=createContextAdapter({fetcher:async()=>{throw new Error('offline');}});
  const snapshot=await offline();assert.equal(snapshot.status,'snapshot');assert.equal(snapshot.retrievedAt,null);assert.equal(snapshot.asOf,'2026-11-27');
  const malformed=createContextAdapter({fetcher:async()=>new Response('changed site')});assert.equal((await malformed()).status,'snapshot');
});
