# Sound effects for Il Capitano and Ororon

Every clip is CC0 (public domain, free to use, no credit required), downloaded from OpenGameArt on December 19, 2026. Clips are real recordings, only trimmed of leading silence, sliced for clean length/fades, and peak-normalized. No synthesized sounds and no Genshin assets.

| Pack | Author | Clips here (original name) |
|---|---|---|
| [Ice breaking/shattering](https://opengameart.org/content/ice-breakingshattering) | IgnasD | ice-crack (LedasLuzta), ice-stab (LedasLuzta2), ice-shatter (LedasLuzta33), ice-crunch (LedasLuzta5) |
| [Freeze Spell](https://opengameart.org/content/freeze-spell-0) | artisticdude | ice-groan (freeze) |
| [20 Sword Sound Effects](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes) | StarNinjas | sword-heavy (sword.1), steel-clash (sword_clash.1) |
| [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx) | rubberduck | blade-1 (blade_01), blade-2 (blade_03), dark-flame (spell_fire_04), spell-rise (spell_01) |
| [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | slam-heavy (slam_03), slam-sharp (slam_06), glass-crash (glass_04), gong-toll (gong_02), bell-hollow (bell_02), bow-draw (spring_05) |
| [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2) | rubberduck | thunder (sfx100v2_thunder_01), wind-cold (sfx100v2_air_01), whoosh (sfx100v2_air_02), bow-zip (sfx100v2_air_03), hit-thump (sfx100v2_hit_01), glass-pop (sfx100v2_glass_01), metal-ring (sfx100v2_metal_hit_01) |
| [25 CC0 bang / firework SFX](https://opengameart.org/content/25-cc0-bang-firework-sfx) | rubberduck | boom-deep (bang_01), cannon-low (cannon_01) |
| [Electricity Sound Effects](https://opengameart.org/content/electricity-sound-effects-0) | BMacZero | spark (spark), spark-arc (continuousspark) |
| [Electricity Game Sound Pack](https://opengameart.org/content/electricity-game-sound-pack) | faxcorp | ororon-zap (groundhit), ororon-lightning (hit), ororon-shock (shieldhit), ororon-charge (charge), ororon-powerdown (powerdown) |
| [UFO Beam](https://opengameart.org/content/ufo-beam) | farma | ororon-ufo (Beam) |
| [Alien sounds](https://opengameart.org/content/alien-sounds) | Sound Effect | ororon-ufo-pulse (alien_device_0) |
| [Ghost breath](https://opengameart.org/content/ghost-breath) | qubodup | ghost-breath (ghostbreath) |
| [Laser Beam](https://opengameart.org/content/laser-beam) | frosty ham | charge-beam (laserbeam 0.0–1.4s), beam-release (laserbeam 1.65–2.8s) |

Arlecchino's Bloodbeam no longer uses these packs. The user supplied both clips: `assets/sfx/arlecchino/beam.wav` is cut from "Railgun Shot Sound Effect" (Vegan Shark Sounds) and `beam-windup.wav` from "Heavy Beam Weapon" (#1 Sound FX!). Their licence is unknown, so check it before releasing the game.

`tools/build_capitano_sfx.py` layers the clips above into seven more, without new downloads or synthesized sounds: cut-ready (sword windup), shot-gather (Abyssal Cryo Shot), palm (Ice Barrage), dash-coil (Nightsoul dash), flight (Nightsoul Flight), giga-gather (Giga Impact) and nightsoul-gather (change of phase).

To replace a clip, overwrite the file. Volumes, pitches, and trim lengths are in `_captain` in `src/audio.js`.
