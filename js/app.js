// ALLENG app: hash routing, pages, progress, calculators, search.
{
const FIELDS = window.FIELDS, CALCS = window.CALCS, C = window.C;
const $ = s => document.querySelector(s);
const app = $("#app");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const byId = id => FIELDS.find(f => f.id === id);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
// links: "#civil" on claude.ai, "/civil/" when hosted as real pages (window.ALLENG_PATH)
// ALLENG_PATH may be a base folder such as "/alleng" when hosted in a sub-folder
const BASE = typeof window.ALLENG_PATH === "string" ? window.ALLENG_PATH.replace(/\/$/, "") : "";
const L = window.ALLENG_LINK = id => window.ALLENG_PATH ? BASE + (id === "home" ? "/" : "/" + id + "/") : "#" + id;

// ---------- storage ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const state = { done: new Set(store.get("alleng-done", [])), calc: store.get("alleng-calc", {}), cmp: store.get("alleng-cmp", ["civil", "mechanical"]), fam: "All", cfilter: "All" };
const saveDone = () => store.set("alleng-done", [...state.done]);
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ calc: state.calc, cmp: state.cmp }));

// ---------- course model ----------
const HUM = ["isl", "pak", "eng1", "eng2", "trw", "civ", "ent", "pp", "ohs", "mgmt", "econ"];
const SCI = ["calc", "mvc", "lade", "cvt", "num", "prob", "phys", "chem", "ict", "pf", "draw", "ws"];
function parse(s, f, si, ci) {
  let key = null, kind = "core";
  if (s[0] === "@") { key = s.slice(1); s = C[key]; kind = HUM.includes(key) ? "hum" : SCI.includes(key) ? "sci" : key === "elec" ? "el" : key.startsWith("fyp") ? "fyp" : "core"; }
  const [name, cr, topics] = s.split("|");
  if (/^(Quantitative Reasoning|Expository Writing|Technical & Business Writing|Professional Practices|Arts & Humanities)/.test(name)) kind = "hum";
  if (/^(Linear Algebra|Multivariable Calculus|Introduction to ICT)$/.test(name) || /^(Programming Fundamentals)/.test(name) && f.fam !== "Electrical & computing") kind = kind === "core" ? "sci" : kind;
  if (/^Domain Elective/.test(name)) kind = "el";
  if (/^Final Year/.test(name)) kind = "fyp";
  const [th, lab] = cr.split("+").map(Number);
  return { id: `${f.id}-${si}-${ci}`, name, th, lab, cr: th + lab, crs: cr, topics, kind };
}
const cache = {};
function plan(f) {
  if (cache[f.id]) return cache[f.id];
  const sems = f.sems.map((s, si) => s.map((c, ci) => parse(c, f, si, ci)));
  const all = sems.flat();
  const tot = all.reduce((a, c) => a + c.cr, 0);
  const split = {};
  all.forEach(c => split[c.kind] = (split[c.kind] || 0) + c.cr);
  return cache[f.id] = { sems, all, tot, labs: all.filter(c => c.lab > 0).length, split };
}
const progressOf = f => { const p = plan(f); const d = p.all.filter(c => state.done.has(c.id)); return { n: d.length, of: p.all.length, cr: d.reduce((a, c) => a + c.cr, 0), tot: p.tot }; };
const KINDS = [["sci", "Maths, science & foundations"], ["core", "Core engineering"], ["el", "Electives"], ["fyp", "Final year project"], ["hum", "Humanities & management"]];

