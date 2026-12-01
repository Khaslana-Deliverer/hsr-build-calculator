// Conditional parts of relic set effects that change the WEARER's own stats.
// Plain stat bonuses come from js/data.js. Set id -> list of effects:
//   n       pieces needed (2 or 4)
//   label   text beside the control (missing = always on)
//   stats   what it gives
//   auto    {stat, min} or {stat, below}: switches itself on from the computed stat
//   pre     the auto check uses stats from before battle
//   manual  needs the switch AND the auto check
//   stacks  number control; stats are per stack; atMax = extra at full stacks
//   choice  list of [label, stats]
//   scale   gives `rate` x stat (minus `over`), up to `cap`
globalThis.HSR_EFFECTS = {
  102: [{ n: 4, stats: { "Basic ATK DMG": .10 } }],
  103: [{ n: 4, stats: { "Shield Strength": .20 } }],
  104: [{ n: 4, label: "After Ultimate", stats: { "CRIT DMG": .25 } }],
  105: [{ n: 4, label: "Attack or hit stacks", stacks: 5, stats: { "ATK%": .05 } }],
  106: [{ n: 2, stats: { "DMG Reduction": .08 } }],
  107: [{ n: 4, stats: { "Skill DMG": .12 } }, { n: 4, label: "Next attack after Ultimate", stats: { "Fire DMG": .12 } }],
  108: [{ n: 4, stats: { "DEF Ignore": .10 } }, { n: 4, label: "Target has Quantum Weakness", stats: { "DEF Ignore": .10 } }],
  109: [{ n: 4, label: "After Skill", stats: { "ATK%": .20 } }],
  112: [{ n: 4, label: "Target is debuffed", stats: { "CRIT Rate": .10 } }, { n: 4, label: "Target is Imprisoned", stats: { "CRIT DMG": .20 } }],
  113: [{ n: 4, label: "Hit or HP consumed stacks", stacks: 2, stats: { "CRIT Rate": .08 } }],
  114: [{ n: 4, label: "After Ultimate on an ally", stats: { "SPD%": .12 } }],
  115: [{ n: 2, stats: { "Follow-Up DMG": .20 } }, { n: 4, label: "Follow-Up hit stacks", stacks: 8, stats: { "ATK%": .06 } }],
  116: [{ n: 4, label: "DoTs on target", stacks: 3, stats: { "DEF Ignore": .06 } }],
  117: [{ n: 2, label: "Target is debuffed", stats: { "All DMG": .12 } },
        { n: 4, label: "Debuffs on target", choice: [["0 to 1", {}], ["2", { "CRIT DMG": .08 }], ["3 or more", { "CRIT DMG": .12 }], ["0 to 1, after inflicting one", { "CRIT Rate": .04 }], ["2, after inflicting one", { "CRIT Rate": .04, "CRIT DMG": .16 }], ["3 or more, after inflicting one", { "CRIT Rate": .04, "CRIT DMG": .24 }]] }],
  118: [{ n: 4, label: "After Ultimate on an ally", stats: { "Break Effect": .30 } }],
  119: [{ n: 4, label: "Break Effect 150% or more", auto: { stat: "Break Effect", min: 1.5 }, stats: { "Break DEF Ignore": .10 } },
        { n: 4, label: "Break Effect 250% or more", auto: { stat: "Break Effect", min: 2.5 }, stats: { "Super Break DEF Ignore": .15 } }],
  120: [{ n: 4, label: "After Follow-Up ATK", stats: { "Ultimate DMG": .36 } }],
  122: [{ n: 4, stats: { "Skill DMG": .20, "Ultimate DMG": .20 } }, { n: 4, label: "Next Skill after Ultimate", stats: { "Skill DMG": .25 } }],
  123: [{ n: 4, label: "Memosprite on the field", stats: { "SPD%": .06 } }, { n: 4, label: "Memosprite attacked", stats: { "CRIT DMG": .30 } }],
  124: [{ n: 4, label: "SPD below 110 before battle", auto: { stat: "SPD", below: 110 }, pre: true, stats: { "CRIT Rate": .20 } },
        { n: 4, label: "SPD below 95 before battle", auto: { stat: "SPD", below: 95 }, pre: true, stats: { "CRIT Rate": .12 } }],
  125: [{ n: 4, label: "Gentle Rain active", stats: { "SPD%": .06, "CRIT DMG": .15 } }],
  126: [{ n: 4, label: "2 Help used by Ultimate", stats: { "ATK%": .48 } }],
  127: [{ n: 4, label: "Memosprite out, after Basic or Skill", stats: { "HP%": .24, "All DMG": .15 } }],
  128: [{ n: 2, stats: { "Shield Strength": .10 } }, { n: 4, stats: { "Shield Strength": .12 } }, { n: 4, label: "Holding the wearer's Shield", stats: { "CRIT DMG": .15 } }],
  129: [{ n: 4, stats: { "Elation DEF Ignore": .10 } }, { n: 4, label: "Punchline stacks (1 per 5)", stacks: 10, stats: { "Elation DEF Ignore": .01 } }],
  130: [{ n: 4, label: "SPD 120 or more before battle", auto: { stat: "SPD", min: 120 }, pre: true, stats: { "CRIT Rate": .10 } },
        { n: 4, label: "SPD 160 or more before battle", auto: { stat: "SPD", min: 160 }, pre: true, stats: { "CRIT Rate": .08 } },
        { n: 4, label: "Elation Skill used", stats: { "Elation": .10 } }],
  131: [{ n: 4, label: "Stacks", stacks: 3, stats: { "Skill DMG": .18, "Ultimate DMG": .18 } }],
  132: [{ n: 4, label: "Target's DEF is reduced", stats: { "CRIT DMG": .28 } }, { n: 4, label: "Comburent active", stats: { "All DMG": .15 } }],
  133: [{ n: 4, label: "10 or more Certified Banger", stats: { "CRIT DMG": .12 } }],
  134: [{ n: 4, stats: { "Basic ATK DMG": .36 } }, { n: 4, label: "After Basic ATK", stats: { "ATK%": .20 } }],
  301: [{ n: 2, label: "SPD 120 or more", auto: { stat: "SPD", min: 120 }, stats: { "ATK%": .12 } }],
  302: [{ n: 2, label: "SPD 120 or more", auto: { stat: "SPD", min: 120 }, stats: { "ATK%": .08 } }],
  303: [{ n: 2, label: "ATK from Effect Hit Rate", scale: { from: "Effect Hit Rate", rate: .25, cap: .25, to: "ATK%" } }],
  304: [{ n: 2, label: "Effect Hit Rate 50% or more", auto: { stat: "Effect Hit Rate", min: .5 }, stats: { "DEF%": .15 } }],
  305: [{ n: 2, label: "First attack, with CRIT DMG 120% or more", manual: true, auto: { stat: "CRIT DMG", min: 1.2 }, stats: { "CRIT Rate": .60 } }],
  306: [{ n: 2, label: "CRIT Rate 50% or more", auto: { stat: "CRIT Rate", min: .5 }, stats: { "Ultimate DMG": .15, "Follow-Up DMG": .15 } }],
  307: [{ n: 2, label: "SPD 145 or more", auto: { stat: "SPD", min: 145 }, stats: { "Break Effect": .20 } }],
  309: [{ n: 2, label: "CRIT Rate 70% or more", auto: { stat: "CRIT Rate", min: .7 }, stats: { "Basic ATK DMG": .20, "Skill DMG": .20 } }],
  310: [{ n: 2, label: "Effect RES 30% or more", auto: { stat: "Effect RES", min: .3 }, stats: { "CRIT DMG": .10 } }],
  311: [{ n: 2, label: "SPD 135 or more", auto: { stat: "SPD", min: 135 }, stats: { "All DMG": .12 } }, { n: 2, label: "SPD 160 or more", auto: { stat: "SPD", min: 160 }, stats: { "All DMG": .06 } }],
  313: [{ n: 2, label: "Enemies defeated", stacks: 10, stats: { "CRIT DMG": .04 } }],
  314: [{ n: 2, label: "Teammate on the same Path", stats: { "CRIT Rate": .12 } }],
  315: [{ n: 2, label: "Merit stacks", stacks: 5, stats: { "Follow-Up DMG": .05 }, atMax: { "CRIT DMG": .25 } }],
  316: [{ n: 2, label: "Hit a Fire-weak target", stats: { "Break Effect": .40 } }],
  318: [{ n: 2, label: "Summon on the field", stats: { "CRIT DMG": .32 } }],
  319: [{ n: 2, label: "Max HP 5,000 or more", auto: { stat: "HP", min: 5000 }, stats: { "CRIT DMG": .28 } }],
  320: [{ n: 2, label: "SPD 135 or more", auto: { stat: "SPD", min: 135 }, stats: { "Outgoing Healing": .12 } }, { n: 2, label: "SPD 180 or more", auto: { stat: "SPD", min: 180 }, stats: { "Outgoing Healing": .08 } }],
  321: [{ n: 2, label: "Allies on the field", choice: [["4", {}], ["5", { "All DMG": .09 }], ["6", { "All DMG": .18 }], ["7", { "All DMG": .27 }], ["8 or more", { "All DMG": .36 }], ["3", { "All DMG": .12 }], ["2", { "All DMG": .24 }], ["1", { "All DMG": .36 }]] }],
  322: [{ n: 2, label: "ATK 2,400 or more", auto: { stat: "ATK", min: 2400 }, stats: { "DoT DMG": .12 } }, { n: 2, label: "ATK 3,600 or more", auto: { stat: "ATK", min: 3600 }, stats: { "DoT DMG": .12 } }],
  323: [{ n: 2, label: "Memosprite on the field", stats: { "SPD%": .08 } }],
  324: [{ n: 2, label: "3 Skill Points used in one turn", stats: { "CRIT DMG": .32 } }],
  325: [{ n: 2, label: "Elation 40% or more", auto: { stat: "Elation", min: .4 }, stats: { "CRIT DMG": .20 } }, { n: 2, label: "Elation 80% or more", auto: { stat: "Elation", min: .8 }, stats: { "CRIT DMG": .12 } }],
  326: [{ n: 2, label: "After Follow-Up ATK", stats: { "ATK%": .24 } }, { n: 2, label: "Enemy defeated", stats: { "CRIT DMG": .12 } }],
  327: [{ n: 2, label: "Wearer and a teammate are Trailblaze Companions", stats: { "CRIT DMG": .32 } }],
  328: [{ n: 2, label: "DMG from Max Energy over 200", scale: { from: "Max Energy", over: 200, rate: .002, cap: .32, to: "All DMG" } }],
  330: [{ n: 2, label: "SPD 145 or more", auto: { stat: "SPD", min: 145 }, stats: { "Break Effect": .18 } }]
};
