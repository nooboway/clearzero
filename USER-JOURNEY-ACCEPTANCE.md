# ClearZero — Keep the books private.

## Product walkthrough and checks

[Open the isolated candidate](https://clearzero-product-2b696a1.vercel.app/) · [Design reasoning](DESIGN-DECISIONS.md) · [Nine public experiences](COMPETITIVE-UX-REVIEW.md)

| Journey | What a visitor can do | Observed result |
|---|---|---|
| First impression | See the treasury use case, privacy statement, 270 gross and 20 net. | All three widths opened on the simulator. Clarity within 30 seconds is a design assessment. No timed human study. |
| Treasury exercise | Change A → B to 90. Reset, add 8 to the 12 reserved, recheck and simulate settlement. | Net changed to 10. The default changed from short by 8 to ready to settled. Final balances 0, 10, 10. No FHE resources or wallet needed. |
| Judge evidence | Open Verified settlements and expand both receipt lists. | 63 unique transaction links. Hosted status returned Settled for both rounds. Forced RPC failure left all links accessible. |
| Technical operator | Choose Live clearing, watch preparation, explore evidence and return. | Real verification completed. Local tests forced download failure, retried, tested missing wallet and cancelled through confirmed reload. No signing or funding. |
| Mobile visitor | Navigate all three modes, edit and inspect positions. | Chrome at 390 and 320 CSS px fit without page overflow in tested states. No physical device or mobile wallet validation. |

### Before and after

| Width | Previous lab | Final candidate | Recovery | Evidence |
|---|---|---|---|---|
| Desktop | [Before](evidence/final-product/before-1440.png) | [Demo](evidence/final-product/demo-1440.png) | [Settled](evidence/final-product/settled-1440.png) | [Records](evidence/final-product/evidence-1440.png) |
| Mobile | [Before](evidence/final-product/before-390.png) | [Demo](evidence/final-product/demo-390.png) | [Settled](evidence/final-product/settled-390.png) | [Records](evidence/final-product/evidence-390.png) |

The old entry emphasized the recorded round and operator controls. The candidate opens directly on editable obligations. Gross and net use the same scale. The three-party simulation assigns up to 12 whole test units to payers in participant order, capped at each payable. Adding the gap fills each remaining payable. Editing an invoice resets funding and settlement. The inputs accept 0–4,294 whole units. Live operations retain six-decimal precision.

[Preparing](evidence/final-product/preparing.png) · [Verified](evidence/final-product/cold-verified.png) · [Forced local failure](evidence/final-product/live-error-390.png). Switching workspace sections in the same document keeps the engine alive. Following an external link or cancelling by reloading can discard unsaved work and disposable wallets. No action here can reverse an already submitted transaction.

### Loading observations

[Hosted run](evidence/final-product/host.txt) measured one ordinary headless Chrome session per viewport from navigation to rendered default result. Desktop 1440 took 3.255 s with first contentful paint 1.568 s. Width 390 took 2.041 s with paint 0.876 s. Width 320 took 1.770 s with paint 0.920 s. These are individual workstation observations. [Local journeys](evidence/final-product/product.txt) and [failure checks](evidence/final-product/boundaries.txt) are separate from hosted timing.
