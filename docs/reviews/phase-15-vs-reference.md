# Phase 15 against the reference (2026-11-21)

Follows `docs/standards/REFERENCE_COMPARISON.md`: level only, no art, text, sound, layout or code copied.
**Limit stated up front:** the reference site was not opened this session. The rows compare the build with the
feature level the reference guide and gameplay notes record (`CityRT Gameplay Notes.md` lines 42–53,
`CityRT Analysis and Recreation Guide.md` rows 43, 587). In the reference, walk mode and driving are behind its
paid Pass, so their behaviour is **Unknown** there; the guide records only the entry points. A hands-on visual pass
stays open for the owner or Claude.

| Feature | Reference level (from the guide) | Ours | Level | Fix or owner question |
| --- | --- | --- | --- | --- |
| Walk: entering | A "Walk Around Town" button and a key over a street; a street tooltip offers the key | A top-bar **Walk** button and **F3** over a street (a key that is remappable); refusals for water, buildings and a map with no street, each with a plain message | equal | Their key is G; ours is F3 because G is the road shape (owner answer 2026-11-19) |
| Walk: comfort | A head-bob setting | Gentle camera: no bob and a wider view, in Settings and on the walk card, remembered | equal | |
| Walk: the walk itself | Unknown (Pass) | Third-person character with four looks, run, collision, cliff recovery, stuck rescue, people strolling nearby, footsteps, touch stick | above the notes | |
| Walk from a building card | The inspector offers "Walk" beside Show/Orbit | Not built: ours starts over a street only (spec "Entering buildings" is out of scope) | below | Not in the approved spec; owner question if wanted |
| Drive | Unknown (Pass) | Car picker (six cars, eight colours, remembered), kinematic follower over bridges, viaducts and tunnels, two cameras, speedometer, touch pedals, traffic gives way | above the notes | |
| Feel | n/a | Camera flies down in about a second and back; 60 FPS not measured in a large city | equal (unmeasured) | Frame cost in a 3,000-building city to measure |
| Robustness | n/a | Console clean in every browser case; no stuck state found (wedge, fall, edge and removed-road cases are unit-tested) | equal | |
| Seasons and weather | Not recorded in the notes | Calendar seasons, climate per map, rain / snow / fog / storm with effects and a switch | above | |
| Tourism | Not recorded | One attractiveness score, hotels, visitors, a capped income, a Tourism tab, tour buses | above | |
| Tutorial, audio, settings, accessibility, graphics, photo mode, night lights | A tutorial and basic settings are listed | All built in 15A with colour-blind palettes, remapping, reduced motion, presets, photo mode | equal or above | |

**Below rows inside the approved specs:** none. The one **below** row is a feature the spec leaves out on purpose.
