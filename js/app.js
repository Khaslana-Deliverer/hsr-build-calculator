// The page: draws the build, reacts to clicks, saves to this browser.
(() => {
  const D = HSR_DATA, K = HSR_CALC;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const STORE = "hsr-build-calculator", EXTRA = [
    "HP%", "ATK%", "DEF%", "SPD%", "HP", "ATK", "DEF", "SPD", "CRIT Rate", "CRIT DMG", "Break Effect", "Effect Hit Rate", "Effect RES", "Energy Regen Rate",
    "Outgoing Healing", "Elation", "All DMG", "Basic ATK DMG", "Skill DMG", "Ultimate DMG", "Follow-Up DMG", "DoT DMG", "DEF Ignore", ...K.ELEMENTS.map(e => e + " DMG")];
  const CORE = ["HP", "ATK", "DEF", "SPD", "CRIT Rate", "CRIT DMG", "Break Effect", "Effect Hit Rate", "Effect RES", "Energy Regen Rate", "Outgoing Healing", "Elation"];
  let view = "battle", b, msgTimer;
  const REC = (globalThis.HSR_REC || { chars: {} });
  // Recommended relics for the chosen character (from Fribbels HSR Optimizer, see tools/build_recommended.py).
  const rec = () => REC.chars[b.char] || { subs: [], mains: {}, four: [], two: [], planar: [] };
  const star = (on, t) => (on ? "★ " : "") + t; // thin space keeps the box narrow

  const trunc = (x, k) => Math.floor(x * k + 1e-6) / k;
  // Matches the game: rounds down.
  const show = (s, v) => s === "SPD" ? trunc(v, 10).toFixed(1) : K.FLAT.has(s) ? Math.floor(v + 1e-6).toLocaleString("en-US") : trunc(v * 100, 10).toFixed(1) + "%";
  const exact = (s, v) => K.FLAT.has(s) ? v.toFixed(2) : (v * 100).toFixed(2) + "%";

  function emptyBuild() {
    return {
      name: "", char: "1308", eid: 0, cav: { mode: "4", a: "", b: "" }, pla: "", lc: { id: "", s: 1 }, extra: [], cond: {},
      pieces: D.mains.map(m => ({ main: Object.keys(m.options)[0], start: 4, subs: [0, 1, 2, 3].map(() => ({ s: "", n: 0 })) }))
    };
  }
  function sampleBuild() {
    const x = emptyBuild();
    x.name = "Sample build"; x.cav.a = "117"; x.pla = "306"; x.lc = { id: (D.cones.find(c => c.name === "Along the Passing Shore") || { id: "" }).id, s: 1 };
    const P = [["HP", 4, "CRIT Rate 2,CRIT DMG 2,SPD 1,ATK% 0"], ["ATK", 4, "CRIT Rate 1,CRIT DMG 3,SPD 0,HP 1"], ["CRIT DMG", 3, "CRIT Rate 3,ATK% 1,SPD 0,Effect RES 0"],
      ["SPD", 4, "CRIT Rate 2,CRIT DMG 2,ATK% 1,DEF 0"], ["Lightning DMG", 4, "CRIT Rate 1,CRIT DMG 1,SPD 2,ATK% 1"], ["ATK%", 4, "CRIT Rate 2,CRIT DMG 1,Break Effect 0,SPD 2"]];
    x.pieces = P.map(([main, start, t]) => ({ main, start, subs: t.split(",").map(q => ({ s: q.slice(0, q.lastIndexOf(" ")), n: +q.slice(q.lastIndexOf(" ") + 1) })) }));
    return x;
  }
  // Turns anything loaded from storage into a valid build.
  function clean(x) {
    const d = emptyBuild();
    if (!x || typeof x !== "object") return d;
    d.name = String(x.name || "").slice(0, 40);
    if (K.charByKey[x.char]) d.char = x.char;
    d.eid = Math.min(6, Math.max(0, Math.floor(+x.eid) || 0));
    const cav = id => D.cavern.some(s => s.id === id) ? id : "";
    if (x.cav) d.cav = { mode: x.cav.mode === "22" ? "22" : "4", a: cav(x.cav.a), b: cav(x.cav.b) };
    d.pla = D.planar.some(s => s.id === x.pla) ? x.pla : "";
    if (x.lc && K.coneById[x.lc.id]) d.lc = { id: x.lc.id, s: Math.min(5, Math.max(1, Math.floor(+x.lc.s) || 1)) };
    d.extra = (Array.isArray(x.extra) ? x.extra : []).filter(e => e && EXTRA.includes(e.s)).slice(0, 20).map(e => ({ s: e.s, v: +e.v || 0 }));
    if (x.cond && typeof x.cond === "object") for (const k in x.cond) d.cond[k] = typeof x.cond[k] === "number" ? x.cond[k] : !!x.cond[k];
    d.pieces = d.pieces.map((p, i) => {
      const q = (x.pieces || [])[i] || {};
      return K.tidy({ main: q.main, start: q.start, subs: [0, 1, 2, 3].map(k => ({ s: "", n: 0, ...((q.subs || [])[k] || {}) })) }, i);
    });
    return d;
  }
  const readStore = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
  function writeStore(patch) { try { localStorage.setItem(STORE, JSON.stringify({ ...readStore(), ...patch })); return true; } catch { return false; } }
  const savedBuilds = () => { const s = readStore().saved; return s && typeof s === "object" ? s : {}; };
  function say(t) { $("status").textContent = t; clearTimeout(msgTimer); msgTimer = setTimeout(() => { $("status").textContent = ""; }, 5000); }

  const img = (src, cls, alt = "") => `<img src="img/${esc(src)}.webp" class="${cls}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
  const STAT_ICONS = new Set(["HP", "ATK", "DEF", "SPD", "CRIT Rate", "CRIT DMG", "Break Effect", "Effect Hit Rate", "Effect RES", "Energy Regen Rate", "Outgoing Healing", ...K.ELEMENTS.map(e => e + " DMG")]);
  const statIcon = s => { const q = s.replace(/%$/, ""); return STAT_ICONS.has(q) ? img("stat/" + q.replace(/ /g, "-"), "i-stat") : `<span class="i-stat"></span>`; };
  const charId = c => c.key.replace("e", "");
  const hasEnhanced = c => !!K.charByKey[charId(c) + "e"];
  const charLabel = c => c.name + (c.version === "Enhanced" ? " (Enhanced)" : "");
  const pick = (id, label, pic, title, sub, cls = "") => `<button type="button" class="pick ${cls}" id="${id}" data-pick="${id}" aria-haspopup="dialog" aria-label="${esc(label)}: ${esc(title)}. Change">${pic}<span class="pick-t"><b>${esc(title)}</b><span>${esc(sub)}</span></span><span class="pick-c">Change</span></button>`;
  const opt = (v, t, sel, dis) => `<option value="${esc(v)}"${sel ? " selected" : ""}${dis ? " disabled" : ""}>${esc(t)}</option>`;

  function drawCharacter() {
    const c = K.charByKey[b.char];
    $("character").innerHTML = `<h2>Character</h2>
      <div class="hero">${img("charbig/" + charId(c), "i-big", charLabel(c))}</div>
      ${pick("pick-char", "Character", img("char/" + charId(c), "i-tile"), c.name, c.rarity + "-star")}
      ${hasEnhanced(c) ? `<div class="seg" role="group" aria-label="Character version"><button type="button" id="ver-s" data-ver="" aria-pressed="${c.version !== "Enhanced"}">Original</button><button type="button" id="ver-e" data-ver="e" aria-pressed="${c.version === "Enhanced"}">Enhanced</button></div>` : ""}
      <div class="facts"><span class="tag ${c.element}">${img("element/" + c.element, "i-stat")}${c.element}</span><span class="tag">${img("path/" + c.path, "i-stat")}${esc(c.path)}</span><span>${c.energy ? "Energy " + c.energy : "No Energy"}</span></div>
      <div class="four">${[["HP", c.hp], ["ATK", c.atk], ["DEF", c.def], ["SPD", c.spd]].map(([s, v]) => `<div><b>${Math.floor(v)}</b><span>Base ${s}</span></div>`).join("")}</div>
      <p class="small"><span class="muted">Small traces, included:</span> ${Object.entries(c.traces).map(([s, v]) => esc(s) + " +" + (K.FLAT.has(s) ? v : +(v * 100).toFixed(1) + "%")).join(", ")}</p>
      <details id="major"><summary>Large traces (${c.major.length}), not included in stats</summary><dl>${c.major.map(m => `<div class="trace">${img("trace/" + m.icon, "i-trace")}<div><dt>${esc(m.name)} <span class="muted small">${esc(m.unlock)}</span></dt><dd>${esc(m.effect)}</dd></div></div>`).join("")}</dl></details>
      ${drawEidolons(c)}`;
  }
  // Eidolon level and what each one does. Effects are listed, not added to the stats.
  function drawEidolons(c) {
    const e = b.eid;
    return `<h3>Eidolons</h3>
      <label class="field si"><span>Eidolon <b id="eid-val">E${e}</b></span><input type="range" id="eid" min="0" max="6" step="1" value="${e}" aria-valuetext="E${e}">
        <span class="si-ticks" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6].map(i => `<i${i === e ? ' class="on"' : ""}>E${i}</i>`).join("")}</span></label>
      <details id="eids"><summary>What each Eidolon does${e ? ` (${e} active)` : ""}</summary><dl>${c.eid.map((x, i) => `<div class="trace${i < e ? "" : " off"}">${img("eidolon/" + x.icon, "i-trace")}<div><dt>E${i + 1} ${esc(x.name)}${i < e ? ` <span class="rec small">Active</span>` : ""}</dt><dd>${esc(x.text).replace(/\n/g, "<br>")}</dd></div></div>`).join("")}</dl></details>
      <p class="small muted">Eidolon effects are not added to the stats. Add any stat bonus under Extra bonuses.</p>`;
  }
  function drawCone() {
    const l = K.coneById[b.lc.id], c = K.charByKey[b.char], works = K.coneWorks(b);
    const st = l ? Object.entries(l.stats[b.lc.s - 1]).map(([s, v]) => esc(s) + " +" + (s === "Base SPD" ? v : +(v * 100).toFixed(2) + "%")).join(", ") : "";
    $("cone").innerHTML = `<h2>Light Cone</h2>
      ${l ? pick("pick-lc", "Light Cone", img("lc/" + l.id, "i-tile"), l.name, `${l.rarity}-star, ${l.path}`) : pick("pick-lc", "Light Cone", `<span class="i-tile"></span>`, "None", "Choose a Light Cone")}
      ${l ? `<label class="field si"><span>Superimposition <b id="lc-s-val">S${b.lc.s}</b></span><input type="range" id="lc-s" min="1" max="5" step="1" value="${b.lc.s}" aria-valuetext="S${b.lc.s}">
        <span class="si-ticks" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => `<i${i === b.lc.s ? ' class="on"' : ""}>S${i}</i>`).join("")}</span></label>
      <p class="small muted">Level 80: HP ${Math.floor(l.hp)}, ATK ${Math.floor(l.atk)}, DEF ${Math.floor(l.def)}</p>
      <div class="effect"><p><b>${esc(l.skill)}:</b> ${esc(l.text[b.lc.s - 1])}</p></div>
      ${works ? `<p class="small">${st ? `<span class="muted">Included in stats:</span> ${st}.` : `<span class="muted">Nothing is always on.</span>`} <span class="muted">Add conditional parts below.</span></p>` : `<p class="small over">${esc(c.name)} follows ${esc(c.path)}, so this passive is off. Only base stats count.</p>`}` : ""}`;
  }
  function drawSets() {
    const four = b.cav.mode === "4", A = K.setById[b.cav.a], B = K.setById[b.cav.b], P = K.setById[b.pla];
    const set = (id, label, s) => pick(id, label, s ? img("set/" + s.id, "i-tile") : `<span class="i-tile"></span>`, s ? s.name : "None", label);
    const text = (n, t) => `<p><b>${n}-piece:</b> ${esc(t)}</p>`;
    $("sets").innerHTML = `<h2>Relic sets</h2>
      <div class="seg" role="group" aria-label="Cavern set type"><button type="button" id="mode-4" data-mode="4" aria-pressed="${four}">4-piece</button><button type="button" id="mode-22" data-mode="22" aria-pressed="${!four}">2 + 2</button></div>
      ${four ? set("pick-cav-a", "Cavern set", A) : set("pick-cav-a", "First 2-piece", A) + set("pick-cav-b", "Second 2-piece", B)}
      <div class="effect">${A ? text(2, A.two) + (four ? text(4, A.four) : "") : ""}${!four && B ? text(2, B.two) : ""}</div>
      ${set("pick-pla", "Planar set", P)}
      <div class="effect">${P ? text(2, P.two) : ""}</div>
      ${recLine()}
      <div class="conds" id="conds"></div>`;
  }
  // One line naming the recommended sets, so they show without opening the picker.
  function recLine() {
    const r = rec(), n = id => esc(K.setById[id].name), parts = [];
    if (r.four.length) parts.push(r.four.map(n).join(" or ") + " (4-piece)");
    if (r.two.length) parts.push(r.two.map(n).join(" + ") + " (2 + 2)");
    if (r.planar.length) parts.push(r.planar.map(n).join(" or ") + " (planar)");
    return parts.length ? `<p class="small"><span class="rec">★ Recommended:</span> ${parts.join("; ")}.</p>` : "";
  }
  function drawConds(res) {
    const list = K.effects(b).filter(e => e.label);
    if (!$("conds")) return;
    $("conds").innerHTML = list.length ? `<h3>In battle</h3>` + list.map(e => {
      const id = "cond-" + e.key, v = b.cond[e.key];
      let ctl = "";
      if (e.stacks) ctl = `<select id="${id}" data-cond="${e.key}">${Array.from({ length: e.stacks + 1 }, (_, i) => opt(i, i, (v || 0) === i)).join("")}</select>`;
      else if (e.choice) ctl = `<select id="${id}" data-cond="${e.key}">${e.choice.map((c, i) => opt(i, c[0], (v || 0) === i)).join("")}</select>`;
      else {
        if (!e.auto && !e.scale || e.manual) ctl = `<input type="checkbox" id="${id}" data-cond="${e.key}"${v ? " checked" : ""}>`;
        if (e.scale) ctl += `<span class="auto on">+${(res[0].on[e.key] * 100).toFixed(1)}%${res[2].on[e.key] - res[0].on[e.key] > 1e-9 ? " to " + (res[2].on[e.key] * 100).toFixed(1) + "%" : ""}</span>`;
        else if (e.auto) {
          const k = [0, 1, 2].filter(i => res[i].on[e.key]).length;
          ctl += `<span class="auto ${k === 3 ? "on" : k ? "part" : ""}">${k === 3 ? "Met" : k ? "Depends on rolls" : e.manual && !v ? "Off" : "Not met"}</span>`;
        }
      }
      return `<label class="cond" title="${esc(e.setName)}"><span>${esc(e.label)}</span><span>${ctl}</span></label>`;
    }).join("") : "";
  }
  function drawExtras() {
    $("extras").innerHTML = `<h2>Extra bonuses</h2>
      <p class="small muted">Add conditional Light Cone effects, large traces or buffs from teammates.</p>
      ${b.extra.map((e, i) => `<div class="extra-row"><select id="ex-s-${i}" data-ex="${i}" aria-label="Bonus stat">${EXTRA.map(s => opt(s, s, s === e.s)).join("")}</select><input id="ex-v-${i}" data-ex="${i}" type="number" step="any" inputmode="decimal" aria-label="Bonus amount${K.FLAT.has(e.s) ? "" : " in percent"}" value="${e.v}"><button type="button" id="ex-x-${i}" data-ex="${i}" aria-label="Remove bonus">×</button></div>`).join("")}
      <button type="button" id="ex-add">Add a bonus</button>
      ${b.extra.length ? `<p class="small muted">Enter 20 for 20%. HP, ATK, DEF and SPD without a % sign are flat amounts.</p>` : ""}`;
  }
  const SLOTS = ["HEAD", "HAND", "BODY", "FOOT", "NECK", "OBJECT"];
  // Pictures follow the chosen sets. With 2 + 2, head and hands show the first set, body and feet the second.
  function pieceArt(i) {
    const id = i > 3 ? b.pla : b.cav.mode === "4" || i < 2 ? b.cav.a : b.cav.b;
    return id ? img(`piece/${id}-${SLOTS[i]}`, "i-piece") : `<span class="i-piece"></span>`;
  }
  function drawPieces() {
    $("pieces").innerHTML = b.pieces.map((p, i) => {
      const m = D.mains[i], left = K.maxUpgrades(p) - K.used(p), names = Object.keys(m.options);
      const taken = new Set([p.main, ...p.subs.map(s => s.s)]), r = rec();
      return `<article class="piece"><div class="piece-head">${pieceArt(i)}<div><h3>${esc(m.piece)}</h3><span class="left-count ${left ? "" : "full"}">${left ? left + (left === 1 ? " upgrade left" : " upgrades left") : "All upgrades used"}</span></div>
          <label class="field start"><span>Substats at start</span><select id="start-${i}" data-start="${i}">${opt(4, "4", p.start === 4)}${opt(3, "3", p.start === 3)}</select></label></div>
        <div class="main-row">${statIcon(p.main)}<select id="main-${i}" data-main="${i}" aria-label="${esc(m.piece)} main stat"${names.length < 2 ? " disabled" : ""}>${names.map(s => opt(s, star(names.length > 1 && (r.mains[i] || []).includes(s), s), s === p.main)).join("")}</select>
        <span class="main-val">${K.FLAT.has(p.main) ? show(p.main, m.options[p.main]) : (m.options[p.main] * 100).toFixed(1) + "%"}</span></div>
        ${p.subs.map((s, k) => `<div class="sub">${s.s ? statIcon(s.s) : `<span class="i-stat"></span>`}<select id="sub-${i}-${k}" data-sub="${i}-${k}" aria-label="${esc(m.piece)} substat ${k + 1}">${opt("", "No substat", !s.s)}${K.SUBS.map(x => opt(x, star(r.subs.includes(x), x), x === s.s, x !== s.s && taken.has(x))).join("")}</select>
          <button type="button" id="dn-${i}-${k}" data-roll="${i}-${k}-d" aria-label="One less roll"${s.n > 0 ? "" : " disabled"}>−</button>
          <span class="pips" role="img" aria-label="${s.n} upgrades">${[0, 1, 2, 3, 4, 5].map(q => `<i class="${s.s && q === 0 ? "f" : s.s && q <= s.n ? "u" : ""}"></i>`).join("")}</span>
          <button type="button" id="up-${i}-${k}" data-roll="${i}-${k}-u" aria-label="One more roll"${s.s && s.n < 5 && left > 0 ? "" : " disabled"}>+</button>
          <div class="range">${s.s ? `<span><span class="lo">${exact(s.s, K.subValue(s.s, s.n, 0))}</span> to <span class="hi">${exact(s.s, K.subValue(s.s, s.n, 2))}</span></span><span class="muted">${s.n ? "rolled " + s.n + (s.n === 1 ? " time" : " times") : "starting roll only"}</span>` : ""}</div></div>`).join("")}
      </article>`;
    }).join("");
  }
  function drawResults() {
    const res = [0, 1, 2].map(w => K.compute(b, w)), c = K.charByKey[b.char], R = res.map(r => r[view]);
    drawConds(res);
    const line = s => `<tr><th scope="row"><span class="stat-n">${statIcon(s)}${esc(s)}</span></th>${R.map((r, i) => `<td class="${["lo", "", "hi"][i]}${s === "CRIT Rate" && (r[s] || 0) > 1 ? " over" : ""}">${show(s, r[s] || 0)}</td>`).join("")}</tr>`;
    const elems = K.ELEMENTS.map(e => e + " DMG").filter(s => s === c.element + " DMG" || R.some(r => r[s]));
    const other = [...new Set(R.flatMap(r => Object.keys(r)))].filter(s => !CORE.includes(s) && !elems.includes(s) && s !== "Max Energy" && R.some(r => r[s]));
    const core = CORE.filter(s => !["Outgoing Healing", "Elation"].includes(s) || (s === "Elation" && c.path === "Elation") || R.some(r => r[s]));
    $("results").innerHTML = `<div class="results-head"><h2>Final stats</h2>
      <div class="seg" role="group" aria-label="Which stats"><button type="button" id="view-menu" data-view="menu" aria-pressed="${view === "menu"}">Character menu</button><button type="button" id="view-battle" data-view="battle" aria-pressed="${view === "battle"}">In battle</button></div></div>
      <table><thead><tr><th scope="col">Stat</th><th scope="col">Lowest</th><th scope="col">Average</th><th scope="col">Highest</th></tr></thead>
      <tbody>${core.map(line).join("")}${elems.map(line).join("")}${other.length ? `<tr><th class="group" colspan="4" scope="colgroup">Other bonuses</th></tr>` + other.map(line).join("") : ""}</tbody></table>
      <div class="note">${R.some(r => r["CRIT Rate"] > 1) ? `<p class="over">CRIT Rate above 100% has no extra effect on hits.</p>` : ""}
      <p>${view === "menu" ? "Always-on bonuses only, to compare with the game's character screen." : "Adds the battle conditions that are on."}</p>
      ${b.lc.id ? "" : "<p>No Light Cone chosen, so HP, ATK and DEF will be lower than in game.</p>"}</div>`;
  }
  function drawSaved() {
    const s = savedBuilds(), names = Object.keys(s).sort();
    $("saved").innerHTML = opt("", names.length ? "Choose one" : "None yet", !Object.prototype.hasOwnProperty.call(s, b.name)) + names.map(n => opt(n, n, n === b.name)).join("");
    $("delete").disabled = !$("saved").value;
  }
  function draw() {
    const id = document.activeElement && document.activeElement.id, open = $("major") && $("major").open, openE = $("eids") && $("eids").open;
    drawCharacter(); drawCone(); drawSets(); drawExtras(); drawPieces(); drawResults(); drawSaved();
    if (open) $("major").open = true;
    if (openE) $("eids").open = true;
    $("build-name").value = b.name;
    if (id && $(id)) $(id).focus({ preventScroll: true });
    writeStore({ current: b });
  }
  // ---- picture picker
  let pk = "";
  const PICK = {
    "pick-char": { title: "Choose a character", none: false, cur: () => charId(K.charByKey[b.char]), set: v => { if (v !== charId(K.charByKey[b.char])) { b.char = v; b.eid = 0; } },
      items: () => D.chars.filter(c => c.version !== "Enhanced").map(c => ({ v: c.key, t: c.name, pic: "char/" + charId(c), path: c.path, el: c.element, r: c.rarity, sub: c.element + ", " + c.path + (hasEnhanced(c) ? ", can be Enhanced" : "") })).sort((x, y) => x.t.localeCompare(y.t)) },
    "pick-lc": { title: "Choose a Light Cone", none: true, cur: () => b.lc.id, set: v => { b.lc.id = v; },
      items: () => D.cones.map(l => ({ v: l.id, t: l.name, pic: "lc/" + l.id, path: l.path, r: l.rarity, sub: l.rarity + "-star, " + l.path })) },
    "pick-cav-a": { title: "Choose a cavern set", none: true, cur: () => b.cav.a, set: v => { b.cav.a = v; }, items: () => sets(D.cavern, b.cav.mode === "22" ? b.cav.b : "", b.cav.mode === "22" ? rec().two : rec().four) },
    "pick-cav-b": { title: "Choose the second 2-piece", none: true, cur: () => b.cav.b, set: v => { b.cav.b = v; }, items: () => sets(D.cavern, b.cav.a, rec().two) },
    "pick-pla": { title: "Choose a planar set", none: true, cur: () => b.pla, set: v => { b.pla = v; }, items: () => sets(D.planar, "", rec().planar) }
  };
  // Recommended sets go first, in the order the source ranks them.
  const sets = (list, skip, good = []) => list.filter(s => s.id !== skip).map(s => ({ v: s.id, t: s.name, pic: "set/" + s.id, sub: s.two + " " + (s.four || ""), long: true, rec: good.includes(s.id) }))
    .sort((x, y) => (x.rec ? good.indexOf(x.v) : 99) - (y.rec ? good.indexOf(y.v) : 99));
  function openPicker(id) {
    pk = id;
    const items = PICK[id].items(), uniq = k => [...new Set(items.map(x => x[k]).filter(Boolean))].sort();
    const filt = (fid, label, vals, sel) => vals.length > 1 ? `<label class="field"><span>${label}</span><select id="${fid}">${opt("", "All", !sel)}${vals.map(v => opt(v, v, v === sel)).join("")}</select></label>` : "";
    const path = id === "pick-lc" ? K.charByKey[b.char].path : "";
    $("picker").innerHTML = `<div class="pk-head"><h2>${PICK[id].title}</h2><button type="button" id="pclose">Close</button></div>
      <div class="pk-filters"><label class="field"><span>Search</span><input id="pq" type="search" autocomplete="off"></label>${filt("pf-path", "Path", uniq("path"), path)}${filt("pf-el", "Element", uniq("el"), "")}</div>
      <div id="pk-list" class="pk-list${items[0].long ? " long" : ""}"></div>`;
    drawPicker();
    $("picker").showModal();
    $("pq").focus();
  }
  function drawPicker() {
    const q = $("pq").value.trim().toLowerCase(), val = i => ($(i) ? $(i).value : ""), path = val("pf-path"), el = val("pf-el"), cur = PICK[pk].cur();
    const list = PICK[pk].items().filter(x => (!q || (x.t + " " + (x.long ? x.sub : "")).toLowerCase().includes(q)) && (!path || x.path === path) && (!el || x.el === el));
    $("pk-list").innerHTML = (PICK[pk].none && !q ? `<button type="button" class="tile" data-choose=""><span class="i-tile"></span><span><b>None</b></span></button>` : "") +
      list.map(x => `<button type="button" class="tile r${x.r || 0}" data-choose="${esc(x.v)}"${x.v === cur ? ' aria-current="true"' : ""}>${img(x.pic, "i-tile")}<span><b>${esc(x.t)}</b>${x.rec ? `<span class="rec small">★ Recommended</span>` : ""}<span class="muted small">${esc(x.sub)}</span></span></button>`).join("") +
      (list.length ? "" : `<p class="muted">Nothing matches. Clear the search or filters.</p>`);
  }
  const choose = v => PICK[pk].set(v);
  function quick() { // numbers being typed: don't redraw the box being typed in
    const id = document.activeElement && document.activeElement.id;
    drawResults();
    if (id && $(id)) $(id).focus({ preventScroll: true });
    writeStore({ current: b });
  }

  document.addEventListener("change", ev => {
    const t = ev.target, v = t.value, d = t.dataset;
    if (t.id === "lc-s") b.lc.s = +v;
    else if (t.id === "eid") b.eid = +v;
    else if (t.id.startsWith("pf-")) return drawPicker();
    else if (d.cond) { b.cond[d.cond] = t.type === "checkbox" ? t.checked : +v; return quick(); }
    else if (d.main) { const p = b.pieces[+d.main]; p.main = v; K.tidy(p, +d.main); }
    else if (d.start) { const p = b.pieces[+d.start]; p.start = +v; K.tidy(p, +d.start); }
    else if (d.sub) { const [i, k] = d.sub.split("-").map(Number), s = b.pieces[i].subs[k]; s.s = v; if (!v) s.n = 0; K.tidy(b.pieces[i], i); }
    else if (t.id.startsWith("ex-s-")) b.extra[+d.ex].s = v;
    else if (t.id === "saved") {
      const s = savedBuilds();
      if (!v || !Object.prototype.hasOwnProperty.call(s, v)) return drawSaved();
      b = clean(s[v]); say(`Opened "${v}".`);
    } else return;
    draw();
  });
  document.addEventListener("input", ev => {
    const t = ev.target;
    if (t.id === "build-name") { b.name = t.value.trim(); writeStore({ current: b }); }
    else if (t.id === "pq") drawPicker();
    else if (t.id === "lc-s" || t.id === "eid") { // while dragging; the rest redraws on release
      const tx = (t.id === "eid" ? "E" : "S") + t.value;
      $(t.id + "-val").textContent = tx; t.setAttribute("aria-valuetext", tx);
    }
    else if (t.id.startsWith("ex-v-")) { b.extra[+t.dataset.ex].v = parseFloat(t.value) || 0; quick(); }
  });
  document.addEventListener("click", ev => {
    const t = ev.target.closest("button");
    if (!t) return;
    const d = t.dataset;
    if (d.pick) return openPicker(d.pick);
    if (d.choose !== undefined) { choose(d.choose); $("picker").close(); }
    else if (t.id === "pclose") return $("picker").close();
    else if (d.ver !== undefined) b.char = charId(K.charByKey[b.char]) + d.ver;
    else if (d.mode) b.cav.mode = d.mode;
    else if (d.view) { view = d.view; return quick(); }
    else if (d.roll) { const [i, k, dir] = d.roll.split("-"), s = b.pieces[+i].subs[+k]; s.n += dir === "u" ? 1 : -1; K.tidy(b.pieces[+i], +i); }
    else if (t.id === "ex-add") { if (b.extra.length < 20) b.extra.push({ s: "ATK%", v: 0 }); }
    else if (t.id.startsWith("ex-x-")) b.extra.splice(+d.ex, 1);
    else if (t.id === "save") {
      if (!b.name) { say("Type a build name first."); $("build-name").focus(); return; }
      const s = savedBuilds(), had = Object.prototype.hasOwnProperty.call(s, b.name);
      say(writeStore({ saved: { ...s, [b.name]: b } }) ? `${had ? "Updated" : "Saved"} "${b.name}".` : "This browser is blocking saved data, so the build wasn't saved.");
    } else if (t.id === "delete") {
      const s = savedBuilds(), n = $("saved").value;
      if (!n) return;
      if (t.dataset.sure !== n) { t.dataset.sure = n; t.textContent = "Click again to delete"; setTimeout(() => { t.textContent = "Delete saved"; delete t.dataset.sure; }, 4000); return; }
      delete s[n]; writeStore({ saved: s }); t.textContent = "Delete saved"; delete t.dataset.sure; say(`Deleted "${n}".`);
    } else if (t.id === "clear") {
      const c = b.char; b = emptyBuild(); b.char = c; say("Started an empty build. Saved builds are unchanged.");
    } else return;
    draw();
  });

  $("ver").textContent = D.version;
  const cur = readStore().current;
  b = cur ? clean(cur) : clean(sampleBuild());
  if (!cur) say("Showing a sample build. Change anything, or choose Start empty.");
  draw();
})();
