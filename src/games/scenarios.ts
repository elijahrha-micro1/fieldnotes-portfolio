import type { GameId, SpriteName } from './catalog.ts';

// Scenario data is independent of the renderer and rules. Adapters can produce this same contract.
export type Scenario = {
  id:string; version:1; turns:number; resources:Record<string,number>;
  units:{id:string;label:string;kind:SpriteName;x:number;y:number;role?:string}[];
  sites:{id:string;label:string;kind:SpriteName;x:number;y:number;value?:number;distress?:boolean}[];
  provenance:{kind:'fictional';description:string};
};
export const scenarios:Record<GameId,Scenario> = {
  air:{id:'western-ridge-v1',version:1,turns:90,resources:{contained:0,drops:0,burned:0,conflicts:0,costs:0},
    units:[{id:'t1',label:'Tanker 01',kind:'plane',x:70,y:224},{id:'t2',label:'Tanker 02',kind:'plane',x:110,y:260},{id:'t3',label:'Tanker 03',kind:'plane',x:180,y:240}],
    sites:[{id:'lake',label:'Refill lake',kind:'water',x:70,y:80},{id:'f1',label:'Ridge fire',kind:'fire',x:240,y:85,value:76},{id:'f2',label:'Creek fire',kind:'fire',x:360,y:170,value:63},{id:'f3',label:'Valley fire',kind:'fire',x:510,y:95,value:70},{id:'f4',label:'East fire',kind:'fire',x:540,y:250,value:58}],
    provenance:{kind:'fictional',description:'Invented western forest incident. No live fire locations or aviation orders.'}},
  market:{id:'veyra-morrow-v1',version:1,turns:12,resources:{cash:10000,equity:10000,tension:40,influence:0,veyra:50,morrow:50,news:0,price_steel:100,held_steel:0,price_energy:80,held_energy:0,price_freight:60,held_freight:0,price_rebuild:50,held_rebuild:0},units:[],
    sites:[{id:'veyra',label:'Veyra',kind:'flag',x:200,y:120},{id:'morrow',label:'Morrow',kind:'flag',x:450,y:180}],
    provenance:{kind:'fictional',description:'Invented countries and fictional equity market.'}},
  shipping:{id:'schematic-gulf-v1',version:1,turns:18,resources:{cash:12000,deliveries:0,delay:0,costs:0,eta:0,revenue:0,route:-1,security:0,crew:0,damage:0,departed:0,trip:0,surcharge:0},
    units:[{id:'ship',label:'MV Fieldnotes',kind:'ship',x:90,y:155}],
    sites:[{id:'origin',label:'Loading terminal',kind:'port',x:90,y:155},{id:'east',label:'East haven',kind:'port',x:535,y:90},{id:'south',label:'South haven',kind:'port',x:490,y:255}],
    provenance:{kind:'fictional',description:'Abstract port network. Official incident totals may inform a toy insurance fee; all navigational geometry, costs and hazards are fictional.'}},
  wildlife:{id:'cloud-forest-v1',version:1,turns:12,resources:{cash:10000,surveyed:0,secured:0,rescued:0,costs:0,losses:0},
    units:[{id:'scout',label:'Survey team',kind:'team',x:70,y:255,role:'scout'},{id:'ranger',label:'Ranger team',kind:'team',x:100,y:255,role:'ranger'}],
    sites:[{id:'h1',label:'Cloud forest',kind:'animal',x:170,y:70,value:24},{id:'h2',label:'River bend',kind:'animal',x:315,y:210,value:33,distress:true},{id:'h3',label:'High meadow',kind:'animal',x:450,y:70,value:20},{id:'h4',label:'East ridge',kind:'animal',x:555,y:185,value:37,distress:true},{id:'h5',label:'Wetland',kind:'animal',x:220,y:295,value:30}],
    provenance:{kind:'fictional',description:'Invented habitats and grant mission. Rescue represents an authorized veterinary operation.'}},
};
