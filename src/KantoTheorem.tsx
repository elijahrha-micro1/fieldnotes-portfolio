import { useEffect } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { AllocationLabs, HandoffGraphic, StokedexLab } from './KantoLab';
import { allocationCases, evaluateTransfer } from './kantoCases';
import './kanto.css';

const battleGuide = 'https://diamondpearl.pokemon.com/en-us/trainersguide/fundamentals/battling/';
const publishedSource = 'https://github.com/elijahrha-micro1/fieldnotes-portfolio/blob/b8087fb0afe85b5587623e0a0b04f667d00f9315/src';

function Source({ href, children }: { href: string; children: string }) {
  return <a className="kt-source" href={href} target="_blank" rel="noreferrer">{children}<ArrowUpRight size={13} aria-hidden="true"/></a>;
}

function CyclesGraphic() {
  return <figure className="kt-cycles">
    <svg viewBox="0 0 540 280" role="img" aria-label="Fire has the edge over Grass. Grass has the edge over Water and Rock. Water and Rock both have the edge over Fire.">
      <defs>
        <marker id="kt-cycle-green" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4 0 8Z" fill="#4e745b"/></marker>
        <marker id="kt-cycle-gold" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4 0 8Z" fill="#96542d"/></marker>
      </defs>
      <g fill="none" stroke="#4e745b" strokeWidth="2.4" markerEnd="url(#kt-cycle-green)">
        <path d="M413 117Q367 52 316 49"/><path d="M224 49Q160 62 122 119"/>
        <path d="M413 171Q369 234 317 238"/><path d="M224 238Q159 224 121 170"/>
      </g>
      <path d="M147 144H388" fill="none" stroke="#96542d" strokeWidth="3" markerEnd="url(#kt-cycle-gold)"/>
      <g className="kt-cycle-nodes">
        <rect x="52" y="120" width="90" height="48" rx="7"/><text x="97" y="149">Fire</text>
        <rect x="397" y="120" width="94" height="48" rx="7"/><text x="444" y="149">Grass</text>
        <rect x="227" y="25" width="86" height="48" rx="7"/><text x="270" y="54">Water</text>
        <rect x="227" y="214" width="86" height="48" rx="7"/><text x="270" y="243">Rock</text>
      </g>
      <text x="270" y="130" className="kt-cycle-caption" textAnchor="middle">Fire has the edge</text>
    </svg>
    <figcaption><strong>Two cycles share the Fire → Grass edge.</strong> Follow the upper path through Water or the lower path through Rock. Each arrow points from the type with the advantage to the type it has an advantage over.</figcaption>
  </figure>;
}

const fire = allocationCases[0];
const firePlans = [
  { name: 'Keep crews where they are', amount: 0, lead: 5 },
  { name: 'Move two crew slots', amount: 2, lead: 5 },
  { name: 'Move six crew slots', amount: 6, lead: 5 },
  { name: 'Move two with only two hours’ notice', amount: 2, lead: 2 },
];

