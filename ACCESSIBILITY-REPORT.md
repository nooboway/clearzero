# ClearZero — Keep the books private.

## Tested scope

Chrome at 390, 768 and 1440 CSS pixels plus 720 reflow. [Browser zoom test](scripts/unvibe-zoom.mjs) also set Chrome's profile zoom to 200% at 1440, checked innerWidth 720, devicePixelRatio 2 and scrollWidth 720 for all five pages. Reduced-motion captures preserved graph geometry. The [focus and keyboard checks](evidence/unvibe/bounds.txt) covered section changes, cancellation and missing-wallet feedback.

[Measurement code](scripts/unvibe.mjs) converts computed sRGB channels to linear light, applies 0.2126, 0.7152 and 0.0722 weights and divides lighter luminance plus 0.05 by darker plus 0.05. [Raw pairs](evidence/unvibe/after/) sit beside each screenshot. No scanned text pairs below 4.5 in final snapshots. The baseline scan flagged muted text on dark archive content. [Token checks](DESIGN-SYSTEM.md) also cover graph colors, fields and focus. Thin ledger separators are decorative.

This is a scoped review. The DOM scan does not certify every SVG, placeholder, transient provider message or native wallet surface. No physical device, screen reader study or full WCAG conformance claim. The 720 screenshots show reflow, separate from the Chrome zoom assertions.