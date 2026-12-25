# Three rendered directions — evaluation

Each direction was built as a working page using the real 27-company dataset, the real clearing model and the same new network renderer, then captured in Chrome at 1440 × 950 and 390 × 844. Files: `A|B|C-home-1440-gross.png`, `A|B|C-home-390-gross.png`, `A|B|C-app-1440-gross.png`, `A|B|C-app-390-gross.png`, `A|B|C-home-1440-after.png`. Source prototypes lived in `.local/proto/` (not shipped).

| Criterion | A — Financial Atlas | B — Clearing Intelligence | C — Financial Transformation |
|---|---|---|---|
| Immediate comprehension | Warm paper, large headline left, network right, figures in a ledger strip. Clear and familiar, but reads as a well-set editorial page more than a new product. | Dark field, headline and three stacked figures on the left, network glowing on the right, one line of context. The figures and the graph are read together in one glance. | Headline states both numbers; the toggle names the two states of the same network. Strong story, but the hero needs more copy to explain the controls. |
| Visual distinction | Medium — close to the general editorial-finance genre. | High — a dark clearing atlas beside a warm-paper inspector is not a template pattern. | Medium-high — the transformation rail is memorable, but the composition itself inherits section-with-illustration. |
| Financial accuracy | Correct figures; the network is large but reads as an illustration. | Figures are typographic peers of the headline; company focus, selection and the net state are legible without scrolling. | Bars make 49.09% visible as length; the net state is the strongest single frame. |
| Network legibility | 27 labels on light paper are readable; dense line crossings on the light field compete slightly with the headline column. | Highest contrast between nodes and edges; selected company and edge pills stand out; small labels hold against the dark field. | Similar to A; at the prototype's widest canvas the centre became crowded once the treasury appeared. |
| Information hierarchy | Headline → ledger → network. | Headline → figures → network → action. | Headline → graph → bars → action. |
| Commercial credibility | Strong editorial credibility. | Strong institutional, "market terminal" credibility without crypto cues. | Strong explanatory credibility. |
| Interaction clarity | Toggle and selection clear. | Toggle in the figure bar; company selection by node or list; inspector to the right in the app. | Toggle is the dominant control; the app's two panels feel like a demo console. |
| Accessibility | Good; light theme simpler. | Good; mint, white and gold on #0b1f18 all far above AA; values duplicated in text. | Good. |
| Responsiveness | Stacks cleanly. | Stacks cleanly: copy, then a taller network, then the figures were promoted into the left stack. | Stacks cleanly; the two-panel workspace loses its hierarchy on mobile. |
| Implementation complexity | Low-medium. | Medium (one dark stage, one inspector, custom renderer). | Medium-high (transformation controls in both home and app). |
| **Verdict** | Keep its editorial type scale and paper sections for the explanatory middle. | **Selected as the base.** | Keep its explicit before/after toggle and proportional bars as the transformation section. |

## Selected direction

**B — Clearing Intelligence**, combined with **A's editorial paper sections** for the commercial-network and confidentiality explanations and **C's transformation toggle and proportional bars** for the third section.

Why: the network is the one thing ClearZero has that no competitor can copy as a layout. B gives that network the strongest stage, and makes the figures ($6,643,500 → $3,382,000 → 49.09%) part of the same composition rather than a statistic strip. C's toggle then carries the clearing argument in one interaction. The workspace follows B: a dark network stage with the selected company's position in a warm-paper inspector. This combination directly answers the owner's finding that the planning illustrations were stronger than the implementation: the renderer was rebuilt (weighted, cluster-forming layout, reserved clearing bay, ghost gross obligations, funding flows) and the page composition was designed around it rather than around a card.
