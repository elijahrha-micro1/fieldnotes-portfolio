export type GameId = 'air' | 'market' | 'shipping' | 'wildlife';
export type SpriteName = 'plane' | 'fire' | 'water' | 'ship' | 'port' | 'team' | 'animal' | 'tree' | 'base' | 'factory' | 'coin' | 'flag';
export type SourceSnapshot = {
  id: string; label: string; url: string; asOf: string; retrievedAt: string | null;
  checkedAt: string; status: 'live' | 'stale' | 'snapshot'; confirmedIncidents: number;
};
export type GameDefinition = {
  id: GameId; title: string; subtitle: string; color: string; sprite: SpriteName;
  day: number; courses: [string, string]; application: string; objective: string;
  instructions: string[]; metrics: {key: string; label: string; money?: boolean}[];
};
export const games: GameDefinition[] = [
  {id:'air',title:'Drop Zone',subtitle:'Wildfire air dispatch',color:'#dd672f',sprite:'plane',day:20,courses:['C31','C35'],
    application:'Apply incident resource coordination and logistics accounting to aircraft availability and refill cycles.',
    objective:'Contain all four fires before the 90-second shift ends. Keep burned area below 750 simulated units.',
    instructions:['Select an aircraft, then a fire or the refill lake. Aircraft travel to the selected target; drops and refills happen on arrival.','Aircraft hold after a drop. Redirect them to the lake before their tank runs dry. Crossing within 18 map units causes an airspace conflict and a 3-second hold.','Use Pause to plan, or Advance 1s to play entirely by turns. All distances and fire behavior are fictional.'],
    metrics:[{key:'contained',label:'Fires contained'},{key:'drops',label:'Water drops'},{key:'burned',label:'Area burned'},{key:'conflicts',label:'Airspace conflicts'}]},
  {id:'market',title:'Capitalist Warmonger',subtitle:'Fictional conflict market',color:'#3c6a50',sprite:'factory',day:21,courses:['C25','C02'],
    application:'Apply budget control and conflict feedback analysis. Stock pricing and influence rules are game mechanics, not course content.',
    objective:'Finish 12 news cycles with $15,000 in net worth. Trade four fictional sectors and fund competing factions.',
    instructions:['Buy or sell five shares at a time, then advance the news cycle. Headlines are clues, not guarantees.','Escalation changes sector returns. Spend $750 on either faction to shift its influence and increase tension, or fund negotiations to reduce tension.','All companies, countries, prices and conflicts are invented. Your ending report records both wealth and conflict escalation.'],
    metrics:[{key:'cash',label:'Cash',money:true},{key:'equity',label:'Net worth',money:true},{key:'tension',label:'Tension / 100'},{key:'influence',label:'Influence spending',money:true}]},
  {id:'shipping',title:'Chokepoint',subtitle:'Hormuz shipping manager',color:'#ca9e39',sprite:'ship',day:29,courses:['C30','C34'],
    application:'Apply flow resilience and disaster supply-chain planning to route capacity, delay costs and cash runway.',
    objective:'Complete at least three deliveries and finish with more than the $12,000 starting capital within 18 simulated days.',
    instructions:['Choose a destination, corridor, crew contract and optional security contractor, then dispatch your ship. Each arrival earns a fictional freight payment.','Advance days to move cargo. Simulated blockades, mine closures and Red Sea attacks can delay or damage a shipment. Security changes the game odds but does not remove risk.','Official IMO incident totals only set a fictional insurance surcharge. Routes are a schematic; fees, hazard probabilities and blockade events are invented.'],
    metrics:[{key:'cash',label:'Cash',money:true},{key:'deliveries',label:'Deliveries'},{key:'delay',label:'Delay days'},{key:'costs',label:'Operating costs',money:true}]},
  {id:'wildlife',title:'Grant Frontier',subtitle:'Conservation field command',color:'#a18c6b',sprite:'animal',day:27,courses:['C05','C22'],
    application:'Apply field risk assessment and response setup to team assignments, survey gaps and an explicit grant budget.',
    objective:'Verify four habitats and secure three sites by Day 12. Work within a $10,000 grant.',
    instructions:['Select a team and site, then choose Survey, Protect or Rescue. Travel and field work occupy the team for several days.','Survey reveals habitat condition. Protection requires a verified site; authorized rescue also needs a distressed animal and costs more. Both count toward secured sites.','Each day costs $150 in base operations. Scouts survey faster; rangers protect faster. Threat increases at unprotected sites.'],
    metrics:[{key:'cash',label:'Grant remaining',money:true},{key:'surveyed',label:'Sites verified'},{key:'secured',label:'Sites secured'},{key:'rescued',label:'Animals rescued'}]},
];
export const gameById = (id: GameId) => games.find(game => game.id === id)!;
export const sectors = [
  {id:'steel',name:'Bastion Systems',sector:'Defense',sprite:'factory' as SpriteName},
  {id:'energy',name:'Meridian Fuel',sector:'Energy',sprite:'fire' as SpriteName},
  {id:'freight',name:'Openwater Lines',sector:'Freight',sprite:'ship' as SpriteName},
  {id:'rebuild',name:'Hearthworks',sector:'Reconstruction',sprite:'base' as SpriteName},
];
export const corridors = [
  {id:'strait',name:'Strait passage',days:3,fee:750,risk:.32,pay:4300,event:'A fictional Iranian / US blockade inspection adds a day.'},
  {id:'relay',name:'Offshore relay',days:5,fee:1100,risk:.12,pay:5900,event:'A fictional mine-clearance closure delays the relay.'},
  {id:'redsea',name:'Red Sea contract',days:4,fee:650,risk:.42,pay:5600,event:'A fictional Houthi attack warning closes the corridor for a day.'},
];
export const headlines = [
  {title:'Veyra mobilizes reservists near the border',detail:'Bastion expects procurement demand; freight insurers brace for disruption.',shift:9},
  {title:'Morrow offers a monitored ceasefire',detail:'Reconstruction firms prepare bids. Fuel traders expect the premium to ease.',shift:-12},
  {title:'Fuel terminal shutdown reported in Veyra',detail:'Meridian inventories tighten; shipping schedules face another constraint.',shift:8},
  {title:'Regional trade corridor reopens',detail:'Freight volumes recover. Military suppliers face uncertainty.',shift:-7},
  {title:'Morrow announces an emergency procurement bill',detail:'Defense demand could rise even before fighting begins.',shift:11},
  {title:'Negotiators agree to resume talks',detail:'Hearthworks eyes rebuilding contracts; a settlement remains uncertain.',shift:-8},
];
