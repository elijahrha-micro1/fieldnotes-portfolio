import { useId, useState } from 'react';
import { ArrowRight, Boxes, CircuitBoard, Clock4, Flame, MapPin, RadioTower, Telescope, Truck } from 'lucide-react';
import { allocationCases, evaluateTransfer, type AllocationCase } from './kantoCases';
import { macroBosses, stockMatchup, stockProfiles, type StockProfile } from './kantoStocks';

const formatPoints = (value: number) => (value > 0 ? '+' : '') + value.toFixed(2);

function StockCard({ profile }: { profile: StockProfile }) {
  const stats = ['HP', 'Offense', 'Defense', 'Speed', 'Regen'];
  return <div className="kt-stock-card">
    <div><strong>{profile.ticker}</strong><span>{profile.name}</span></div>
    <p><b>Offense</b> {profile.offense.join(' / ')} <b>Defense</b> {profile.defense.join(' / ')}</p>
    <dl>{profile.stats.map((score, index) => <div key={stats[index]}><dt>{stats[index]}</dt><dd>{score}</dd></div>)}</dl>
  </div>;
}

export function StokedexLab() {
  const [current, setCurrent] = useState(0);
  const [candidate, setCandidate] = useState(1);
  const [bosses, setBosses] = useState([1, 9, 0]);
  const [shift, setShift] = useState(20);
  const from = stockProfiles[current];
  const to = stockProfiles[candidate];
  const startingShare = 70;
  const scenarios = ['Primary threat', 'Secondary threat', 'Expected next threat'];

  return <div className="kt-panel kt-stokedex">
    <div className="kt-stock-controls">
      <div className="kt-selects kt-stock-picks">
        <label>Current holding
          <select value={current} onChange={event => setCurrent(Number(event.target.value))}>
            {stockProfiles.map((stock, index) => <option key={stock.ticker} value={index} disabled={index === candidate}>{stock.ticker} · {stock.name}</option>)}
          </select>
        </label>
        <label>Replacement
          <select value={candidate} onChange={event => setCandidate(Number(event.target.value))}>
            {stockProfiles.map((stock, index) => <option key={stock.ticker} value={index} disabled={index === current}>{stock.ticker} · {stock.name}</option>)}
          </select>
        </label>
      </div>
      <div className="kt-selects kt-boss-picks">
        {scenarios.map((label, slot) => <label key={label}>{label}
          <select value={bosses[slot]} onChange={event => {
            const index = Number(event.target.value);
            setBosses(previous => previous.map((boss, i) => i === slot ? index : boss));
          }}>
            {macroBosses.map(([name, type], index) => <option key={name} value={index}>{name} · {type}</option>)}
          </select>
        </label>)}
      </div>
      <label className="kt-slider kt-stock-shift">
        <span>Rotate capital from {from.ticker} to {to.ticker}<output aria-hidden="true">{shift} pp</output></span>
        <input type="range" aria-label={`Rotate capital from ${from.ticker} to ${to.ticker}`} aria-valuetext={`${shift} percentage points`} min={0} max={startingShare} value={shift} onChange={event => setShift(Number(event.target.value))}/>
      </label>
      <div className="kt-weights" aria-label="Portfolio weights">
        <span><strong>{from.ticker}</strong> {startingShare}% → {startingShare - shift}%</span>
        <span><strong>{to.ticker}</strong> {100 - startingShare}% → {100 - startingShare + shift}%</span>
      </div>
    </div>
    <div className="kt-stock-results">
      <div className="kt-stock-cards"><StockCard profile={from}/><StockCard profile={to}/></div>
      <div className="kt-table-scroll">
        <table className="kt-table kt-matchups">
          <caption>Portfolio fit by threat · 0–100</caption>
          <thead><tr><th scope="col">Threat</th><th scope="col">{from.ticker}</th><th scope="col">{to.ticker}</th><th scope="col">Hold</th><th scope="col">Rotate</th></tr></thead>
          <tbody>{bosses.map((boss, slot) => {
            const [name, type] = macroBosses[boss];
            const currentFit = stockMatchup(from, type);
            const candidateFit = stockMatchup(to, type);
            const mixed = (weight: number) => Math.round((weight * currentFit.fit + (100 - weight) * candidateFit.fit) / 100);
            const hold = mixed(startingShare);
            const rotate = mixed(startingShare - shift);
            return <tr key={slot} data-next={slot === 2 || undefined}>
              <th scope="row"><small>{scenarios[slot]}</small>{name}</th>
              {[currentFit, candidateFit].map((profile, index) => <td key={index}>
                <strong>{Math.round(profile.fit)}</strong>
                <small><span aria-label={`Offense ${formatPoints(profile.attack)}`}>A {formatPoints(profile.attack)}</span>
                  {' / '}<span aria-label={`Defense ${formatPoints(profile.guard)}`}>D {formatPoints(profile.guard)}</span></small>
              </td>)}
              <td>{hold}</td>
              <td className={rotate > hold ? 'kt-gain' : rotate < hold ? 'kt-loss' : undefined}>
                <strong>{rotate}</strong>
                <small>{rotate - hold > 0 ? '+' : ''}{rotate - hold} pp</small>
              </td>
            </tr>;
          })}</tbody>
        </table>
      </div>
    </div>
    <details className="kt-method">
      <summary>How the public simulator scores a matchup</summary>
      <p>It multiplies the two offensive matchup modifiers and the two incoming defensive modifiers separately, then uses the Stokedex point conversion and stat adjustments. The public fit index is 50 plus four times the sum of the adjusted offense and defense scores. Portfolio fit is the allocation-weighted average of the holding fits. All profile stats and allocations are illustrative. Fit points are distinct from returns, probabilities, and trade instructions.</p>
    </details>
  </div>;
}

