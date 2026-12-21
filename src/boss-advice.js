// What the swap screen says about the next boss: what a team must bring, and what helps.
// `required` is only for things a team can't win without, whoever does them. A single character is never required.
// `who` names everyone who does the job. With `all`, the team needs one different character from each list.
// `only` is shown when the mouse rests on that portrait.
// The lists only hold who can do a job today. Add every new character to each job they can do, and write the notes about the job, not about one character.
// tests/boss-advice.test.cjs checks the lists against the real rules.
(function () {
  const { ENEMIES } = window.GTD;

  const JOBS = {
    // Barbara and Ningguang reach flyers too, but do far too little damage to count.
    air: { name: 'Hits flyers', who: ['childe', 'ganyu', 'chasca', 'kokomi', 'nahida', 'columbina', 'klee', 'amber', 'aether'], only: { aether: 'not with Anemo, Geo or Pyro' } },
    heal: { name: 'Healer', who: ['barbara', 'bennett', 'kokomi'] },
    last: { name: 'Healer or shielder', who: ['barbara', 'bennett', 'kokomi', 'zhongli'] },
    warm: { name: 'Pyro', who: ['klee', 'bennett', 'amber', 'aether'], only: { amber: 'from level 3', aether: 'with Pyro' } },
    cool: { name: 'Cryo', who: ['kaeya', 'aether'], only: { aether: 'with Cryo' } },
    near: { name: 'Melee', who: ['keqing', 'zhongli', 'kaeya', 'bennett', 'childe', 'aether'] },
    notCryo: { name: 'Damage other than Cryo', who: ['arlecchino', 'chasca', 'childe', 'columbina', 'keqing', 'klee', 'nahida', 'zhongli', 'aether'] },
    heat: { name: 'Pyro damage', who: ['arlecchino', 'klee', 'amber', 'aether'] },
    wind: { name: 'Anemo damage', who: ['chasca', 'aether'], only: { aether: 'with Anemo' } },
    freeze: { name: 'Hydro and Cryo', all: [['barbara', 'childe', 'columbina', 'kokomi', 'aether'], ['kaeya', 'ganyu', 'aether']] },
  };

  // By the boss's id in ENEMIES, so it still fits when waves move. Bosses who are only stand-ins have no advice yet.
  // A note is a few words at most. Flyers get none: the player finds out themselves when they come.
  const ADVICE = {
    childe: { recommended: [['last']] },
    signora: { recommended: [['heal', 'closes wounds'], ['warm', 'thaws your team'], ['cool', 'cools your team']] },
    scaramouche: { required: [['air']], recommended: [['heal', 'calms anger']] },
    arlecchino: { recommended: [['heal', 'pays off Bonds'], ['near', 'she blocks far shots']] },
    capitano: { recommended: [['notCryo', 'he resists Cryo'], ['last']] },
    sandrone: { recommended: [['heat', 'overheats her machines'], ['heal']] },
    dottore: { recommended: [['freeze', 'ends mind control'], ['last']] },
    exalted_master: { recommended: [['last']] },
    regrator: { recommended: [['freeze', 'shuts off his guns'], ['last']] },
    pulcinella: { recommended: [['last']] },
    pierro: { recommended: [['last'], ['wind', "clears Pierro's fog"]] },
    tsaritsa: { recommended: [['heal']] },
  };

  // Everything to show for the waves until the next swap. Flyers on the way always require someone who hits them,
  // because they pass everyone else and end the run. The list is empty for a stand-in without flyers.
  function forChapter(chapter) {
    // A chapter can hold several bosses. Each job is listed once, with the note of whoever has one.
    const told = chapter.filter(w => w.boss).flatMap(w => ADVICE[w.groups.find(g => ADVICE[g.type])?.type] ?? []);
    const once = list => [...new Map(list.sort((a, b) => !!a[1] - !!b[1]).map(item => [item[0], item])).values()];
    const [required, recommended] = ['required', 'recommended'].map(kind => once(told.flatMap(advice => advice[kind] ?? [])));
    const flyers = chapter.some(({ groups }) => groups.some(g => ENEMIES[g.type]?.airborne && !ENEMIES[g.type].object));
    const needed = flyers && !required.some(([job]) => job === 'air') ? [['air'], ...required] : required;
    const item = kind => ([job, note = '']) => ({ kind, job, note, ...JOBS[job] });
    return [...needed.map(item('required')), ...recommended.map(item('recommended'))];
  }

  // Told before the waves where the Wild Hunt may show up. Never which wave, and nothing about Rerir's.
  function huntWarning(chapter, weakened) {
    if (!chapter.some(wave => wave.hunt)) return null;
    return { name: 'The Wild Hunt may appear', note: weakened ? 'Weaker since Rerir fell' : 'They kneel, then get up again' };
  }

  const helpers = ({ who, all }) => who ?? [...new Set(all.flat())];
  function isMet({ who, all }, team) {
    const fill = ([list, ...rest], free) => !list || list.some(id => free.includes(id) && fill(rest, free.filter(other => other !== id)));
    return fill(all ?? [who], team);
  }

  window.GTD.BOSS_ADVICE = { JOBS, ADVICE, forChapter, huntWarning, helpers, isMet };
})();
