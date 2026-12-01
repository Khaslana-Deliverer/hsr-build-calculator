// Run with: node tests/calc.test.js
const fs = require("fs"), path = require("path"), assert = require("assert");
for (const f of ["data", "set-effects", "calc"]) (0, eval)(fs.readFileSync(path.join(__dirname, "../js", f + ".js"), "utf8"));
const K = HSR_CALC, D = HSR_DATA;
const near = (a, b, m) => assert(Math.abs(a - b) < 1e-6, `${m}: ${a} vs ${b}`);
const blank = () => ({
  char: "1308", cav: { mode: "4", a: "", b: "" }, pla: "", lc: { id: "", s: 1 }, extra: [], cond: {},
  pieces: D.mains.map(m => ({ main: Object.keys(m.options)[0], start: 4, subs: [0, 1, 2, 3].map(() => ({ s: "", n: 0 })) }))
});

// every effect points at a real set and has a known shape
for (const id in HSR_EFFECTS) { assert(K.setById[id], id); for (const e of HSR_EFFECTS[id]) assert(e.stats || e.choice || e.scale, id); }
for (const s of D.planar) for (const e of HSR_EFFECTS[s.id] || []) assert.equal(e.n, 2);
// every set with every control on computes to real numbers
for (const s of [...D.cavern, ...D.planar]) {
  const b = blank();
  if (D.planar.includes(s)) b.pla = s.id; else b.cav.a = s.id;
  for (const e of K.effects(b)) b.cond[e.key] = e.stacks ? e.stacks : e.choice ? 1 : true;
  for (const w of [0, 1, 2]) { const r = K.compute(b, w); for (const v of [...Object.values(r.menu), ...Object.values(r.battle)]) assert(Number.isFinite(v), s.name); }
}
for (const c of D.chars) { const b = blank(); b.char = c.key; assert(K.compute(b, 0).menu.HP > 0); }

// Acheron worked by hand
let b = blank();
b.pieces[2].main = "CRIT DMG"; b.pieces[3].main = "ATK%"; b.pieces[4].main = "Lightning DMG"; b.pieces[5].main = "ATK%";
b.pieces[0].subs[0] = { s: "CRIT Rate", n: 2 };
b.cav.a = "117"; b.pla = "306";
let lo = K.compute(b, 0).menu, hi = K.compute(b, 2).menu;
near(lo.ATK, 698.544 * (1 + .28 + .432 * 2) + 352.8, "ATK");
near(lo.HP, 1125.432 + 705.6, "HP");
near(lo["CRIT Rate"], .05 + .02592 * 3 + .04 + .08, "CRIT Rate low");
near(hi["CRIT Rate"], .05 + .0324 * 3 + .04 + .08, "CRIT Rate high");
near(lo["CRIT DMG"], .5 + .24 + .648, "CRIT DMG");
near(lo["Lightning DMG"], .08 + .3888, "Lightning");

// a threshold can be met by the high rolls and missed by the low rolls
b = blank(); b.pla = "301"; b.pieces[0].subs[0] = { s: "SPD", n: 5 }; b.pieces[1].subs[0] = { s: "SPD", n: 1 };
b.pieces[2].main = "CRIT Rate"; b.pieces[3].main = "ATK%"; b.pieces[4].main = "Wind DMG"; b.pieces[5].main = "Break Effect";
assert.equal(K.compute(b, 0).on["301-0"], false); // 101 + 12 + 4 = 117
assert.equal(K.compute(b, 2).on["301-0"], true);  // 101 + 15.6 + 5.2 = 121.8
near(K.compute(b, 2).battle.ATK, 698.544 * (1 + .28 + .432 + .12 + .12) + 352.8, "Space Sealing");
near(K.compute(b, 2).menu.ATK, 698.544 * (1 + .28 + .432 + .12) + 352.8, "menu leaves battle effects out");

// Pan-Cosmic scaling
b = blank(); b.char = "1005"; b.pla = "303"; b.pieces[2].main = "Effect Hit Rate"; b.pieces[4].main = "DEF%"; b.pieces[5].main = "Break Effect"; b.pieces[3].main = "SPD";
near(K.compute(b, 0).battle.ATK, D.chars.find(c => c.key === "1005").atk * (1 + .28 + .25 * (.18 + .10 + .432)) + 352.8, "Pan-Cosmic");
// Poet checks SPD before battle, after its own -8% (101 x 0.92 = 92.9)
b = blank(); b.cav.a = "124"; b.pieces[3].main = "ATK%";
assert.equal(K.compute(b, 0).on["124-0"], true);
assert.equal(K.compute(b, 0).on["124-1"], true);
// Max Energy set at its cap, and a character with no energy
b = blank(); b.char = "1014"; b.pla = "328"; near(K.compute(b, 0).battle["All DMG"], .32, "energy");
b.char = "1407"; assert(!K.compute(b, 0).battle["All DMG"]);
// Duran at full stacks
b = blank(); b.pla = "315"; b.cond["315-0"] = 5;
near(K.compute(b, 0).battle["CRIT DMG"], .5 + .24 + .25, "Duran CRIT DMG"); near(K.compute(b, 0).battle["Follow-Up DMG"], .25, "Duran Follow-Up");
// the same set picked twice in 2+2 counts once
b = blank(); b.cav = { mode: "22", a: "104", b: "104" }; near(K.compute(b, 0).menu["Ice DMG"], .10, "2+2");
// every Light Cone computes at every Superimposition
for (const l of D.cones) for (const s of [1, 2, 3, 4, 5]) { const x = blank(); x.lc = { id: l.id, s }; x.char = D.chars.find(c => c.path === l.path).key; for (const v of Object.values(K.compute(x, 1).battle)) assert(Number.isFinite(v), l.name); }
// Light Cone base is multiplied, passive needs a matching Path, extras are added
const cone = n => D.cones.find(c => c.name === n);
const patience = cone("Patience Is All You Need"), dawn = cone("Thus Burns the Dawn");
b = blank(); b.lc = { id: patience.id, s: 5 }; near(K.compute(b, 0).menu["All DMG"], .4, "S5 passive");
b.lc = { id: dawn.id, s: 1 }; b.pieces[3].main = "ATK%"; near(K.compute(b, 0).menu.SPD, 101, "wrong Path gives no passive");
b.char = "1408"; b.pieces[3].main = "ATK%"; near(K.compute(b, 0).menu.SPD, K.charByKey["1408"].spd + K.charByKey["1408"].traces.SPD + 12, "base SPD");
b = blank(); b.lc = { id: patience.id, s: 1 }; b.extra = [{ s: "ATK%", v: 10 }, { s: "ATK", v: 50 }]; b.pieces[2].main = "CRIT Rate"; b.pieces[3].main = "SPD"; b.pieces[4].main = "DEF%"; b.pieces[5].main = "DEF%";
near(K.compute(b, 0).menu.ATK, (698.544 + patience.atk) * 1.38 + 352.8 + 50, "Light Cone");
// tidy
const p = K.tidy({ main: "CRIT Rate", start: 3, subs: [{ s: "CRIT Rate", n: 2 }, { s: "SPD", n: 5 }, { s: "SPD", n: 1 }, { s: "HP", n: 2 }] }, 2);
assert.deepEqual(p.subs.map(s => s.s), ["", "SPD", "", "HP"]); assert.equal(K.used(p), 4);
console.log("all calculator tests passed");
