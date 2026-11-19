# Phase 11 v1 vs the reference — level comparison (2026-11-19)

Compared with the reference city builder (cityrt.com) for **behaviour, flow and layout logic only**, from
`/screenshots`; no art, text, styling or data was copied. Rows below are the Phase 11 v1 scope only.

| Area | Reference level | Ours (2026-11-19) | Verdict |
| --- | --- | --- | --- |
| Cars on the roads | Many cars, varied shapes, moving with traffic | Up to 1,000 instanced cars and buses, moving, slowing in queues, eleven kinds | equal |
| Congestion growth | Streets fill as the city grows; jams slow journeys | BPR curve per road cell, flows from homes to the nearest job, a jam slows the reported commute | equal |
| Travel time shown | A commute figure on the traffic view | Commute headline, per-home minutes, the Townspeople panel and approval read the same number | equal |
| Traffic map view | Colour ramp clear → jammed with advice | Eighth layer, four-step ramp, advice line, worst streets pinned | equal |
| Signals and signs | Signals at junctions, stop signs | One card per junction: signal / stop / give-way / no-left-turn, with capacity effects | below (no timed red/green animation on the road) |
| Bus lines | Draw stops, see the line, card with frequency and riders | Stops, lines, colour-coded buses, full line card with steppers, warnings, pause | equal |
| Transit coverage | % of residents served | "% of residents have a stop within a short walk" | equal |
| Service vehicles | Fire engines and garbage trucks on the streets | All service kinds drawn when the city owns them; response and pickup times shown | equal |
| Traffic pollution | Noise and smog from busy roads | Busy streets add noise and exhaust to the existing layers | equal |
| Parking | Kerb spaces and lots | Kerb spaces counted per road type, shortage adds walking minutes and an approval dip | equal |

**Below rows inside the approved v1 specs:** one — signals and signs are placed and change capacity, but the
reference's signal heads visibly switch red/green on the road. The approved spec asks for a fixed 30 s cycle
(junctions.md §8); v1 models it as capacity, and drawing the lights is art work. The fix is inside the approved
spec, so it is listed as the remaining gap for the owner/Claude to choose (see DECISIONS 2026-11-19 #4).

**Above:** the line card is richer than the reference's (per-line warnings with a fix button, a fare stepper with
elasticity, pause), and the developer panel reports live vehicle totals.