function FireHandoff() {
  return <div className="kt-table-scroll">
    <table className="kt-table kt-handoff-table">
      <caption>West-to-east crew move · Coverage points out of 100</caption>
      <thead><tr><th scope="col">Plan</th><th scope="col">West flank<small>While crews move · minimum 55</small></th><th scope="col">East approach<small>At wind shift · minimum 50</small></th></tr></thead>
      <tbody>{firePlans.map(plan => {
        const { coverage: [west, , east] } = evaluateTransfer(fire, 0, 1, plan.amount, plan.lead, 2);
        return <tr key={plan.name} data-next={west.after >= west.floor && east.after >= east.floor || undefined}>
          <th scope="row">{plan.name}</th>
          {[west, east].map(row => <td key={row.name} className={row.after < row.floor ? 'kt-loss' : undefined}>
            {row.after}{row.after < row.floor && <small>Below minimum</small>}
          </td>)}
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

export default function KantoTheorem() {
  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    if (anchor.startsWith('kt-')) document.getElementById(anchor)?.scrollIntoView();
  }, []);

  return <article className="kt-page" aria-labelledby="kt-title">
    <header className="kt-hero">
      <div className="kt-hero-copy">
        <h1 id="kt-title">Kanto Theorem</h1>
        <p>How do you prepare for the next threat without leaving the current one uncovered?</p>
        <a className="kt-hero-link" href="#kt-start">Start with the wildfire example<ArrowDown size={17} aria-hidden="true"/></a>
      </div>
    </header>

    <nav className="kt-local-nav" aria-label="On this page">
      <a href="#kt-start">Start here</a><a href="#kt-battle">The Pokémon idea</a><a href="#kt-proof">The math</a><a href="#kt-plan">The handoff</a><a href="#kt-stocks">Stokedex</a><a href="#kt-applications">Five examples</a>
    </nav>

    <section id="kt-start" className="kt-section kt-reading" aria-labelledby="kt-start-heading">
      <div className="kt-section-head"><h2 id="kt-start-heading">A crew can be in the right place now</h2>
        <p>Imagine a wildfire team working the west flank, the western edge of the fire. The forecast calls for a wind shift in five hours that could put the east approach under pressure. Moving every available crew east would prepare for that shift and leave the west short. Waiting for the wind to turn means the crews still have to make the trip.</p>
        <p>The decision is <strong>how many crews to stage east now</strong> while keeping enough on the west flank. Where you put a limited resource is its <em>allocation</em>. How well those resources can meet a particular threat is its <em>coverage</em>. You can compare both before deciding what to move.</p>
      </div>
      <p>The wildfire here is fictional. The planning problem is real. Forest Service researchers have modeled where to locate limited staff and equipment so they can reach fires in time. <Source href={fire.source[1]}>Forest Service · Research on placing initial attack resources</Source></p>
    </section>

    <section id="kt-battle" className="kt-section kt-reading" aria-labelledby="kt-battle-heading">
      <div className="kt-section-head"><h2 id="kt-battle-heading">Where the Pokémon analogy comes from</h2>
        <p>In Pokémon, you bring a team into battle and can switch the team member on the field. A <em>type</em> is a label such as Fire, Grass, or Water. The game uses those labels to look up whether a move deals ordinary, reduced, or extra damage. The <em>stats</em> describe an individual Pokémon. HP is how much damage it can still take. Attack and defense affect how much damage a move deals. <Source href={battleGuide}>Official Pokémon guide · Types, damage, and switching</Source></p>
      </div>
      <div className="kt-battle-example">
        <div><p>On the field</p><h3>Charizard against Venusaur</h3><span>A damaged Charizard can still have an advantage. Its Fire moves hit the Grass-type Venusaur hard, and it resists Venusaur’s Grass attacks.</span></div>
        <div><p>Next opponent</p><h3>Blastoise enters</h3><span>Blastoise’s Water attacks threaten Charizard. The same Charizard may be worth keeping in the first matchup and withdrawing before the second.</span></div>
      </div>
      <p>The switch is the analogy. Charizard’s condition stays the same across the two decisions. What changes is what it needs to withstand. <Source href="https://bulbapedia.bulbagarden.net/wiki/Type#Type_chart">Type chart · Check Fire, Grass, and Water</Source></p>
    </section>

    <section id="kt-proof" className="kt-section kt-reading" aria-labelledby="kt-proof-heading">
      <div className="kt-section-head"><h2 id="kt-proof-heading">What the theorem says</h2>
        <p className="kt-lede"><strong>Use a small set of rules to describe how capabilities meet threats, then use individual stats to show how much those rules matter for each option.</strong> The result is a way to compare choices in each situation and see when it makes sense to switch.</p>
      </div>

      <div className="kt-proof-step">
        <h3>Why a single ranking cannot tell you who to send</h3>
        <p>In rock-paper-scissors, rock beats scissors, scissors beat paper, and paper beats rock. Ranking rock first would get one of those comparisons wrong. The contradiction holds wherever you start. Each choice has a counter, so there is no ordering that respects every comparison in the loop.</p>
        <p>The Fire, Grass, and Water comparison makes a loop for the same reason. A second loop can share part of it. In the diagram, Water and Rock both have the edge over Fire. Each can cover that matchup, while their other matchups can differ. This is how a roster gets meaningful alternatives without needing a different rule for every member.</p>
        <CyclesGraphic/>
        <p>The diagram compares how the types interact under equal conditions. A type advantage can matter even when a bigger difference in individual stats decides the actual bout. Research on pairwise comparisons formalizes why a single ranking loses cyclic information. <Source href="https://arxiv.org/abs/0811.1067">Jiang et al. · How rankings lose cycles in pairwise comparisons</Source></p>
      </div>

      <div className="kt-proof-step">
        <h3>What happens when the chart has 18 types</h3>
        <p>In the Stokedex chart, a Fire attack against Grass is 2× as effective as the neutral baseline. A Grass attack against Fire is 0.5×. Fire gets the edge because its multiplier is higher in that pair. Equal multipliers count as ties. I applied the same comparison to every pair in the chart. <Source href={publishedSource + '/kantoStocks.ts#L37-L56'}>The exact 18-by-18 table used for the count</Source></p>
        <div className="kt-audit" aria-label="Results of comparing type matchups">
          <div><strong>75</strong><span>pairs with an advantage out of 153</span></div>
          <div><strong>42</strong><span>three-type cycles among those pairs</span></div>
          <div><strong>18</strong><span>pairs even the best ranking gets wrong</span></div>
        </div>
        <p>The best possible type ranking gets 57 of the 75 decided comparisons right. That leaves 18, or 24%, where you need to look at the actual opponent. This result is about the chart, compared direction by direction, with abilities and stats held equal.</p>
        <details className="kt-method">
          <summary>How the count and the best ranking were calculated</summary>
          <p>For a pair of types a and b, give a the edge when M(a,b) exceeds M(b,a). Check each unordered triple of types once for a directed loop. To find the best ranking, pick which type goes first, count the edges it gets right against the rest, and add the best score for the remaining subset. Trying every possible first type and reusing the scores for smaller subsets gives the maximum of 57.</p>
        </details>
      </div>

      <div className="kt-proof-step">
        <h3>Why the rules can describe more than 18 options</h3>
        <p>A type can be combined with another type. Against a Grass-and-Rock defender, Fire gets a 2× multiplier from Grass and a 0.5× multiplier from Rock. Multiply them and the result is 1×. This lets the same small chart describe a new combination. Two members with identical types can still behave differently because they have different stats. <Source href={battleGuide}>Official Pokémon guide · The Grass-and-Rock example</Source></p>
        <p>For a real system, the types work best when they represent mechanisms you can describe. An east-side crew has better access to the east approach. Two crews based there might respond at different speeds. The location explains the shared advantage and the response time explains the difference between them.</p>
        <details className="kt-method">
          <summary>The mathematical bound on the number of independent matchup patterns</summary>
          <p>Let x mark the capability types present and z mark the threat types present. The shared table M gives one multiplier for every type pair. With positive multipliers, the logarithm converts the product of the selected entries into a sum.</p>
          <div className="kt-formula" aria-label="Log matchup equals x transpose times log M times z">log matchup = xᵀ (log M) z</div>
          <p>Put the capability profiles into rows of X and the threat profiles into rows of Z. The full log-matchup table is X(log M)Zᵀ, so its rank is at most the number of types. In other words, the combinations reuse a limited number of independent patterns. This bound is for the stated product rule before individual stat adjustments. Exact zero multipliers have to be tracked separately.</p>
        </details>
      </div>
    </section>

    <section id="kt-plan" className="kt-section kt-reading" aria-labelledby="kt-plan-heading">
      <div className="kt-section-head"><h2 id="kt-plan-heading">Back to the fire. How many crews should move?</h2>
        <p>A crew staged on the west flank and a crew staged on the east have different matchups against the same wind shift because of where they can respond from. The next question is when the crews actually become available. Here, a move east takes three hours. During those three hours the moving crews contribute to neither side.</p>
      </div>
      <HandoffGraphic/>
      <p className="kt-spaced">In this simulation, coverage is a score from 0 to 100. It adds up the available crew slots weighted by how well each station serves a threat. A <em>minimum</em> is the smallest score the plan needs to meet. Here that is 55 points on the west while crews travel and 50 points on the east when the wind shifts.</p>
      <FireHandoff/>
      <p className="kt-spaced"><strong>Moving two crew slots with five hours’ notice meets both minimums.</strong> Six slots give the east more coverage and leave the west short. With only two hours’ notice, the two crews are still traveling when the wind shifts. The same choice of crew can work or fail depending on when you make the move.</p>
      <div className="kt-links kt-spaced"><a className="kt-source" href="#kt-applications">Run this scenario and change the timing</a>
        <Source href={publishedSource + '/kantoCases.ts#L26-L44'}>Inspect the illustrative crew slots, travel time, and thresholds</Source></div>
      <details className="kt-method">
        <summary>Where this connects to allocation research</summary>
        <p>Planning a handoff adds a starting allocation, time limits, and the cost of moving. Boyd and colleagues account for the cost of adjusting holdings when planning over several periods. Balduzzi and colleagues describe why diverse strategies can cover a wider set of counterplays in cyclic games. Together these explain two different reasons to keep more than one option available. <Source href="https://web.stanford.edu/~boyd/papers/cvx_portfolio.html">Boyd et al. · Moving between holdings over time</Source> <Source href="https://proceedings.mlr.press/v97/balduzzi19a.html">Balduzzi et al. · Coverage through strategic diversity</Source></p>
        <p>Some threats change the effect of other threats. For example, flooding can make a power failure more consequential if the pumps need electricity. A model can give that combination an explicit rule. <Source href="https://www.nature.com/articles/nature23273">Grilli et al. · How a third participant can change a pairwise interaction</Source></p>
      </details>
    </section>

    <section id="kt-stocks" className="kt-section" aria-labelledby="kt-stock-heading">
      <div className="kt-section-head"><h2 id="kt-stock-heading">Stokedex. Swap part of a portfolio</h2>
        <p>In Stokedex, the resources are holdings, such as a stock or fund, and the allocation is the percentage of the portfolio in each one. A <em>macro boss</em> is a broad economic threat such as inflation. The type beside it, such as Fire, tells the simulator which matchup rules to apply. You choose the threats and compare how the starting and proposed mixes fit each one.</p>
      </div>
      <div className="kt-reading kt-demo-intro">
        <p><strong>Read across one row first.</strong> The opening example moves 20 percentage points from QQQ, a Nasdaq-100 fund, to LMT, Lockheed Martin. The current inflation score falls from 56 to 52. The incoming interest-rates score rises from 49 to 53. Those are illustrative fit scores on a 0–100 scale. As in the wildfire example, gaining coverage for the next threat can cost coverage against today’s.</p>
        <div className="kt-links"><Source href="https://www.invesco.com/qqq-etf/en/home.html">Invesco · What QQQ holds</Source><Source href="https://www.sec.gov/Archives/edgar/data/936468/000162828026004195/lmt-20251231.htm">Lockheed Martin · Company and contract exposures</Source></div>
      </div>
      <StokedexLab/>
      <details className="kt-method kt-research-note">
        <summary>Why the market threat needs a specific definition</summary>
        <p>Core inflation and an energy price shock can have different effects on the same asset. Compare those shocks separately when their mechanisms differ. <Source href="https://doi.org/10.1093/rfs/hhaf050">Fang et al. · Core and energy inflation exposures</Source></p>
        <p>Higher interest rates can reflect an unexpected tightening or better news about growth. The authors separate those two events and find different stock reactions. <Source href="https://www.aeaweb.org/articles?id=10.1257/mac.20180090">Jarociński and Karadi · Different causes of rate moves</Source></p>
        <p>To test a rotation rule, replay the decisions using the information known on each date. Compare the resulting exposures and trading costs with those of keeping the original allocation. <Source href="https://w4.stern.nyu.edu/facdir/lpederse/papers/DynamicTrading.pdf">Gârleanu and Pedersen · Partial reallocations and trading costs</Source></p>
        <details className="kt-method">
          <summary>Historical sector check · What the 4.55 and 4.65 figures mean</summary>
          <p>A separate check measured whether oil-supply and monetary-policy shocks helped explain the monthly return gap between oil and transportation stocks. A fit through 2009 scored 4.55 percentage points of prediction error in 2010–2019, compared with 4.65 for a historical-average baseline. The uncertainty interval for the difference crossed zero. The check used shocks known by the end of each month. A rotation backtest needs the information available before the allocation is changed.</p>
          <div className="kt-links"><Source href="https://mba.tuck.dartmouth.edu/pages/Faculty/ken.french/data_library.html">French industry portfolio returns</Source>
            <Source href="https://github.com/dkaenzig/oilsupplynews">Känzig oil-supply surprises</Source>
            <Source href="https://www.frbsf.org/research-and-insights/data-and-indicators/monetary-policy-surprises/">San Francisco Fed monetary-policy surprises</Source></div>
        </details>
      </details>
    </section>

    <section id="kt-applications" className="kt-section" aria-labelledby="kt-applications-heading">
      <div className="kt-section-head"><h2 id="kt-applications-heading">Try the same decision in five settings</h2>
        <p>Start with the wildfire example above. After making the two-crew move, shorten the lead time to two hours and look at the east approach score. Relief logistics, astronomy, wafer inspection, and precision timing each let you try the same decision with a different resource and deadline.</p>
      </div>
      <AllocationLabs/>
      <p className="kt-footnote">The scores, minimums, and timing are illustrative. Each setting links to a source for the real operational problem it represents.</p>
    </section>
  </article>;
}
