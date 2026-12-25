# Visual reference board

Inspected in a real browser (Chrome, 1440 × 900) on 25 December 2026. Screenshots are in this folder; raw notes in `research-log.txt`.
Sources that block automated inspection are marked and were **not** treated as inspected.

| Reference | What was actually seen | What ClearZero took |
|---|---|---|
| **Gephi** (`gephi.org`, loaded) | A near-black field with a dense, many-node graph as the whole backdrop; nodes vary in size; edges are quiet enough that the headline and controls stay legible on top. | The night field for the network, low-opacity edges, node area driven by real gross volume, and a headline that sits beside rather than over the busiest part of the graph. |
| **Sigma.js** (`sigmajs.org`, loaded) | WebGL positioning for graphs of thousands of nodes; the live demo sits at the foot of the page as proof. | Confirmed that WebGL / Graphology is the right tool at thousands of nodes and unnecessary at 10–100. The bundle cost was rejected; the deterministic weighted layout is in-house. |
| **Observable / D3** (`observablehq.com`, `d3js.org/d3-force`, loaded) | Computational documents where a chart is the argument; D3's force model (repulsion, springs, cooling). | The idea of a weighted spring model with a cooling schedule, and animation used only to show a state change (funding flows drawing in) rather than idle motion. No dependency added. |
| **Kumu** (`kumu.io`, loaded) | Relationship maps as the primary artefact, with an inspector for the selected element; system font and bright cyan accent are the site's own identity and were not copied. | A contextual inspector beside the network instead of cards below it; selecting a company updates one statement rather than opening a dialog. |
| **Reuters Graphics** (`reuters.com/graphics`, loaded — index page) | Annotated, story-led graphics where the caption does the explaining next to the chart. | Selective financial annotations and a caption that states the figure being shown (network section, transformation section). |
| **Information is Beautiful** (`informationisbeautiful.net`, loaded) | Explanatory graphics with the takeaway written into the composition. | The headline itself carries the numbers: "From $6,643,500 owed to $3,382,000 needed." |
| **Stripe** (`stripe.com`, loaded) | A single bold promise in large type, one supporting sentence and one visual gesture; financial infrastructure framed in plain language before technical detail. | One plain-language promise ("Settle the difference, not the debt."), one visual anchor (the network), and no protocol vocabulary above the fold. |
| **Linear** (`linear.app`, loaded) | Calm surfaces; chrome stays quiet; a small number of type sizes do the work. | Quiet workspace chrome: one context bar, one restrained stepper, dim technical metadata, fewer borders and no KPI-card grid. |
| **Graphistry / Cytoscape.js** (`graphistry.com`, `js.cytoscape.org`, loaded) | Investigation graphs and analysis libraries aimed at dense interactive exploration (filters, layouts, large graph GPU rendering). | Evidence that ClearZero's 27-company illustrative network does not need those engines; they informed the stress scenario's uniform sizing and label policy instead. |
| **Financial Times Visual Journalism / Bloomberg Graphics** | **Blocked** (HTTP 403 bot verification; screenshots captured the interstitial only). | Not inspected. No claims are made about their current pages. The editorial annotation and figure/typography discipline used here is a general reference to that genre, executed with ClearZero's own type and palette. |
| **The New York Times data visualisation team** | Not reachable in this environment (no page loaded). | Not inspected; not used as a direct reference. |

## Lessons that shaped the design

1. **A dense network can be the hero if the field is calm.** Gephi's backdrop works because edges are faint and the headline sits in clear space. ClearZero's gross state uses the same division of labour: 167 obligations are all drawn, but only the selected company's edges carry weight and labels.
2. **Size and position must mean something.** Node radius follows relative gross volume; spring rest length shrinks with obligation weight, so clusters form from commercial relationships rather than from a ring or hub layout. The clearing bay in the centre is reserved for the treasury that only appears in the net state.
3. **The transformation is the story.** The strongest moment is the net state: gross edges fade to a ghost (still outstanding), the treasury appears in the reserved bay, and funding flows draw in from the 17 net payers and out to the 10 net receivers.
4. **Plain language before technology.** The homepage never mentions FHE, smart contracts or blockchain above the fold. This directly serves the owner's final question: the page would still stand if every reference to blockchain and FHE were removed from the first three sections.
5. **The inspector, not the dashboard.** The workspace puts the selected company and its position beside the network at every step; figures are large and aligned, technical identifiers stay in the ledger views.
