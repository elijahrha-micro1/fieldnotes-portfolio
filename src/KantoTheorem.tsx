import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { AllocationLabs, HandoffGraphic, StokedexLab } from './KantoLab';
import './kanto.css';

function Source({ href, children }: { href: string; children: string }) {
  return <a className="kt-source" href={href} target="_blank" rel="noreferrer">{children}<ArrowUpRight size={13} aria-hidden="true"/></a>;
}

function CyclesGraphic() {
  return <figure className="kt-cycles">
    <svg viewBox="0 0 540 288" role="img" aria-label="Fire beats Grass. Grass beats Water and Rock. Water and Rock both beat Fire. The two circles share the Fire to Grass edge.">
      <defs>
        <marker id="kt-cycle-green" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4 0 8Z" fill="#72997b"/></marker>
        <marker id="kt-cycle-gold" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4 0 8Z" fill="#e6b65d"/></marker>
      </defs>
      <g fill="none" stroke="#72997b" strokeWidth="2.4" markerEnd="url(#kt-cycle-green)">
        <path d="M413 117Q367 52 316 49"/><path d="M224 49Q160 62 122 119"/>
        <path d="M413 171Q369 234 317 238"/><path d="M224 238Q159 224 121 170"/>
      </g>
      <path d="M147 144H388" fill="none" stroke="#e6b65d" strokeWidth="3" markerEnd="url(#kt-cycle-gold)"/>
      <g className="kt-cycle-nodes">
        <rect x="52" y="120" width="90" height="48" rx="7"/><text x="97" y="149">Fire</text>
        <rect x="397" y="120" width="94" height="48" rx="7"/><text x="444" y="149">Grass</text>
        <rect x="227" y="25" width="86" height="48" rx="7"/><text x="270" y="54">Water</text>
        <rect x="227" y="214" width="86" height="48" rx="7"/><text x="270" y="243">Rock</text>
      </g>
      <text x="270" y="132" className="kt-cycle-caption" textAnchor="middle">Shared matchup</text>
    </svg>
    <figcaption>Two of the cycles in the chart. An arrow points toward the type at a disadvantage.</figcaption>
  </figure>;
}

