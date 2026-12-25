# Independent design review — second pass on the corrected build

Reviewer: independent general-purpose agent, hosted preview only (`https://clearzero-network-rc.vercel.app`), no repository or source access.
Build reviewed: deployment of `abae924` (first round of reviewer fixes; second-round fixes below shipped afterwards).

## Verdict per previously flagged issue

| # | Issue from first review | Verdict on `abae924` | What the reviewer saw | Second-round action |
|---|---|---|---|---|
| 1 | Mobile homepage networks cropped | **Partially** | At 390 and 320 all three SVGs fit their parents and show all 27 nodes without overflow. However full company names were dropped except the selected one and edge amounts rendered only ~6 px high at 390 (~5 px at 320). | Phone canvases now label the 11 companies around the outside of the network plus the selected company (large type, no central pile-up), and amount pills are scaled up 1.6× on phone canvases. Re-captured at 390 and 320. |
| 2 | Mobile `/evidence` claims table | **Resolved** | Stacked full-width CLAIM / WHAT IS RECORDED / CHECK IT blocks at 390 and 320; no crushed caption or clipped columns; desktop table unchanged. | No further action. |
| 3 | Public observer leak | **Partially** | Picker, lede and inspector clean on the initial screen. But after Calculate net positions the status banner printed the aggregate figures; the positions table stayed sorted by net payable; the relationships mini-table still said "You owe Confidential". | `calculate()` status is now lens-aware (generic "withheld" message outside the educator lens); non-educator positions are listed alphabetically with the share-of-gross column removed; the largest-relationships money table is replaced by a withheld note in the public lens. New assertions in `product-app-check`. |
| 4 | Treasury placement / label collisions | **Partially** | Treasury no longer covers Corvus at 1440, 390 or 320; homepage nets clean. On 10-company `/app` net view a flow pill overlapped the Corvus label and another sat under the treasury box. | Flow pills are now placed along the flow curve at the first clean position (clear of the hub rect, node bodies and the label strip below each node); if none exists the pill is omitted (amount remains in the inspector and tooltip). Net-view labels carry names only. Verified in the re-captured 1440 / 390 / 320 net views. |
| 5 | Small items | **Partially** | Single arrow, rail shows "Ready to fund" with Settle/Reconcile Pending, scenario names complete at 1440. At 390 the scenario select was 169 px and showed only "Regional healthcare". | Context bar fields are full width on phones; scenario labels stay complete at 390 and 320. |
| New | At 320 both homepage segmented controls clipped their labels | Found | "Net settlement po…", "oss obligations". | Segmented controls become full-width, equal-width buttons that wrap their labels at ≤ 560 px. Verified: no button overflows at 320 (`scrollWidth === clientWidth`). |

## Overall impression (reviewer)

"Still professionally designed at 1440×950: the homepage hero is polished, /app reads as a deliberate instrument, and /live is clear and credible. The remaining issues are finish detail and the public-lens leak."

## Remaining items accepted for a later pass

- `/live` keeps its dense bordered sections, duplicate "Connect wallet" affordances and long mobile column (a continuity bridge was added; the live workspace layout and all 17 operations/guards were left untouched by scope).
- Data tables scroll horizontally inside their own region on phones without a visible affordance; the network, company picker and inspector carry the primary information.
- Mobile `/evidence` and other untouched proof pages retain their existing layout once the claims table defect was fixed.
