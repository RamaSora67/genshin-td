# Sound effects for Signora

The `real-*` clips are cut by `tools/build_signora_real_sfx.py` from the recording the user gave, the sound of [this video by Emerald](https://www.youtube.com/watch?v=1tcqrn4Ta1U). These are Genshin Impact's own sounds and belong to HoYoverse. They are not free to use. They play instead of the older clips with the same names.

Every other sound is layered from real clips. All but one are CC0, from OpenGameArt. Authors and links are in [hearth](../hearth/CREDITS.md) and [capitano](../capitano/CREDITS.md). The `abyss` clips are CC0 from [SpritePilot](https://spritepilot.com/free-game-assets/sound-effects).

**Needs credit:** `whip-recording.wav` is [Whipping sound](https://opengameart.org/content/whip-sound) by Tuomo Untinen, license [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/). It was cut and mixed with other clips for `whip-swing` and `whip-slam`. Keep this note as long as the game uses it.

| Sound | When | Built from |
|---|---|---|
| shards-windup, ice-shards | Ice Shards: warning, hit | ice-crunch, wind-cold / ice-crack, ice-stab, ice-shatter |
| lances-windup, lances | Frozen Lances: warning, hit | ice-groan, whoosh / older mix |
| flowers-bloom, flowers-impact | Ice Flowers: opening, burst | ice, glass-pop, ice-crunch / older mix |
| spear-windup, spear-impact, spear-break | Marked Spear: cast, explosion, destroyed by the team | older mixes / ice-shatter, glass-crash, ice-crack |
| cocoon, cocoon-break | Ice cocoon closes, breaks in time | older mix / ice-shatter, glass-crash, slam-heavy, flames |
| whip-swing, whip-slam, lava-marks | Whip: swing over her head, slam on the floor, marks that erupt | swing, whoosh, flames, whip-recording / whip-recording, snap, spark, slam-sharp, slam-heavy, boom-deep, earth-spell, flames / slam-sharp, blast, flames |
| onslaught, butterfly-hit, hell-butterfly, moth-break | Hellfire Onslaught: cast, small hit, large burst, one shot down | older mix / flames, jab, pop / older mix / glass-pop, flames |
| wrath-windup, wrath | The Witch's Wrath | older mixes |
| tornado, tornado-roar, tornado-minis, small-tornado | Fire Tornado: start, its roar, four twisters leave, a twister hits | older mix / dark-flame, flames, wind-spell / whoosh, fireball / wind-spell, flames, hit-thump |
| heat-wave | Last wave of the tornado | boom-deep, flames, wind-spell |
| witch | She becomes the Crimson Witch | older mix |

The older mixes come from `tools/build_boss_sfx.py`, the newer ones from `tools/build_signora_sfx.py`. Volumes are in `_masque` in `src/audio.js`.

No longer played: `shards.wav`, `flowers-windup.wav`, `whip.wav`, `whip-windup.wav`, `whip-crack.wav` and `ember-pop.wav`.
