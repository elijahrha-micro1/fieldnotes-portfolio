import { corridors, headlines, sectors } from './catalog.ts';
import type { GameId, SourceSnapshot, SpriteName } from './catalog.ts';
import { scenarios } from './scenarios.ts';

export type Unit = {id:string; label:string; kind:SpriteName; x:number; y:number; target:string; water:number; busy:number; task:string; role:string};
export type Site = {id:string; label:string; kind:SpriteName; x:number; y:number; value:number; verified:boolean; secured:boolean; distress:boolean};
export type LogEntry = {turn:number; text:string};
export type SeriesPoint = {turn:number; value:number};
export type GameState = {
  version:1; id:GameId; seed:number; initialSeed:number; turn:number; limit:number;
  status:'ready'|'playing'|'won'|'lost'; resources:Record<string,number>; units:Unit[]; sites:Site[];
  log:LogEntry[]; series:SeriesPoint[]; context:SourceSnapshot|null;
};
export type Action = {type:'start'|'advance'} | {type:'dispatch';unit:string;site:string;task?:string} |
  {type:'trade';sector:string;side:'buy'|'sell'} | {type:'influence';side:'veyra'|'morrow'|'peace'} |
  {type:'sail';route:string;security:boolean;crew:'standard'|'budget';destination:string};
