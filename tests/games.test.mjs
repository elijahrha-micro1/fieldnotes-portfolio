import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, reduceGame, afterAction, insuranceSurcharge, fieldCost } from '../src/games/engine.ts';
import { games } from '../src/games/catalog.ts';
import { scenarios } from '../src/games/scenarios.ts';
import { readFileSync } from 'node:fs';

const start=(id,seed=28112026,source=null)=>reduceGame(createGame(id,seed,source),{type:'start'});
test('every extension uses two learning sources already scheduled by its build day',()=>{
  const plan=JSON.parse(readFileSync(new URL('../data/challenge.json',import.meta.url)));
  for(const game of games){
    assert.equal(new Set(game.courses).size,2);
    for(const id of game.courses){const course=plan.courses.find(c=>c.id===id);assert.ok(course?.plannedFinish<=game.day,`${game.title}: ${id} must be completed first`);}
    assert.equal(scenarios[game.id].provenance.kind,'fictional');
  }
});
test('aircraft consume water, require refills, and can contain the incident within the shift',()=>{
  let s=start('air');const untouched=structuredClone(s);
  const first=reduceGame(s,{type:'dispatch',unit:'t1',site:'f1'});
  assert.deepEqual(s,untouched,'rules must not mutate prior snapshots');
  s=first;
  for(let t=0;t<90&&s.status==='playing';t++){
    const uncontained=s.sites.filter(p=>p.kind==='fire'&&!p.secured);
    for(let i=0;i<s.units.length;i++){
      const u=s.units[i];if(u.target||u.busy)continue;
      s=reduceGame(s,{type:'dispatch',unit:u.id,site:u.water<40?'lake':uncontained[i%Math.max(1,uncontained.length)]?.id||'lake'});
    }
    s=reduceGame(s,{type:'advance'});
  }
  assert.equal(s.status,'won');assert.equal(s.resources.contained,4);assert.ok(s.resources.drops>=8);
  assert.ok(s.units.every(u=>u.water>=0&&u.water<=100));
  assert.ok(s.log.some(e=>e.text.includes('refilled')));
  assert.deepEqual(reduceGame(s,{type:'advance'}),s,'ended runs cannot continue');
});
test('unattended fires fail; deterministic seeds reproduce market outcomes',()=>{
  let fire=start('air');while(fire.status==='playing')fire=reduceGame(fire,{type:'advance'});
  assert.equal(fire.status,'lost');assert.equal(fire.resources.contained,0);
  const run=()=>{let s=start('market',42);for(let i=0;i<12;i++)s=reduceGame(s,{type:'advance'});return s;};
  assert.deepEqual(run(),run());assert.equal(run().turn,12);assert.notEqual(run().status,'playing');
});
test('market transactions conserve equity and cannot overspend or sell unowned shares',()=>{
  let s=start('market');s=reduceGame(s,{type:'trade',sector:'steel',side:'sell'});assert.equal(s.resources.cash,10000);
  s=reduceGame(s,{type:'trade',sector:'steel',side:'buy'});assert.equal(s.resources.cash,9500);assert.equal(s.resources.held_steel,5);assert.equal(s.resources.equity,10000);
  s=reduceGame(s,{type:'influence',side:'veyra'});assert.equal(s.resources.equity,9250);assert.equal(s.resources.veyra,62);assert.equal(s.resources.morrow,38);assert.equal(s.resources.tension,47);
  for(let i=0;i<100;i++)s=reduceGame(s,{type:'trade',sector:'steel',side:'buy'});
  assert.ok(s.resources.cash>=0);assert.equal(s.resources.cash+s.resources.held_steel*s.resources.price_steel,s.resources.equity);
});
test('shipping locks the source snapshot and balances revenue against all operating costs',()=>{
  const source={id:'test',label:'Test official tally',url:'https://example.org',asOf:'2026-11-27',retrievedAt:null,checkedAt:'2026-11-28T00:00:00Z',status:'snapshot',confirmedIncidents:146};
  assert.equal(insuranceSurcharge(source),300);
  let s=start('shipping',42,source);
  for(let i=0;i<18&&s.status==='playing';i++){
    if(!s.resources.eta&&s.turn<=12)s=reduceGame(s,{type:'sail',route:'strait',security:true,crew:'standard',destination:'east'});
    const before=s.resources.cash;
    s=reduceGame(s,{type:'advance'});
    assert.ok(s.resources.cash>=0);assert.ok(s.resources.costs>0);assert.ok(before>=0);
  }
  assert.ok(s.resources.deliveries>=3);assert.equal(s.status,'won');
  assert.equal(s.resources.cash,12000+s.resources.revenue-s.resources.costs);
  assert.deepEqual(s.context,source);assert.equal(afterAction(s).simulation,true);
  let idle=start('shipping');for(let i=0;i<18;i++)idle=reduceGame(idle,{type:'advance'});assert.equal(idle.status,'lost');assert.equal(idle.resources.deliveries,0);
});
test('conservation requires verified sites, prevents double booking, and completes affordable missions',()=>{
  let s=start('wildlife',42);
  const invalid=reduceGame(s,{type:'dispatch',unit:'ranger',site:'h1',task:'protect'});
  assert.equal(invalid.resources.cash,10000);assert.equal(invalid.resources.secured,0);
  const cost=fieldCost(s,'scout','h1','survey');assert.ok(cost.days>=2);
  s=reduceGame(s,{type:'dispatch',unit:'scout',site:'h1',task:'survey'});
  const booked=reduceGame(s,{type:'dispatch',unit:'ranger',site:'h1',task:'survey'});assert.equal(booked.resources.cash,s.resources.cash);
  const busy=reduceGame(s,{type:'dispatch',unit:'scout',site:'h2',task:'survey'});assert.equal(busy.resources.cash,s.resources.cash);
  // Scouts expand coverage while rangers secure verified sites. Both can survey when required.
  for(let day=0;day<12&&s.status==='playing';day++){
    for(const id of ['scout','ranger']){
      const u=s.units.find(u=>u.id===id);if(u.busy)continue;
      const available=s.sites.filter(p=>!p.secured&&p.value<100&&!s.units.some(u=>u.busy&&u.target===p.id));
      available.sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y));
      const target=id==='scout'&&s.resources.surveyed<4?(available.find(p=>!p.verified)||available.find(p=>p.verified)):(available.find(p=>p.verified)||available.find(p=>!p.verified));
      if(target)s=reduceGame(s,{type:'dispatch',unit:id,site:target.id,task:target.verified?'protect':'survey'});
    }
    s=reduceGame(s,{type:'advance'});
  }
  assert.equal(s.status,'won');assert.ok(s.resources.surveyed>=4);assert.ok(s.resources.secured>=3);assert.ok(s.resources.cash>=0);
  assert.equal(s.resources.cash,10000-s.resources.costs);
});
