// One fixed public source, no client-supplied URLs or credentials. No ship positions are collected.
export const IMO_URL='https://www.imo.org/en/mediacentre/hottopics/pages/middle-east-highlighted-incidents.aspx';
const reference={id:'imo-middle-east',label:'IMO confirmed Middle East incidents',url:IMO_URL,asOf:'2026-11-27',confirmedIncidents:146,retrievedAt:null,status:'snapshot'};
const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
export function parseIMO(html){
  const plain=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&#(x[0-9a-f]+|[0-9]+);/gi,(_match,code)=>String.fromCodePoint(code[0].toLowerCase()==='x'?parseInt(code.slice(1),16):Number(code))).replace(/&nbsp;/gi,' ').replace(/\s+/g,' ');
  const match=plain.match(/Number of confirmed incidents as at\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\s*:\s*(\d[\d,]*)/i);
  if(!match)throw new Error('Official page format changed.');
  const day=Number(match[1]),month=months.indexOf(match[2].toLowerCase()),year=Number(match[3]),count=Number(match[4].replaceAll(',',''));
  const date=new Date(Date.UTC(year,month,day));
  if(month<0||date.getUTCMonth()!==month||date.getUTCDate()!==day||year<2020||year>2100||!Number.isInteger(count)||count<0||count>100000)throw new Error('Official tally could not be validated.');
  return {asOf:date.toISOString().slice(0,10),confirmedIncidents:count};
}
async function readLimited(response){
  if(!response.ok||!response.body)throw new Error('Official source unavailable.');
  const reader=response.body.getReader(),chunks=[];let size=0;
  try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>2_000_000)throw new Error('Source exceeds size limit.');chunks.push(value);}}finally{await reader.cancel();}
  return Buffer.concat(chunks).toString('utf8');
}
export function createContextAdapter({fetcher=fetch,now=()=>Date.now(),ttl=15*60*1000}={}){
  let cached=null,lastCheck=0,inflight=null;
  return async function context(){
    const time=now();
    if(cached&&time-lastCheck<ttl)return cached;
    if(inflight)return inflight;
    inflight=(async()=>{
      const checkedAt=new Date(time).toISOString();
      try{
        const response=await fetcher(IMO_URL,{signal:AbortSignal.timeout(5000),headers:{Accept:'text/html','User-Agent':'FieldnotesPortfolio/1.0 (public incident tally; no vessel tracking)'}});
        const tally=parseIMO(await readLimited(response));
        // Retrieval freshness and reporting date are distinct. Older reporting remains visibly dated.
        const old=time-new Date(tally.asOf+'T00:00:00Z').getTime()>7*86400000;
        cached={...reference,...tally,checkedAt,retrievedAt:checkedAt,status:old?'stale':'live'};
      }catch{
        cached=cached?.retrievedAt?{...cached,checkedAt,status:'stale'}:{...reference,checkedAt};
      }finally{lastCheck=time;inflight=null;}
      return cached;
    })();
    return inflight;
  };
}