const clamp = (n:number,min:number,max:number) => Math.max(min,Math.min(max,n));
const note = (s:GameState,text:string) => {s.log.unshift({turn:s.turn,text});s.log=s.log.slice(0,100);};
const random = (s:GameState) => {s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return s.seed/4294967296;};
const unit = (id:string,label:string,kind:SpriteName,x:number,y:number,role=''):Unit => ({id,label,kind,x,y,target:'',water:100,busy:0,task:'',role});
const site = (id:string,label:string,kind:SpriteName,x:number,y:number,value=0):Site => ({id,label,kind,x,y,value,verified:false,secured:false,distress:false});
export function createGame(id:GameId,seed=28112026,context:SourceSnapshot|null=null):GameState {
  const scenario=scenarios[id];
  const s:GameState={version:1,id,seed:seed>>>0,initialSeed:seed>>>0,turn:0,limit:scenario.turns,status:'ready',resources:{...scenario.resources},units:scenario.units.map(p=>unit(p.id,p.label,p.kind,p.x,p.y,p.role)),sites:scenario.sites.map(p=>({...site(p.id,p.label,p.kind,p.x,p.y,p.value),distress:Boolean(p.distress)})),log:[],series:[],context:id==='shipping'?context:null};
  if(id==='shipping')s.resources.surcharge=insuranceSurcharge(context);
  s.series=[{turn:0,value:chartValue(s)}];return s;
}
export function chartValue(s:GameState){return s.id==='market'?s.resources.equity:s.id==='air'?s.resources.burned:s.resources.cash;}
export function insuranceSurcharge(context:SourceSnapshot|null){return context?Math.min(400,Math.round(context.confirmedIncidents/10)*20):0;}
function revalue(s:GameState){s.resources.equity=Math.round(s.resources.cash+sectors.reduce((sum,p)=>sum+s.resources[`held_${p.id}`]*s.resources[`price_${p.id}`],0));}
function air(s:GameState,a:Action){
  if(a.type==='dispatch'){
    const u=s.units.find(u=>u.id===a.unit),p=s.sites.find(p=>p.id===a.site);
    if(!u||!p||p.secured||u.busy>0)return;
    if(p.kind==='fire'&&u.water<40){note(s,`${u.label}: refill required before another drop.`);return;}
    u.target=p.id;note(s,`${u.label} dispatched to ${p.label}.`);
  }
  if(a.type!=='advance')return;
  s.turn++;
  for(const u of s.units){
    if(u.busy>0){u.busy--;continue;}
    const p=s.sites.find(p=>p.id===u.target);if(!p)continue;
    const dx=p.x-u.x,dy=p.y-u.y,d=Math.hypot(dx,dy);
    if(d>26){u.x+=dx/d*26;u.y+=dy/d*26;continue;}
    u.x=p.x;u.y=p.y;u.target='';
    if(p.kind==='water'){u.water=100;u.busy=2;note(s,`${u.label} refilled; 2-second turnaround.`);}
    else if(!p.secured&&u.water>=40){u.water-=40;s.resources.drops++;s.resources.costs+=600;p.value=Math.max(0,p.value-48);note(s,`${u.label} dropped on ${p.label}.`);if(!p.value){p.secured=true;s.resources.contained++;note(s,`${p.label} contained.`);}}
  }
  for(let i=0;i<s.units.length;i++)for(let j=i+1;j<s.units.length;j++){
    const a=s.units[i],b=s.units[j];
    if(!a.busy&&!b.busy&&(a.target||b.target)&&Math.hypot(a.x-b.x,a.y-b.y)<18){a.busy=3;b.busy=3;s.resources.conflicts++;note(s,'Airspace conflict: both aircraft held for 3 seconds.');}
  }
  for(const p of s.sites.filter(p=>p.kind==='fire'&&!p.secured)){p.value=Math.min(100,p.value+1.1);s.resources.burned+=p.value/35;}
  s.resources.burned=Math.round(s.resources.burned*10)/10;
  if(s.resources.burned>=750)s.status='lost';else if(s.resources.contained===4)s.status='won';else if(s.turn>=s.limit)s.status='lost';
}
function market(s:GameState,a:Action){
  if(a.type==='trade'){
    if(!sectors.some(p=>p.id===a.sector))return;
    const key=`held_${a.sector}`,cost=5*s.resources[`price_${a.sector}`];
    if(a.side==='buy'&&s.resources.cash>=cost){s.resources.cash-=cost;s.resources[key]+=5;note(s,`Bought 5 ${a.sector} shares for $${cost}.`);}
    if(a.side==='sell'&&s.resources[key]>=5){s.resources.cash+=cost;s.resources[key]-=5;note(s,`Sold 5 ${a.sector} shares for $${cost}.`);}
    revalue(s);
  }
  if(a.type==='influence'&&s.resources.cash>=750){
    s.resources.cash-=750;s.resources.influence+=750;
    if(a.side==='peace'){s.resources.tension=clamp(s.resources.tension-14,0,100);note(s,'Negotiations funded: tension falls 14 points.');}
    else{const other=a.side==='veyra'?'morrow':'veyra';s.resources[a.side]=clamp(s.resources[a.side]+12,0,100);s.resources[other]=100-s.resources[a.side];s.resources.tension=clamp(s.resources.tension+7,0,100);note(s,`${a.side==='veyra'?'Veyra':'Morrow'} funded: influence +12, tension +7.`);}
    revalue(s);
  }
  if(a.type!=='advance')return;
  const news=headlines[s.resources.news];
  s.turn++;s.resources.tension=clamp(s.resources.tension+news.shift+Math.round(random(s)*12-6),0,100);
  const t=(s.resources.tension-45)/100;
  const effects=[t*.28+news.shift*.004,t*.18+news.shift*.003,-t*.22-news.shift*.003,-t*.2-news.shift*.004];
  sectors.forEach((p,i)=>{const key=`price_${p.id}`;s.resources[key]=Math.max(5,Math.round(s.resources[key]*(1+effects[i]+(random(s)-.5)*.12)));});
  note(s,`${news.title}. Markets repriced.`);s.resources.news=(s.resources.news+1)%headlines.length;revalue(s);
  if(s.turn>=s.limit)s.status=s.resources.equity>=15000?'won':'lost';
}
function shipping(s:GameState,a:Action){
  const r=s.resources,u=s.units[0];
  if(a.type==='sail'&&r.eta===0){
    const index=corridors.findIndex(p=>p.id===a.route),destination=s.sites.find(p=>p.id===a.destination&&p.id!=='origin');if(index<0||!destination)return;
    const route=corridors[index],bill=route.fee+r.surcharge+(a.security?900:0)+(a.crew==='budget'?300:650);
    if(r.cash<bill){note(s,'Insufficient cash for port fees, crew and insurance.');return;}
    r.cash-=bill;r.costs+=bill;r.eta=route.days;r.trip=route.days;r.route=index;r.security=Number(a.security);r.crew=Number(a.crew==='budget');r.damage=0;r.departed=s.turn;
    u.x=90;u.y=155;u.target=destination.id;note(s,`Dispatched via ${route.name}; upfront cost $${bill}.`);
  }
  if(a.type!=='advance')return;
  s.turn++;
  if(r.eta>0){
    const route=corridors[r.route],risk=Math.max(.03,route.risk-(r.security?.12:0)+(r.crew?.06:0));
    const roll=random(s);r.cash-=250;r.costs+=250;
    if(roll<risk){r.delay++;r.damage+=r.security?150:450;r.cash-=r.security?150:450;r.costs+=r.security?150:450;note(s,route.event);}
    else{r.eta--;const p=s.sites.find(p=>p.id===u.target)!;const step=1/r.trip;u.x+= (p.x-90)*step;u.y+=(p.y-155)*step;}
    if(r.eta===0){r.cash+=route.pay;r.revenue+=route.pay;r.deliveries++;note(s,`Cargo delivered: $${route.pay} revenue. Ship repositioned to loading terminal.`);u.x=90;u.y=155;u.target='';}
  }else{r.cash-=100;r.costs+=100;note(s,'Ship idle: $100 berth charge.');}
  if(r.cash<=0){r.cash=0;s.status='lost';}else if(s.turn>=s.limit)s.status=r.deliveries>=3&&r.cash>12000?'won':'lost';
}
export function fieldCost(s:GameState,unitId:string,siteId:string,task:string){
  const u=s.units.find(u=>u.id===unitId),p=s.sites.find(p=>p.id===siteId);if(!u||!p)return null;
  const travel=Math.ceil(Math.hypot(u.x-p.x,u.y-p.y)/160);
  const work=task==='survey'?(u.role==='scout'?1:2):task==='protect'?(u.role==='ranger'?1:2):2;
  return {days:travel+work,cost:travel*180+({survey:450,protect:900,rescue:1400}[task]??0)};
}
function wildlife(s:GameState,a:Action){
  const r=s.resources;
  if(a.type==='dispatch'){
    const u=s.units.find(u=>u.id===a.unit),p=s.sites.find(p=>p.id===a.site),task=a.task||'';
    if(!u||!p||u.busy||!['survey','protect','rescue'].includes(task)||p.secured||p.value>=100||s.units.some(t=>t.target===p.id&&t.busy))return;
    if(task==='survey'&&p.verified)return;
    if(task!=='survey'&&!p.verified){note(s,'Survey this site before committing a protection or rescue team.');return;}
    if(task==='rescue'&&!p.distress){note(s,'No rescue case verified at this site.');return;}
    const estimate=fieldCost(s,u.id,p.id,task)!;if(r.cash<estimate.cost){note(s,'Assignment exceeds the remaining grant.');return;}
    r.cash-=estimate.cost;r.costs+=estimate.cost;u.busy=estimate.days;u.target=p.id;u.task=task;note(s,`${u.label}: ${task} at ${p.label}, ${u.busy} days, $${estimate.cost}.`);
  }
  if(a.type!=='advance')return;
  s.turn++;r.cash-=150;r.costs+=150;
  for(const u of s.units){if(!u.busy)continue;u.busy--;if(!u.busy){const p=s.sites.find(p=>p.id===u.target)!;u.x=p.x;u.y=p.y;
    if(p.value>=100){note(s,`${p.label}: habitat lost before the team arrived.`);}
    else if(u.task==='survey'){p.verified=true;r.surveyed++;note(s,`${p.label} verified${p.distress?'; distressed animal located':''}.`);}
    else{p.secured=true;r.secured++;if(u.task==='rescue')r.rescued++;note(s,`${p.label} ${u.task==='rescue'?'rescue completed':'secured'}.`);}
    u.target='';u.task='';}}
  for(const p of s.sites){if(!p.secured&&p.value<100){p.value=Math.min(100,p.value+3+random(s)*3);if(p.value>=100){r.losses++;note(s,`${p.label}: habitat lost.`);}}}
  if(r.cash<0){r.cash=0;s.status='lost';}else if(r.surveyed>=4&&r.secured>=3)s.status='won';else if(s.turn>=s.limit)s.status='lost';
}
export function reduceGame(state:GameState,action:Action):GameState {
  if(action.type==='start'){if(state.status!=='ready')return state;return {...state,status:'playing',log:[{turn:0,text:'Scenario started. All playable operations are fictional.'}]};}
  if(state.status!=='playing')return state;
  const s=structuredClone(state);
  ({air,market,shipping,wildlife}[s.id])(s,action);
  if(action.type==='advance')s.series.push({turn:s.turn,value:chartValue(s)});
  if(s.status!=='playing')note(s,s.status==='won'?'Objective achieved. After-action report available.':'Scenario ended below objective. Review the resource ledger.');
  return s;
}
export function afterAction(s:GameState){
  return {schema:'fieldnotes.after-action.v1',game:s.id,seed:s.initialSeed,status:s.status,turn:s.turn,limit:s.limit,metrics:s.resources,timeseries:s.series,events:[...s.log].reverse(),source:s.context,simulation:true,exportedAt:new Date().toISOString()};
}