const caseIcons = { fire: Flame, relief: Truck, sky: Telescope, wafer: CircuitBoard, clock: Clock4 };
const points = [{ x: 76, y: 140 }, { x: 318, y: 96 }, { x: 204, y: 194 }];

function CaseBackdrop({ id }: { id: AllocationCase['id'] }) {
  switch (id) {
    case 'fire': return <>
      <g className="kt-contours" fill="none">
        {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M-20 ${42 + 13 * i} C90 ${-50 + 15 * i} 140 ${110 + 8 * i} 220 ${47 + 12 * i} S350 ${13 + 9 * i} 428 ${72 + 11 * i}`}/>)}
      </g>
      <path className="kt-fire-shape" d="M20 110l42-34 52 2 19 21-13 39-35 19-18 32-40-10z"/>
      <path className="kt-fire-outline" d="M270 59l46-20 60 21-21 43-42 19-31-25z"/>
      <text x="23" y="65">West flank</text><text x="276" y="36">East approach</text>
    </>;
    case 'relief': return <>
      <path d="M224 -16C171 33 263 55 218 109S214 183 260 251" className="kt-river"/>
      <path d="M32 107L137 122 213 113 360 70M147 202L212 179 326 201" className="kt-road"/>
      <path d="M204 104l14 17m-14 0 14-17" className="kt-warning-mark"/>
      <text x="151" y="88">Crossing</text><text x="246" y="218">River</text>
    </>;
    case 'sky': return <>
      <g className="kt-stars">
        {Array.from({ length: 46 }, (_, i) => <circle key={i} cx={(73 * i + 19) % 396} cy={(29 * i * i + 7) % 229} r={i % 7 === 0 ? 1.75 : .7}/>)}
      </g>
      <ellipse cx="278" cy="95" rx="84" ry="53" className="kt-search-area"/>
      <circle cx="286" cy="84" r="7" className="kt-warning-mark" fill="none"/>
      <text x="208" y="30">Search area</text>
    </>;
    case 'wafer': return <>
      <g className="kt-wafer-grid">{[65, 215, 349].map(x => <g key={x}>
        <circle cx={x} cy="49" r="28"/>
        <path d={`M${x - 22} 49h44m-37-12h30m-30 24h30m-15-35v46m-11-41v37m22-37v37`}/>
      </g>)}</g>
      <path d="M28 112h344m-344 40h344" className="kt-road"/>
      <text x="153" y="93">Inspection queue</text>
    </>;
    case 'clock': return <>
      <path d="M57 64h30l7-24 12 53 12-29h29m7 0h30l7-24 12 53 12-29h29m7 0h30l7-24 12 53 12-29h29" className="kt-wave"/>
      <path d="M76 140L202 111 318 96M202 111v83" className="kt-road"/>
      <text x="143" y="28">Reference offset</text>
    </>;
  }
}

function CaseGraphic({ example, from, to, amount, arrival, ready }: {
  example: AllocationCase; from: number; to: number; amount: number; arrival: number[]; ready: boolean;
}) {
  const marker = useId();
  const start = points[from];
  const end = points[to];
  const path = `M${start.x} ${start.y} Q${(start.x + end.x) / 2} ${Math.min(start.y, end.y) - 72} ${end.x} ${end.y - 18}`;
  return <figure className="kt-case-graphic">
    <svg viewBox="0 0 400 240" role="img" aria-label={`${example.label} schematic. ${amount} ${example.units} from ${example.resources[from].name} to ${example.resources[to].name}. ${amount && !ready ? 'In transition at the handoff.' : 'Numbers show allocation at the handoff.'}`}>
      <defs>
        <marker id={marker} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4 0 8Z" className="kt-route-head"/></marker>
      </defs>
      <CaseBackdrop id={example.id}/>
      {amount > 0 && <path d={path} className={`kt-route ${ready ? '' : 'kt-route-late'}`} markerEnd={`url(#${marker})`}/>}
      {example.resources.map((resource, index) => <g key={resource.name} transform={`translate(${points[index].x} ${points[index].y})`}>
        <circle r="18" className={`kt-map-node ${index === to && amount > 0 && ready ? 'kt-map-node-target' : ''}`}/>
        <text y="5" className="kt-map-value" textAnchor="middle">{arrival[index]}</text>
        <text y="37" className="kt-map-name" textAnchor="middle">{resource.short}</text>
      </g>)}
    </svg>
    <figcaption>{example.id === 'fire' || example.id === 'relief' ? 'Fictional geography' : 'System schematic'} · Allocations at the incoming handoff</figcaption>
  </figure>;
}

function CaseExplorer({ example }: { example: AllocationCase }) {
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(1);
  const [amount, setAmount] = useState(example.move);
  const [lead, setLead] = useState(example.lead);
  const [threat, setThreat] = useState<2 | 3>(2);
  const result = evaluateTransfer(example, from, to, amount, lead, threat);
  const beforeRows = result.coverage.slice(0, 2);
  const upcoming = result.coverage[2];
  const currentGaps = beforeRows.filter(row => row.after < row.floor);
  const futureGap = upcoming.after < upcoming.floor;
  const arriving = example.resources[to].setup;

  return <div className="kt-case">
    <div className="kt-case-title"><h3>{example.title}</h3><p>{example.description}</p></div>
    <div className="kt-case-main">
      <div className="kt-case-controls">
        <div className="kt-selects kt-case-selects">
          <label>Move from
            <select value={from} onChange={event => {
              const index = Number(event.target.value);
              setFrom(index);
              setAmount(previous => Math.min(previous, example.resources[index].initial));
            }}>
              {example.resources.map((resource, index) => <option key={resource.name} value={index} disabled={index === to}>{resource.name}</option>)}
            </select>
          </label>
          <label>Stage at
            <select value={to} onChange={event => setTo(Number(event.target.value))}>
              {example.resources.map((resource, index) => <option key={resource.name} value={index} disabled={index === from}>{resource.name}</option>)}
            </select>
          </label>
          <label className="kt-full">Incoming condition
            <select value={threat} onChange={event => setThreat(event.target.value === '2' ? 2 : 3)}>
              <option value={2}>{example.threats[2]}</option><option value={3}>{example.threats[3]}</option>
            </select>
          </label>
        </div>
        <label className="kt-slider">
          <span>Reassign {example.units}<output aria-hidden="true">{amount}</output></span>
          <input type="range" aria-label={`Reassign ${example.units}`} min={0} max={example.resources[from].initial} value={amount} onChange={event => setAmount(Number(event.target.value))}/>
        </label>
        <label className="kt-slider">
          <span>Time until condition changes<output aria-hidden="true">{lead} {example.timeUnit}</output></span>
          <input type="range" aria-label="Time until condition changes" aria-valuetext={`${lead} ${example.timeUnit === 'h' ? 'hours' : 'minutes'}`} min={0} max={example.maxLead} value={lead} onChange={event => setLead(Number(event.target.value))}/>
        </label>
        <p className="kt-setup"><Clock4 size={16} aria-hidden="true"/>Transfer or setup takes {arriving} {example.timeUnit}</p>
      </div>
      <CaseGraphic example={example} from={from} to={to} amount={amount} arrival={result.arrival} ready={result.ready}/>
    </div>
    <div className="kt-coverage">
      <h4>Coverage at the handoff</h4>
      <div className="kt-legend"><span><i/>Hold</span><span><i/>Plan</span><span><i/>Required floor</span></div>
      {result.coverage.map((row, index) => <div key={row.name} className="kt-coverage-row" data-warning={row.after < row.floor || undefined}>
        <div className="kt-coverage-label"><span><small>{['Primary · During transfer', 'Secondary · During transfer', 'Incoming · At onset'][index]}</small><strong>{row.name}</strong></span><span>{row.before} <ArrowRight size={12} aria-hidden="true"/> <strong>{row.after}</strong><small>Floor {row.floor}</small></span></div>
        <div className="kt-cover-track" role="img" aria-label={`Hold ${row.before}, plan ${row.after}, required floor ${row.floor} out of 100`}>
          <span className="kt-cover-before" style={{ width: `${row.before}%` }}/><span className="kt-cover-after" style={{ width: `${row.after}%` }}/><i style={{ left: `${row.floor}%` }}/>
        </div>
      </div>)}
      <p className="kt-verdict" role="status" data-warning={currentGaps.length > 0 || futureGap || (amount > 0 && !result.ready) || undefined}>
        {amount === 0 ? 'Holding the current allocation.' : result.ready ? 'Reassigned capacity is ready at onset.' : 'Reassigned capacity is still in transition at onset.'}
        {' '}{currentGaps.length > 0 ? `During transfer: ${currentGaps.map(row => row.name).join(' and ')} below floor. ` : 'Current floors are met during transfer. '}
        {futureGap ? 'Incoming coverage is below its floor.' : 'Incoming coverage meets its floor.'}
      </p>
    </div>
    <p className="kt-case-lesson">{example.lesson}</p>
    <a href={example.source[1]} target="_blank" rel="noreferrer" className="kt-source">{example.source[0]}</a>
    <details className="kt-method">
      <summary>Scenario assumptions and matchup ratings</summary>
      <p>Each row allocates a shared budget of {result.original.reduce((sum, value) => sum + value, 0)} {example.units}. Coverage is the sum of available units times their matchup ratings, divided by the starting budget. In the conservative current-phase check, departing capacity is held out until setup completes. For incoming coverage, it is credited only if ready by onset. Ratings, floors, and times are illustrative.</p>
      <div className="kt-table-scroll"><table className="kt-table">
        <thead><tr><th scope="col">Resource</th><th scope="col">Start</th>{example.threats.map(name => <th scope="col" key={name}>{name}</th>)}</tr></thead>
        <tbody>{example.resources.map(resource => <tr key={resource.name}><th scope="row">{resource.name}</th><td>{resource.initial}</td>{resource.fit.map((rating, index) => <td key={index}>{rating}</td>)}</tr>)}</tbody>
      </table></div>
    </details>
  </div>;
}

export function AllocationLabs() {
  const [selected, setSelected] = useState(0);
  return <div className="kt-panel kt-examples">
    <div className="kt-case-picker" role="group" aria-label="Allocation examples">
      {allocationCases.map((example, index) => {
        const Icon = caseIcons[example.id];
        return <button type="button" key={example.id} aria-pressed={selected === index} onClick={() => setSelected(index)}><Icon size={16} aria-hidden="true"/>{example.label}</button>;
      })}
    </div>
    <CaseExplorer key={allocationCases[selected].id} example={allocationCases[selected]}/>
  </div>;
}

export function HandoffGraphic() {
  return <figure className="kt-handoff" aria-label="Move reserve coverage toward the incoming threat while leaving enough capacity on the active threat">
    <div className="kt-handoff-path">
      <div><MapPin size={19} aria-hidden="true"/><span>Current threat</span><strong>Hold coverage</strong></div>
      <ArrowRight className="kt-handoff-arrow" aria-hidden="true"/>
      <div><Boxes size={19} aria-hidden="true"/><span>In transition</span><strong>Stage capacity</strong></div>
      <ArrowRight className="kt-handoff-arrow" aria-hidden="true"/>
      <div><RadioTower size={19} aria-hidden="true"/><span>Incoming threat</span><strong>Activate coverage</strong></div>
    </div>
    <figcaption>Capacity in transit may temporarily cover neither threat.</figcaption>
  </figure>;
}