// ---------- shared pieces ----------
function splitBar(f) {
  const p = plan(f);
  const segs = KINDS.filter(([k]) => p.split[k]).map(([k, n]) => { const pc = p.split[k] / p.tot * 100; return `<span class="${k}" style="width:${pc}%" title="${n}: ${p.split[k]} cr">${pc > 9 ? p.split[k] + " cr" : ""}</span>`; }).join("");
  const key = KINDS.filter(([k]) => p.split[k]).map(([k, n]) => `<span><i style="background:var(--${k === "el" ? "el" : k})"></i>${n} · ${p.split[k]}</span>`).join("");
  return `<div class="split" role="img" aria-label="Credit hours by type">${segs}</div><div class="splitkey">${key}</div>`;
}
function semBars(f) {
  const p = plan(f), mx = Math.max(...p.sems.map(s => s.reduce((a, c) => a + c.cr, 0)));
  return `<div class="sembars">${p.sems.map((s, i) => { const t = s.reduce((a, c) => a + c.cr, 0); return `<div><b>${t}</b><i style="height:${t / mx * 80}%"></i><span>S${i + 1}</span></div>`; }).join("")}</div>`;
}
const pills = a => `<ul class="pills">${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;

// ---------- calculators ----------
function calcVals(c) {
  const v = {}, saved = state.calc[c.id] || {};
  c.inputs.forEach(([k, , , d, opts]) => { const s = saved[k]; v[k] = opts ? (opts.includes(s) ? s : d) : (s !== undefined && s !== "" && Number.isFinite(+s) ? +s : d); });
  return v;
}
function calcOut(c) {
  const r = c.run(calcVals(c));
  return `<div class="res">${r.out.map(([l, v, u]) => `<div><span>${esc(l)}</span><b>${esc(v)}${u ? ` <small>${esc(u)}</small>` : ""}</b></div>`).join("")}</div>
  <div class="work"><b>Substitution</b><br><code>${esc(r.sub)}</code><ul>${c.notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul></div>`;
}
function calcCard(c) {
  const v = calcVals(c), f = byId(c.field);
  const ins = c.inputs.map(([k, l, u, d, opts]) => {
    const id = `c-${c.id}-${k}`;
    const ctl = opts ? `<select id="${id}" data-c="${c.id}" data-k="${k}">${opts.map(o => `<option${o === v[k] ? " selected" : ""}>${o}</option>`).join("")}</select>`
      : `<input id="${id}" type="number" inputmode="decimal" step="any" value="${v[k]}" data-c="${c.id}" data-k="${k}">`;
    return `<label for="${id}">${esc(l)}<span class="fld">${ctl}${u ? `<span class="u">${esc(u)}</span>` : ""}</span></label>`;
  }).join("");
  return `<article class="calc" id="calc-${c.id}">
    <div class="calchead"><div><h3>${esc(c.name)}</h3><p>${esc(c.desc)}</p></div><span class="tag">${esc(f.name)}</span></div>
    <div class="calcbody"><div class="ins">${ins}<p class="note" style="margin:0"><code>${esc(c.formula)}</code></p>
      <div class="row"><button class="ghost" type="button" data-reset="${c.id}">Reset to sample values</button><button class="ghost" type="button" data-copy="${c.id}">Copy results</button></div></div>
    <div class="outs" id="out-${c.id}">${calcOut(c)}</div></div></article>`;
}

// ---------- pages ----------
function home() {
  const p = FIELDS.map(plan);
  const courses = p.reduce((a, x) => a + x.all.length, 0), labs = p.reduce((a, x) => a + x.labs, 0);
  return `
  <section class="band"><div class="hero">
    <div>
      <p class="kick">Engineering degrees in Pakistan</p>
      <h1>Every engineering degree, semester by semester, in 3D.</h1>
      <p class="lead">ALLENG covers 16 engineering and computing degrees. Each one has its full 8-semester scheme of studies in the HEC/PEC credit-hour pattern, what you'll learn in every course, the careers and tools that follow, and a working engineering calculator.</p>
      <div class="row"><a class="btn" href="${L("civil")}">Start with Civil</a><a class="btn alt" href="${L("compare")}">Compare two fields</a></div>
      <div class="stats">
        <div><b>${FIELDS.length}</b><span>disciplines</span></div>
        <div><b>${courses}</b><span>courses mapped</span></div>
        <div><b>${labs}</b><span>courses with labs</span></div>
        <div><b>${CALCS.length}</b><span>calculators</span></div>
      </div>
    </div>
    <div class="stage" id="stage" aria-label="3D ring of engineering models, one per discipline"><span class="hint">Drag to turn the ring · tap a name to open it</span></div>
  </div></section>

  <section class="band ink" id="disciplines"><div class="wrap">
    <div class="bandhead"><div><h2>Choose a discipline</h2><p>Open any field for its 8-semester plan, 3D model, careers and calculator.</p></div>
      <div class="chips" role="group" aria-label="Filter by family">${["All", ...window.FAMS].map(x => `<button class="chip" type="button" data-fam="${x}" aria-pressed="${x === state.fam}">${x}</button>`).join("")}</div></div>
    <div class="cards" id="cards">${cards()}</div>
  </div></section>

  <section class="band"><div class="wrap">
    <h2>How a 4-year degree is built</h2>
    <p class="lead">PEC-accredited engineering degrees run 8 semesters and about 130 to 140 credit hours. Credits are written as theory + lab: “3+1” means three theory hours and one lab credit (three contact hours a week in the lab).</p>
    <div class="steps">
      <div><b>Year 1 · Foundations</b><p>Calculus, applied physics or chemistry, programming, drawing, workshop, plus Islamic Studies, Pakistan Studies and Functional English.</p></div>
      <div><b>Year 2 · Engineering science</b><p>Mechanics, circuits, thermodynamics or data structures: the core science of your field, with heavy lab work.</p></div>
      <div><b>Year 3 · Depth</b><p>Design courses, technical report writing and engineering economics. Most students do an industrial internship in the summer after year 3.</p></div>
      <div><b>Year 4 · Specialise & build</b><p>Electives, professional practice, entrepreneurship and a two-semester Final Year Design Project with a public defence.</p></div>
    </div>
  </div></section>

  <section class="band" style="background:var(--panel)"><div class="wrap two">
    <div>
      <h2>Getting in</h2>
      <ul class="list">
        <li><b>Engineering (PEC):</b> FSc Pre-Engineering or equivalent with at least 60% marks, as PEC requires. DAE holders can apply against reserved seats.</li>
        <li><b>Computer Science / Software (HEC, NCEAC):</b> FSc Pre-Engineering, ICS or equivalent, usually with at least 50%. Some universities ask for a mathematics deficiency course.</li>
        <li><b>Entry tests:</b> ETEA for UET Peshawar and Khyber Pakhtunkhwa universities, ECAT for UET Lahore and Punjab, NET for NUST, plus each university's own test at GIKI, PIEAS, FAST and others.</li>
        <li><b>Merit:</b> usually a weighted mix of matric, FSc and entry test marks. Each university sets its own weights.</li>
      </ul>
      <p class="note">Rules change every year, so confirm in the current prospectus.</p>
    </div>
    <div>
      <h2>Questions</h2>
      <details><summary>What do the credit hours like “3+1” mean?</summary><p>The first number is theory credit hours (one hour of lecture a week for a semester per credit). The second is lab credits; one lab credit usually means a three-hour lab session each week.</p></details>
      <details><summary>Is Computer Science an engineering degree?</summary><p>No. BS Computer Science and BS Software Engineering are computing degrees under HEC, accredited by NCEAC. Computer Systems / Computer Engineering is a PEC-accredited engineering degree that leads to PEC registration.</p></details>
      <details><summary>What happens after graduation?</summary><p>Graduates of PEC-accredited programmes register with PEC as a Registered Engineer (RE). With experience and the Engineering Practice Examination (EPE) you can become a Professional Engineer (PE). Pakistan is a full signatory of the Washington Accord, so accredited degrees are recognised by other signatory countries.</p></details>
      <details><summary>How do I track my own degree?</summary><p>Tick courses on any discipline page as you pass them. Your progress is kept in this browser only and shows under My progress.</p></details>
      <details><summary>Why does my university's plan look different?</summary><p>Every university arranges its own scheme of studies within the HEC/PEC framework, so course names, order and credit splits vary. ALLENG shows the typical structure; your department's official scheme is the final word.</p></details>
    </div>
  </div></section>`;
}

function cards() {
  return FIELDS.filter(f => state.fam === "All" || f.fam === state.fam).map(f => {
    const p = plan(f), g = progressOf(f), pc = g.n / g.of * 100;
    return `<a class="card" href="${L(f.id)}"><span class="code">${f.code}</span><h3>${esc(f.name)}</h3><p>${esc(f.tag)}</p>
      <div class="meta"><span>${p.tot} credit hours · ${p.labs} lab courses</span><span>${g.n ? Math.round(pc) + "% done" : esc(f.fam)}</span></div>
      ${g.n ? `<div class="mini"><i style="width:${pc}%"></i></div>` : ""}</a>`;
  }).join("");
}

function field(f) {
  const p = plan(f), i = FIELDS.indexOf(f), prev = FIELDS[(i + FIELDS.length - 1) % FIELDS.length], next = FIELDS[(i + 1) % FIELDS.length];
  const c = CALCS.find(x => x.id === f.calc), g = progressOf(f);
  const isPEC = !/NCEAC/.test(f.certs[0]);
  return `
  <section class="band"><div class="wrap">
    <p class="crumb"><a href="${L("home")}">ALLENG</a> / <a href="${L("home")}">Disciplines</a> / ${esc(f.name)}</p>
    <div class="hero">
      <div>
        <span class="code">${f.code}</span>
        <h1 style="margin-top:14px">${esc(f.name)}</h1>
        <p class="lead">${esc(f.tag)}</p>
        <p>${esc(f.about)}</p>
        <div class="glance">
          <div><b>${p.tot}</b><span>credit hours</span></div>
          <div><b>${p.all.length}</b><span>courses</span></div>
          <div><b>${p.labs}</b><span>with labs</span></div>
          <div><b>8</b><span>semesters</span></div>
        </div>
        <p class="note">${isPEC ? "PEC-accredited engineering degree (BSc / BE)." : "HEC computing degree (BS), accredited by NCEAC."} Offered at ${esc(f.unis.slice(0, 3).join(", "))} and others.</p>
      </div>
      <div class="stage one" id="stage" aria-label="3D model for ${esc(f.name)}"><span class="hint">Drag to rotate</span></div>
    </div>
  </div></section>
  <nav class="jump" aria-label="Sections"><a href="#" data-to="plan">Semester plan</a><a href="#" data-to="paths">Specialisations</a><a href="#" data-to="careers">Careers & tools</a><a href="#" data-to="formulas">Key formulas</a><a href="#" data-to="calc">Calculator</a><a href="#" data-to="study">Where to study</a></nav>

  <section class="band" id="plan"><div class="wrap">
    <h2>8-semester scheme of studies</h2>
    <p>Credit hours are shown as theory + lab. Tick a course when you pass it to track your progress.</p>
    ${splitBar(f)}
    <h3>Credit hours per semester</h3>
    ${semBars(f)}
    <div class="prog" id="prog"><span><b id="pn">${g.n}</b> of ${g.of} courses done</span><div class="mini"><i id="pbar" style="width:${g.n / g.of * 100}%"></i></div><span id="pcr">${g.cr} / ${g.tot} cr</span></div>
    <div class="sems" id="sems">${p.sems.map((s, si) => `
      <article class="sem"><div class="semhead"><h3>Semester ${si + 1}</h3><span>Year ${Math.floor(si / 2) + 1} · ${esc(f.years[Math.floor(si / 2)])} · ${s.reduce((a, x) => a + x.cr, 0)} cr</span></div>
      ${s.map(x => `<div class="course${state.done.has(x.id) ? " done" : ""}" id="row-${x.id}"><input type="checkbox" id="cb-${x.id}" data-done="${x.id}"${state.done.has(x.id) ? " checked" : ""}><label for="cb-${x.id}">${esc(x.name)}${x.lab ? ' <span class="tag lab">Lab</span>' : ""}</label><span class="cr">${x.crs}</span><p class="tp">${esc(x.topics)}</p></div>`).join("")}
      </article>`).join("")}
    </div>
    <p class="note" style="margin-top:16px">This plan follows the HEC/PEC pattern used at UET Peshawar and other Pakistani universities. Course names, order and credit splits vary by university and intake, so check your department's official scheme.</p>
  </div></section>

  <section class="band ink" id="paths"><div class="wrap three">
    <div><h2>Is it for you?</h2><ul class="fit">${f.fit.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
    <div><h3>Specialisations</h3>${pills(f.spec)}</div>
    <div><h3>Typical technical electives</h3>${pills(f.electives)}</div>
  </div></section>

  <section class="band" id="careers"><div class="wrap three">
    <div><h2>Careers</h2><ul class="list">${f.careers.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
    <div><h3>Where graduates work</h3><ul class="list">${f.sectors.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
    <div><h3>Software & tools to learn</h3>${pills(f.tools)}</div>
  </div></section>

  <section class="band" id="formulas" style="background:var(--panel)"><div class="wrap">
    <h2>Key formulas</h2>
    <div class="formulas">${f.formulas.map(([e, m]) => `<div class="formula"><code>${esc(e)}</code><span>${esc(m)}</span></div>`).join("")}</div>
  </div></section>

  <section class="band" id="calc"><div class="wrap">
    <h2>Try a ${esc(f.name.replace(" Engineering", "").toLowerCase())} calculation</h2>
    <p>Every result shows its formula, the numbers substituted in and the assumptions behind it. <a href="${L("calculators")}">All ${CALCS.length} calculators</a></p>
    ${calcCard(c)}
  </div></section>

  <section class="band" id="study" style="background:var(--panel)"><div class="wrap three">
    <div><h2>Where to study</h2><ul class="list">${f.unis.map(x => `<li>${esc(x)}</li>`).join("")}</ul><p class="note">A selection, not a ranking.</p></div>
    <div><h3>Licensing & certificates</h3><ul class="list">${f.certs.map(x => `<li>${esc(x)}</li>`).join("")}</ul><h3 style="margin-top:20px">Professional bodies</h3><ul class="list">${f.bodies.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
    <div><h3>Standard textbooks</h3><ul class="list">${f.books.map(([t, a]) => `<li><b>${esc(t)}</b><br><span class="note">${esc(a)}</span></li>`).join("")}</ul></div>
  </div></section>

  <section class="band"><div class="wrap pager">
    <a href="${L(prev.id)}"><span>Previous</span>${esc(prev.name)}</a>
    <a href="${L(next.id)}"><span>Next</span>${esc(next.name)}</a>
  </div></section>`;
}

function compare() {
  const [a, b] = state.cmp.map(byId).map((x, i) => x || FIELDS[i]);
  const sel = (n, v) => `<label>Field ${n === 0 ? "A" : "B"}<select id="cmp${n}" data-cmp="${n}">${FIELDS.map(f => `<option value="${f.id}"${f.id === v.id ? " selected" : ""}>${esc(f.name)}</option>`).join("")}</select></label>`;
  const pa = plan(a), pb = plan(b);
  const norm = s => s.replace(/\s*\(.*?\)/g, "").replace(/ I+$/, "").trim();
  const namesB = new Set(pb.all.map(x => norm(x.name)));
  const generic = /Elective|Final Year|Islamic|Ideology|English|Communication|Report Writing|Civics|Entrepreneurship|Professional Practice|Occupational|Management|Economics|Workshop|Drawing|Quantitative|Expository|Writing/;
  const shared = [...new Set(pa.all.map(x => norm(x.name)).filter(n => namesB.has(n) && !generic.test(n)))];
  const max = Math.max(pa.tot, pb.tot);
  const duo = (l, x, y, m) => `<div><span>${l}</span><span><i style="width:${x / m * 100}%"></i><i class="b" style="width:${y / m * 100}%;margin-top:4px"></i></span><span>${x}<br>${y}</span></div>`;
  const col = (f, p) => `<div class="cmpcol"><span class="code">${f.code}</span><h3 style="margin-top:10px">${esc(f.name)}</h3><p class="note">${esc(f.tag)}</p>${splitBar(f)}<h3>Careers</h3><ul class="list">${f.careers.slice(0, 5).map(x => `<li>${esc(x)}</li>`).join("")}</ul><h3 style="margin-top:16px">Tools</h3>${pills(f.tools.slice(0, 6))}<a class="btn alt" href="${L(f.id)}">Open full plan</a></div>`;
  return `<section class="band"><div class="wrap">
    <h1>Compare two fields</h1>
    <p class="lead">See how credit hours, labs and courses differ, and which courses the two degrees share.</p>
    <div class="cmpsel">${sel(0, a)}${sel(1, b)}</div>
    <div class="cmpcol" style="margin-bottom:16px">
      <h3>${esc(a.name)} <span style="color:var(--main)">■</span> vs ${esc(b.name)} <span style="color:var(--acc)">■</span></h3>
      <div class="duo">
        ${duo("Credit hours", pa.tot, pb.tot, max)}
        ${duo("Courses", pa.all.length, pb.all.length, Math.max(pa.all.length, pb.all.length))}
        ${duo("Lab courses", pa.labs, pb.labs, Math.max(pa.labs, pb.labs))}
        ${KINDS.map(([k, n]) => duo(n, pa.split[k] || 0, pb.split[k] || 0, max / 2)).join("")}
      </div>
      <h3 style="margin-top:18px">Shared technical courses (${shared.length})</h3>
      ${shared.length ? pills(shared) : `<p class="note">These two degrees share only the general foundation courses, such as calculus, English and Islamic Studies.</p>`}
    </div>
    <div class="cmpgrid">${col(a, pa)}${col(b, pb)}</div>
  </div></section>`;
}

function calcPage() {
  const list = CALCS.filter(c => state.cfilter === "All" || c.field === state.cfilter);
  return `<section class="band"><div class="wrap">
    <h1>Engineering calculators</h1>
    <p class="lead">One working calculator for every discipline. Each shows its formula, the substitution and the assumptions, so you can check the result by hand.</p>
    <div class="chips" role="group" aria-label="Filter calculators" style="margin:18px 0 22px">${["All", ...FIELDS.map(f => f.id)].map(id => `<button class="chip" type="button" data-cf="${id}" aria-pressed="${id === state.cfilter}">${id === "All" ? "All" : esc(byId(id).name.replace(" Engineering", "").replace("& Metallurgical", ""))}</button>`).join("")}</div>
    <div class="calcgrid">${list.map(calcCard).join("")}</div>
  </div></section>`;
}

function progressPage() {
  const rows = FIELDS.map(f => { const g = progressOf(f); return `<a class="progrow" href="${L(f.id)}"><b>${esc(f.name)}</b><div class="mini"><i style="width:${g.n / g.of * 100}%"></i></div><span>${g.n}/${g.of} · ${g.cr} cr</span></a>`; }).join("");
  const any = state.done.size > 0;
  return `<section class="band"><div class="wrap">
    <h1>My progress</h1>
    <p class="lead">${any ? `You've ticked ${state.done.size} courses so far. Open a discipline to keep going.` : "Nothing ticked yet. Open your discipline and tick each course as you pass it; your progress appears here."}</p>
    <p class="note">Progress is saved in this browser only. It won't follow you to another device.</p>
    <div>${rows}</div>
    ${any ? `<div class="confirm" id="resetbox"><button class="ghost" type="button" id="resetAll">Clear all progress</button></div>` : ""}
  </div></section>`;
}

// ---------- router ----------
let pendingScroll = null;
function pageFor(h) {
  const f = byId(h);
  if (f) return { page: "field", f, html: field(f) };
  if (h === "compare") return { page: h, html: compare() };
  if (h === "calculators") return { page: h, html: calcPage() };
  if (h === "progress") return { page: h, html: progressPage() };
  if (h === "404") return { page: h, html: `<section class="band"><div class="wrap"><h1>Page not found</h1><p class="lead">That page doesn't exist on ALLENG.</p><a class="btn" href="${L("home")}">Go to the home page</a></div></section>` };
  return { page: "home", html: home() };
}
function route() {
  const path = window.ALLENG_PATH;
  const h = path ? (document.body.dataset.page || location.pathname.split("/").filter(Boolean)[0] || "home") : decodeURIComponent(location.hash.slice(1));
  if (path && location.hash && !pendingScroll) pendingScroll = location.hash.slice(1);
  const { page, f, html } = pageFor(h);
  app.innerHTML = html;
  if (!path) document.title = f ? `${f.name} · ALLENG` : page === "home" ? "ALLENG" : `${page[0].toUpperCase() + page.slice(1)} · ALLENG`;
  document.querySelectorAll("[data-nav]").forEach(a => a.toggleAttribute("aria-current", a.dataset.nav === (page === "field" ? "home" : page)));
  const st = $("#stage");
  if (st && window.Scene3D && window.THREE) Scene3D.mount(st, f || "ring", FIELDS);
  else if (st) { st.classList.add("nogl"); st.textContent = "The 3D view could not load. Check your connection and refresh."; }
  tiltCards();
  if (pendingScroll) {
    const el = document.getElementById(pendingScroll); pendingScroll = null;
    if (el) { el.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" }); el.classList.add("flash"); }
  } else window.scrollTo(0, 0);
}

function tiltCards() {
  if (still || !matchMedia("(hover: hover)").matches) return;
  document.querySelectorAll(".card").forEach(c => {
    c.addEventListener("pointermove", e => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      c.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg) translateZ(6px)`;
    });
    c.addEventListener("pointerleave", () => { c.style.transform = ""; });
  });
}

// ---------- events ----------
function updateProgress(fid) {
  const f = byId(fid); if (!f || !$("#pn")) return;
  const g = progressOf(f);
  $("#pn").textContent = g.n; $("#pbar").style.width = g.n / g.of * 100 + "%"; $("#pcr").textContent = `${g.cr} / ${g.tot} cr`;
}
app.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.done) {
    t.checked ? state.done.add(t.dataset.done) : state.done.delete(t.dataset.done);
    t.closest(".course").classList.toggle("done", t.checked);
    saveDone(); updateProgress(t.dataset.done.split("-").slice(0, -2).join("-"));
  }
  if (t.dataset.cmp) { state.cmp[+t.dataset.cmp] = t.value; store.set("alleng-cmp", state.cmp); app.innerHTML = compare(); }
});
app.addEventListener("input", e => {
  const t = e.target; if (!t.dataset.c) return;
  const c = CALCS.find(x => x.id === t.dataset.c);
  (state.calc[c.id] = state.calc[c.id] || {})[t.dataset.k] = t.value;
  store.set("alleng-calc", state.calc);
  $("#out-" + c.id).innerHTML = calcOut(c);
});
app.addEventListener("click", e => {
  const t = e.target.closest("button,a[data-to]"); if (!t) return;
  if (t.dataset.to) { e.preventDefault(); document.getElementById(t.dataset.to).scrollIntoView({ behavior: still ? "auto" : "smooth" }); return; }
  if (t.dataset.fam) { state.fam = t.dataset.fam; document.querySelectorAll("[data-fam]").forEach(b => b.setAttribute("aria-pressed", b.dataset.fam === state.fam)); $("#cards").innerHTML = cards(); tiltCards(); }
  if (t.dataset.cf) { state.cfilter = t.dataset.cf; const y = scrollY; app.innerHTML = calcPage(); scrollTo(0, y); }
  if (t.dataset.reset) {
    const c = CALCS.find(x => x.id === t.dataset.reset); delete state.calc[c.id]; store.set("alleng-calc", state.calc);
    c.inputs.forEach(([k, , , d]) => { $(`#c-${c.id}-${k}`).value = d; }); $("#out-" + c.id).innerHTML = calcOut(c);
  }
  if (t.dataset.copy) {
    const c = CALCS.find(x => x.id === t.dataset.copy), v = calcVals(c), r = c.run(v);
    const txt = `${c.name}\nInputs: ${c.inputs.map(([k, l, u]) => `${l} = ${v[k]} ${u}`.trim()).join("; ")}\n${r.out.map(([l, x, u]) => `${l}: ${x} ${u}`.trim()).join("\n")}\n${r.sub}`;
    const done = ok => { t.textContent = ok ? "Copied" : "Copy not allowed here"; setTimeout(() => { t.textContent = "Copy results"; }, 1600); };
    try { navigator.clipboard.writeText(txt).then(() => done(true), () => done(false)); } catch (err) { done(false); }
  }
  if (t.id === "resetAll") { $("#resetbox").innerHTML = `<span>Clear progress for all ${state.done.size} ticked courses?</span><button class="btn acc" type="button" id="resetYes">Yes, clear it</button><button class="ghost" type="button" id="resetNo">Keep it</button>`; }
  if (t.id === "resetYes") { state.done.clear(); saveDone(); app.innerHTML = progressPage(); }
  if (t.id === "resetNo") app.innerHTML = progressPage();
});

// ---------- search ----------
const sheet = $("#search"), q = $("#q"), results = $("#results");
let index = null;
function buildIndex() {
  index = [];
  FIELDS.forEach(f => {
    index.push({ t: f.name, s: "Discipline · " + f.tag, h: f.id, k: (f.name + " " + f.code + " " + f.tag).toLowerCase() });
    plan(f).sems.forEach((s, si) => s.forEach(c => index.push({ t: c.name, s: `${f.name} · Semester ${si + 1} · ${c.crs} · ${c.topics}`, h: f.id, row: "row-" + c.id, k: (c.name + " " + c.topics).toLowerCase() })));
    f.tools.forEach(x => index.push({ t: x, s: `Tool used in ${f.name}`, h: f.id, row: "careers", k: x.toLowerCase() }));
    f.careers.forEach(x => index.push({ t: x, s: `Career in ${f.name}`, h: f.id, row: "careers", k: x.toLowerCase() }));
  });
  CALCS.forEach(c => index.push({ t: c.name + " calculator", s: c.desc, h: "calculators", row: "calc-" + c.id, k: (c.name + " " + c.desc + " calculator").toLowerCase() }));
}
const mark = (s, words) => { let out = esc(s); words.forEach(w => { if (w.length > 1) out = out.replace(new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>"); }); return out; };
function runSearch() {
  if (!index) buildIndex();
  const words = q.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) { results.innerHTML = `<p class="none">Try “thermodynamics”, “AutoCAD”, “machine learning”, “semester 5” topics or “PLC”.</p>`; return; }
  const hits = index.filter(x => words.every(w => x.k.includes(w))).slice(0, 60);
  results.innerHTML = hits.length ? hits.map((x, i) => `<a href="${window.ALLENG_PATH ? L(x.h) + (x.row ? "#" + x.row : "") : L(x.h)}" data-i="${i}">${mark(x.t, words)}<small>${mark(x.s, words)}</small></a>`).join("") : `<p class="none">No matches for “${esc(q.value)}”.</p>`;
  results._hits = hits;
}
function openSearch() { sheet.hidden = false; q.focus(); runSearch(); }
function closeSearch() { sheet.hidden = true; }
$("#openSearch").addEventListener("click", openSearch);
$("#closeSearch").addEventListener("click", closeSearch);
sheet.addEventListener("click", e => { if (e.target === sheet) closeSearch(); });
q.addEventListener("input", runSearch);
results.addEventListener("click", e => {
  const a = e.target.closest("a"); if (!a) return;
  const hit = results._hits[+a.dataset.i]; closeSearch();
  if (window.ALLENG_PATH) return; // real page links carry their own #anchor
  pendingScroll = hit.row || null;
  if (location.hash === "#" + hit.h) { e.preventDefault(); route(); }
});
addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); sheet.hidden ? openSearch() : closeSearch(); }
  if (e.key === "Escape" && !sheet.hidden) closeSearch();
  if (e.key === "/" && sheet.hidden && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); openSearch(); }
});

// shared with the chatbot
window.ALLENG = {
  plan, byId, progressOf,
  find(text, n = 8) {
    if (!index) buildIndex();
    const words = String(text).toLowerCase().split(/\W+/).filter(w => w.length > 2);
    if (!words.length) return [];
    return index.map(x => ({ x, s: words.filter(w => x.k.includes(w)).length })).filter(r => r.s).sort((a, b) => b.s - a.s).slice(0, n).map(r => r.x);
  },
  setCompare(a, b) { state.cmp = [a, b]; store.set("alleng-cmp", state.cmp); },
  render: pageFor
};

// export: the visible semester plan as rows
addEventListener("claude:export", e => {
  const f = byId(location.hash.slice(1)); if (!f) return;
  const rows = plan(f).sems.flatMap((s, si) => s.map(c => ({ Semester: si + 1, Course: c.name, "Credit hours": c.crs, Topics: c.topics, Done: state.done.has(c.id) ? "Yes" : "No" })));
  e.detail.setRows("#sems", rows);
});

// ---------- boot ----------
function start(d) {
  if (d && d.calc) state.calc = d.calc;
  if (d && d.cmp) state.cmp = d.cmp;
  if (!window.ALLENG_PATH) addEventListener("hashchange", route);
  route();
}
hot && hot.ready ? hot.ready(start) : start(hot && hot.data || {});
}
