// All the math. No page code in here, so it can be tested on its own (tests/calc.test.js).
globalThis.HSR_CALC = (() => {
  const D = globalThis.HSR_DATA, FX = globalThis.HSR_EFFECTS;
  const ELEMENTS = ["Physical", "Fire", "Ice", "Lightning", "Wind", "Quantum", "Imaginary"];
  const FLAT = new Set(["HP", "ATK", "DEF", "SPD"]);
  const SUBS = Object.keys(D.subs);
  const charByKey = Object.fromEntries(D.chars.map(c => [c.key, c]));
  const coneById = Object.fromEntries(D.cones.map(c => [c.id, c]));
  const setById = Object.fromEntries([...D.cavern, ...D.planar].map(s => [s.id, s]));
  const maxUpgrades = p => p.start + 1;
  const used = p => p.subs.reduce((a, s) => a + s.n, 0);
  // which: 0 all low rolls, 1 average, 2 all high rolls
  const subValue = (stat, n, which) => stat ? D.subs[stat][which] * (1 + n) : 0;

  function addAll(to, from, k = 1) { for (const s in from) to[s] = (to[s] || 0) + from[s] * k; }

  const coneWorks = b => !!coneById[b.lc.id] && coneById[b.lc.id].path === charByKey[b.char].path;
  function activeSets(b) {
    const out = [], c = b.cav;
    if (c.mode === "4") { if (c.a) out.push([c.a, 4]); }
    else {
      if (c.a) out.push([c.a, 2]);
      if (c.b && c.b !== c.a) out.push([c.b, 2]);
    }
    if (b.pla) out.push([b.pla, 2]);
    return out;
  }
  function effects(b) {
    const out = [];
    for (const [id, n] of activeSets(b))
      (FX[id] || []).forEach((e, i) => { if (e.n <= n) out.push({ ...e, key: id + "-" + i, setName: setById[id].name }); });
    return out;
  }
  function resolve(b, bag) {
    const c = charByKey[b.char], g = s => bag[s] || 0, r = {};
    const lc = coneById[b.lc.id] || { hp: 0, atk: 0, def: 0 };
    const base = { HP: c.hp + lc.hp, ATK: c.atk + lc.atk, DEF: c.def + lc.def, SPD: c.spd + g("Base SPD") };
    for (const s of ["HP", "ATK", "DEF", "SPD"]) r[s] = base[s] * (1 + g(s + "%")) + g(s);
    for (const s in bag) if (!(s in r) && s !== "Base SPD" && !/^(HP|ATK|DEF|SPD)%$/.test(s)) r[s] = bag[s];
    r["CRIT Rate"] = c.cr + g("CRIT Rate");
    r["CRIT DMG"] = c.cd + g("CRIT DMG");
    r["Energy Regen Rate"] = 1 + g("Energy Regen Rate");
    r["Max Energy"] = c.energy || 0;
    return r;
  }
  function compute(b, which) {
    const bag = {};
    addAll(bag, charByKey[b.char].traces);
    const lc = coneById[b.lc.id];
    if (lc && coneWorks(b)) addAll(bag, lc.stats[b.lc.s - 1]); // passives need a matching Path
    b.pieces.forEach((p, i) => {
      const v = D.mains[i].options[p.main];
      if (v) addAll(bag, { [p.main]: v });
      p.subs.forEach(s => { if (s.s) addAll(bag, { [s.s]: subValue(s.s, s.n, which) }); });
    });
    for (const [id, n] of activeSets(b)) {
      addAll(bag, setById[id].s2);
      if (n === 4) addAll(bag, setById[id].s4 || {});
    }
    b.extra.forEach(e => { if (e.s && e.v) addAll(bag, { [e.s]: FLAT.has(e.s) ? e.v : e.v / 100 }); });
    const menu = resolve(b, bag);

    // Battle: switches first, then stat checks, repeated until nothing changes.
    const list = effects(b), withSwitches = { ...bag }, EPS = 1e-9;
    for (const e of list) {
      const v = b.cond[e.key];
      if (e.auto || e.scale) continue;
      if (!e.label) addAll(withSwitches, e.stats);
      else if (e.stacks) {
        const k = Math.max(0, Math.min(e.stacks, v || 0));
        addAll(withSwitches, e.stats, k);
        if (e.atMax && k === e.stacks) addAll(withSwitches, e.atMax);
      } else if (e.choice) addAll(withSwitches, (e.choice[v || 0] || e.choice[0])[1]);
      else if (v) addAll(withSwitches, e.stats);
    }
    let battle = resolve(b, withSwitches), on = {}, last = "";
    for (let i = 0; i < 6; i++) {
      const cur = { ...withSwitches };
      on = {};
      for (const e of list) {
        if (e.auto) {
          const x = (e.pre ? menu : battle)[e.auto.stat] || 0;
          const ok = e.auto.min !== undefined ? x >= e.auto.min - EPS : x < e.auto.below - EPS;
          on[e.key] = ok && (!e.manual || !!b.cond[e.key]);
          if (on[e.key]) addAll(cur, e.stats);
        } else if (e.scale) {
          const x = Math.max(0, (battle[e.scale.from] || 0) - (e.scale.over || 0));
          const v = Math.min(e.scale.cap, x * e.scale.rate);
          on[e.key] = v;
          if (v) addAll(cur, { [e.scale.to]: v });
        }
      }
      battle = resolve(b, cur);
      const sig = JSON.stringify(on);
      if (sig === last) break;
      last = sig;
    }
    return { menu, battle, on };
  }
  // Keeps a piece legal: no repeated substats, none matching the main stat, no extra upgrades.
  function tidy(p, i) {
    const opts = Object.keys(D.mains[i].options);
    if (!opts.includes(p.main)) p.main = opts[0];
    p.start = p.start === 3 ? 3 : 4;
    const seen = new Set([p.main]);
    for (const s of p.subs) {
      if (!SUBS.includes(s.s) || seen.has(s.s)) { s.s = ""; s.n = 0; }
      if (s.s) seen.add(s.s);
      s.n = Math.max(0, Math.min(5, Math.floor(s.n) || 0));
    }
    for (let k = 3; k >= 0; k--) {
      const over = used(p) - maxUpgrades(p);
      if (over > 0) p.subs[k].n -= Math.min(over, p.subs[k].n);
    }
    return p;
  }
  return { ELEMENTS, FLAT, SUBS, charByKey, setById, coneById, coneWorks, maxUpgrades, used, subValue, activeSets, effects, compute, tidy };
})();