export default function KantoTheorem() {
  return <article className="kt-page" aria-labelledby="kt-title">
    <header className="kt-hero">
      <div className="kt-hero-copy">
        <h1 id="kt-title">Kanto Theorem</h1>
        <p>How overlapping matchup rules can guide allocation when the next threat is different from the one you face today.</p>
        <a className="kt-hero-link" href="#kt-proof">Read the theorem<ArrowDown size={17} aria-hidden="true"/></a>
      </div>
      <CyclesGraphic/>
    </header>

    <nav className="kt-local-nav" aria-label="On this page">
      <a href="#kt-proof">The theorem</a><a href="#kt-battle">Pokémon</a><a href="#kt-stocks">Stokedex</a><a href="#kt-applications">Allocation examples</a>
    </nav>

    <section id="kt-proof" className="kt-section kt-core" aria-labelledby="kt-proof-heading">
      <div className="kt-section-head"><h2 id="kt-proof-heading">A model for changing matchups</h2>
        <p className="kt-lede"><strong>Give actors a small vocabulary of types, define how those types interact, and use individual stats to modify the strength of each matchup.</strong> When the interactions contain overlapping rock-paper-scissors cycles, the same rules can describe a large roster and still tell you which capabilities are worth keeping in play as threats change.</p>
      </div>
      <div className="kt-proofs">
        <div className="kt-proof">
          <h3>A single ranking loses information</h3>
          <p>Suppose Water beats Fire, Fire beats Grass, and Grass beats Water. A universal strength score would have to put Water above Fire above Grass above Water. That ordering is impossible. Overlap makes the structure richer. In the chart, Water and Rock both counter Fire, while retaining different relationships elsewhere. They can cover the same threat and leave different holes in the roster.</p>
          <div className="kt-audit" aria-label="The matchup chart audit">
            <div><strong>42</strong><span>three-way cycles</span></div>
            <div><strong>75</strong><span>strict matchups</span></div>
            <div><strong>18</strong><span>missed by the best ranking</span></div>
          </div>
          <p>In the 18-type Stokedex chart, 75 of 153 pairs had a strict multiplier advantage when compared in both directions. The best single ordering matched 57 of those edges. Even that optimal tier list loses at least 24% of the chart’s strict type comparisons.</p>
          <details className="kt-method">
            <summary>How the chart audit was computed</summary>
            <p>An edge goes from type a to type b when M(a,b) exceeds M(b,a), with move power and stats held equal. Count each triple once if it closes a directed cycle. To find the optimal ordering, try each member of a subset as the highest-ranked type. Add its outgoing wins within the subset to the optimal score of the remaining types. Evaluating that recurrence over all subsets yields 57 consistent edges and 18 unavoidable disagreements.</p>
          </details>
          <Source href="https://arxiv.org/abs/0811.1067">Jiang et al. · Statistical ranking and combinatorial Hodge theory</Source>
        </div>
        <div className="kt-proof">
          <h3>Shared rules scale to a larger roster</h3>
          <p>Let x record the types of a capability and z record the types of a threat. If elementary positive multipliers M combine by multiplication, the logarithm turns those products into sums. Every capability-by-threat log multiplier is then built out of the same type table.</p>
          <div className="kt-formula" aria-label="Log matchup equals x transpose, times log M, times z">log matchup = xᵀ (log M) z</div>
          <p>Stack all capability vectors into X and all threat vectors into Z. The log matchup table is X(log M)Zᵀ, so its rank is at most the number of types. This bound applies before stat adjustments and on the positive-multiplier part of the model. Exact immunities require their own zero rule. A new item with known types inherits an entire set of matchups. Its individual stats can still change the margin or cross a decision threshold.</p>
          <p>That’s a statement about representation. For a real system, a type earns its place when it captures an explainable interaction, such as fixed-rate financing changing what a refinancing shock can reach. Data can calibrate the size of that edge and identify where it breaks.</p>
          <Source href="https://papers.neurips.cc/paper_files/paper/2020/hash/ca172e964907a97d5ebd876bfdd4adbd-Abstract.html">Czarnecki et al. · General skill and cyclic strategy</Source>
        </div>
      </div>

      <div className="kt-allocation">
        <h3>The decision happens between matchups</h3>
        <p>A type chart gives a portfolio, crew, or equipment roster a <strong>coverage profile</strong>. The allocation decision starts with what is already deployed. It asks which present commitments still need coverage, which incoming threat needs a different mix, and how much capacity can move before the handoff. A favorable next matchup has little value if the resource reaches it too late.</p>
        <HandoffGraphic/>
        <p>One way to formalize the decision is to compare each candidate allocation with the current one. At each stage, multiply the available amount of each resource by its matchup rating and sum those contributions. Set a minimum for each critical threat. Prefer a plan that increases incoming coverage while keeping the current floors and allowing for the cost and time of the move. A blended average can hide a shortfall on one axis during the transfer.</p>
        <div className="kt-table-scroll">
          <table className="kt-table kt-handoff-table">
            <caption>Why an early full swap can fail · Illustrative coverage points</caption>
            <thead><tr><th scope="col">Plan</th><th scope="col">During transfer<br/><small>Floor 60</small></th><th scope="col">At incoming onset<br/><small>Floor 55</small></th></tr></thead>
            <tbody>
              <tr><th scope="row">Hold</th><td>74</td><td className="kt-loss">38 · Gap</td></tr>
              <tr data-next><th scope="row">Stage part of the roster</th><td>62</td><td>66</td></tr>
              <tr><th scope="row">Rotate early in full</th><td className="kt-loss">43 · Gap</td><td>87</td></tr>
            </tbody>
          </table>
        </div>
        <p>The full swap has a slightly higher average than the partial move in this example. It leaves a current coverage gap anyway. The staged plan is the only one that meets both requirements. That’s the role of the allocation layer. It chooses a feasible handoff from the options that the matchup layer describes.</p>
        <p>This also explains why a team needs different types. Two individually strong holdings can share the same uncovered threat. A modest holding may deserve room because it covers that gap. In an adaptive system, the mix can change which pressures emerge. In a system with compounding shocks, a separate joint rule can represent what happens when two threats arrive together.</p>
        <p>Ecology offers a parallel. Lavorel and Garnier separate how organisms respond to environmental change from what they do to the surrounding system. They found little direct overlap between traits associated with fire response and traits determining flammability. Keeping those two directions separate can matter as much as getting the rating right.</p>
        <div className="kt-links">
          <Source href="https://web.stanford.edu/~boyd/papers/cvx_portfolio.html">Boyd et al. · Multi-period allocation and transaction costs</Source>
          <Source href="https://proceedings.mlr.press/v97/balduzzi19a.html">Balduzzi et al. · Strategic diversity under cyclic competition</Source>
          <Source href="https://doi.org/10.1046/j.1365-2435.2002.00664.x">Lavorel and Garnier · Response and effect traits</Source>
          <Source href="https://www.nature.com/articles/nature23273">Grilli et al. · Higher-order interactions</Source>
        </div>
      </div>
    </section>

    <section id="kt-battle" className="kt-section kt-battle" aria-labelledby="kt-battle-heading">
      <div className="kt-section-head"><h2 id="kt-battle-heading">Why the battle system matters</h2>
        <p>Pokémon combines a move’s type with the target’s defensive types. A weakness and resistance can cancel at 1×, while two weaknesses can multiply to 4×. Attack and defense stats then help determine damage, HP measures remaining capacity, and Speed affects who acts first. Recovery comes from moves and items. <em>Regen</em> is Stokedex’s own abstraction of that last capability.</p>
      </div>
      <div className="kt-battle-example">
        <div><p>On the field</p><h3>Charizard vs. Venusaur</h3><span>A damaged Charizard can retain a favorable matchup against a healthy Venusaur.</span></div>
        <div><p>Next opponent</p><h3>Blastoise enters</h3><span>That same Charizard can become the one to withdraw. The swap changes the exposure before damage arrives.</span></div>
      </div>
      <Source href="https://diamondpearl.pokemon.com/en-us/trainersguide/fundamentals/battling/">Pokémon · Battle, type advantages, and switching</Source>
    </section>

    <section id="kt-stocks" className="kt-section" aria-labelledby="kt-stock-heading">
      <div className="kt-section-head"><h2 id="kt-stock-heading">Stokedex</h2>
        <p>Move part of a sample portfolio toward a replacement and compare the primary, secondary, and expected next matchups side by side. The simulator uses illustrative profiles and weights.</p>
      </div>
      <StokedexLab/>
      <details className="kt-method kt-research-note">
        <summary>Market evidence and the rotation test</summary>
        <p>Core inflation and energy inflation can have different effects on the same asset. A rates increase caused by tighter policy can also matter differently from one driven by better growth information. The practical test for Stokedex is whether its allocation rule preserves coverage after costs and across observed handoffs, using only the threat information available at the time. Evaluate it against a static allocation and a simple exposure-based rotation rule.</p>
        <div className="kt-links"><Source href="https://doi.org/10.1093/rfs/hhaf050">Fang et al. · Core and energy inflation exposures</Source>
          <Source href="https://www.aeaweb.org/articles?id=10.1257/mac.20180090">Jarociński and Karadi · Distinguishing the causes of rate moves</Source>
          <Source href="https://w4.stern.nyu.edu/facdir/lpederse/papers/DynamicTrading.pdf">Gârleanu and Pedersen · Partial rotation with costs</Source></div>
        <details className="kt-method">
          <summary>What the historical sector check measured</summary>
          <p>A two-shock response model for the monthly oil–transportation equity spread, fitted through 2009, scored 4.55 percentage points of RMSE in 2010–2019 versus 4.65 for the training-average baseline. The 95% block-bootstrap interval for the improvement was −0.07 to +0.32 points. That check used contemporaneously observed shocks and measured association with returns. A rotation test would instead replay decisions with their original information cutoff, costs, and subsequent coverage.</p>
          <div className="kt-links"><Source href="https://mba.tuck.dartmouth.edu/pages/Faculty/ken.french/data_library.html">French industry portfolios</Source>
            <Source href="https://github.com/dkaenzig/oilsupplynews">Känzig oil-supply surprises</Source>
            <Source href="https://www.frbsf.org/research-and-insights/data-and-indicators/monetary-policy-surprises/">San Francisco Fed policy surprises</Source></div>
        </details>
      </details>
    </section>

    <section id="kt-applications" className="kt-section" aria-labelledby="kt-applications-heading">
      <div className="kt-section-head"><h2 id="kt-applications-heading">Allocation beyond markets</h2>
        <p>Five scenarios use the same decision structure. Change the incoming pressure or cut the lead time and see where a plan that looked viable stops covering the handoff.</p>
      </div>
      <AllocationLabs/>
      <p className="kt-footnote">The examples use documented operational mechanisms with illustrative ratings and schedules.</p>
    </section>
  </article>;
}
