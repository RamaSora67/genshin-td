# Voice library

Source recordings to pick lines from. **The game never plays files from here.** It plays the clips in [assets/voices](../voices/), which has one folder per tower or enemy ID.

To use a line, copy it into `assets/voices/<speaker ID>/` and register it in `src/audio.js`.

| Folder | Speaker |
|---|---|
| `arlecchino` | Arlecchino: boss fight and playable lines |
| `capitano` | Capitano: lines cut from story scenes, named after the closest playable slot. `original` holds the same cuts with the music still in. `unsorted_shouts` may be his or Mavuika's. Compare them in `listen.html` |
| `childe` | Childe: boss fight and playable lines (Tartaglia) |
| `dottore` | Dottore's boss forms. `sumeru_quest` holds seven lines cut from a cutscene the user supplied |
| `odette` | Odette |
| `sandrone` | Sandrone |
| `shouki_no_kami` | Scaramouche as Shouki no Kami |
| `scaramouche` | Scaramouche before his godhood. `balladeer`: 19 story clips from the wiki, his main voice. `wanderer`: the playable lines, as a reserve |
| `signora` | La Signora's boss fight |
| `fatui_*` | Fatui elites, under their enemy IDs |

Folders inside a speaker:

- `boss_p1`, `boss_p2`, `boss_p3`: boss lines by phase.
- `tower_events`: joining, skill, burst, hits taken and defeat. These suit a playable tower.
- `other_combat`: normal attacks and low-HP lines.
- `exploration`: jumping, sprinting and chests.
- `profile` and `friendship`: conversation.
- `standard`, `veteran`, `shadow_realm`: enemy variants.

Filenames match the Genshin wiki. The [voice list](../../docs/fatui-voice-links.html) lets you search every line by speaker and action, except Odette's and Signora's.
