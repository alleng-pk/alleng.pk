// ALLENG chatbot: Claude answers (sample capability) when available, otherwise answers from the site's own data.
{
const FIELDS = window.FIELDS, CALCS = window.CALCS, A = window.ALLENG;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ROUTES = new Set(["home", "compare", "calculators", "progress", ...FIELDS.map(f => f.id)]);

// ---------- facts shared by both modes ----------
const ADMISSION = "Engineering (PEC): FSc Pre-Engineering or equivalent with at least 60% marks; DAE holders can apply on reserved seats. Computer Science / Software Engineering (HEC, NCEAC): FSc Pre-Engineering, ICS or equivalent, usually at least 50%. Entry tests: ETEA for UET Peshawar and Khyber Pakhtunkhwa universities, ECAT for UET Lahore and Punjab, NET for NUST, and each university's own test at GIKI, PIEAS, FAST and others. Merit is usually a weighted mix of matric, FSc and entry-test marks. Rules change every year, so check the current prospectus.";
const PEC = "Graduates of PEC-accredited engineering programmes register with the Pakistan Engineering Council as a Registered Engineer (RE). With experience and the Engineering Practice Examination (EPE) they can become a Professional Engineer (PE). Pakistan is a full signatory of the Washington Accord. BS Computer Science and BS Software Engineering are accredited by NCEAC, not PEC.";
const CREDITS = "Credit hours are written theory + lab: '3+1' means three theory credits and one lab credit (usually a three-hour lab each week). PEC engineering degrees run 8 semesters and about 130-140 credit hours.";

// ---------- formatting ----------
function fmt(text) {
  // escape first, then a small safe subset of Markdown
  let h = esc(text);
  h = h.replace(/\[([^\]]+)\]\(#([a-z0-9-]+)\)/g, (m, t, id) => ROUTES.has(id) ? `<a href="${window.ALLENG_LINK(id)}">${t}</a>` : t);
  h = h.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
  return h.split(/\n{2,}/).map(p => `<p>${p.split("\n").map(l => /^\s*[-*•]\s+/.test(l) ? `<span class="li">${l.replace(/^\s*[-*•]\s+/, "")}</span>` : l + "<br>").join("").replace(/<br>$/, "")}</p>`).join("");
}

// ---------- local answers (no Claude needed) ----------
const ALIAS = {
  civil: ["civil"], mechanical: ["mechanical"], electrical: ["electrical", "ee", "power engineering"],
  electronics: ["electronics", "electronic", "telecom", "communication engineering"],
  "computer-engineering": ["computer systems", "computer engineering", "cse", "computer system"],
  "computer-science": ["computer science", "bscs", " cs "], software: ["software", "bsse", " se "],
  mechatronics: ["mechatronics", "mechatronic", "robotics"], chemical: ["chemical", "chem eng"],
  aerospace: ["aerospace", "aeronautical", "avionics", "aero"], biomedical: ["biomedical", "bme", "medical engineering"],
  industrial: ["industrial"], environmental: ["environmental", "environment"], petroleum: ["petroleum", "oil and gas", "oil & gas"],
  mining: ["mining", "mines"], materials: ["materials", "metallurgy", "metallurgical"]
};
function fieldsIn(q) {
  const s = " " + q.toLowerCase().replace(/[^a-z0-9&]+/g, " ") + " ";
  const pos = f => Math.min(...ALIAS[f.id].map(a => { a = a.trim(); return s.indexOf(" " + a + (a.length <= 4 ? " " : "")); }).filter(i => i >= 0));
  return FIELDS.filter(f => Number.isFinite(pos(f))).sort((a, b) => pos(a) - pos(b));
}
const link = f => `[${f.name}](#${f.id})`;
const list = a => a.map(x => "- " + x).join("\n");

function localAnswer(q) {
  const ql = q.toLowerCase(), fs = fieldsIn(q), f = fs[0];
  const semM = ql.match(/(?:semester|sem)\s*(\d)|(\d)\s*(?:st|nd|rd|th)?\s*(?:semester|sem)\b/);
  const sem = semM ? +(semM[1] || semM[2]) : 0;
  const has = re => re.test(ql);

  if (fs.length >= 2 && has(/differ|vs|versus|compare|better|or /)) {
    const [a, b] = fs, pa = A.plan(a), pb = A.plan(b);
    A.setCompare(a.id, b.id);
    return `**${a.name}** has ${pa.tot} credit hours and ${pa.labs} lab courses; **${b.name}** has ${pb.tot} credit hours and ${pb.labs} lab courses.\n\n${a.name}: ${a.tag}\n${b.name}: ${b.tag}\n\nNeither is "better": pick the one whose courses and careers interest you. See them side by side on the [Compare page](#compare).`;
  }
  if (has(/admission|entry test|etea|ecat|\bnet\b|merit|eligib|fsc|intermediate|get in|apply/)) return ADMISSION;
  if (f && sem >= 1 && sem <= 8) {
    const s = A.plan(f).sems[sem - 1];
    return `**${f.name}, semester ${sem}** (${s.reduce((x, c) => x + c.cr, 0)} credit hours):\n${list(s.map(c => `${c.name} (${c.crs})`))}\n\nOpen the ${link(f)} page for the topics in each course.`;
  }
  if (f && has(/career|job|scope|future|work|employ|salary|pay/))
    return `Careers after **${f.name}**:\n${list(f.careers)}\n\nWhere graduates work: ${f.sectors.join(", ")}.${has(/salary|pay/) ? "\n\nALLENG doesn't list salaries; they vary a lot by employer, city and experience." : ""}\n\nMore on the ${link(f)} page.`;
  if (f && has(/tool|software|program|learn|skill/)) return `Software and tools to learn for **${f.name}**:\n${list(f.tools)}`;
  if (f && has(/universit|where|institute|college|study/)) return `**${f.name}** is offered at (a selection, not a ranking):\n${list(f.unis)}\n\nCheck each university's prospectus for seats and merit.`;
  if (has(/\bpec\b|licen|registered engineer|professional engineer|accredit/)) return PEC + (f ? `\n\nFor ${f.name}:\n${list(f.certs)}` : "");
  if (f && has(/special|elective|option/)) return `**${f.name}** specialisations:\n${list(f.spec)}\n\nTypical electives: ${f.electives.join(", ")}.`;
  if (f && has(/formula|equation/)) return `Key formulas in **${f.name}**:\n${list(f.formulas.map(([e, m]) => `${e}: ${m}`))}`;
  if (f && has(/book|textbook|read/)) return `Standard textbooks for **${f.name}**:\n${list(f.books.map(([t, a]) => `${t} (${a})`))}`;
  if (has(/calculat/)) {
    const c = f ? CALCS.find(x => x.field === f.id) : null;
    return c ? `The ${f.name} page has a **${c.name}** calculator: ${c.desc} Try it on the ${link(f)} page or see [all calculators](#calculators).` : `ALLENG has ${CALCS.length} calculators, one per discipline. Open [Calculators](#calculators).`;
  }
  if (has(/credit|hour|3\+1|lab/) && !f) return CREDITS;
  if (f && has(/credit|hour|lab|course|subject|how many/)) { const p = A.plan(f); return `**${f.name}** has ${p.all.length} courses over 8 semesters, ${p.tot} credit hours in total, and ${p.labs} courses with labs. ${CREDITS}`; }
  if (f) { const p = A.plan(f); return `**${f.name}**: ${f.tag}\n\n${f.about}\n\n${p.tot} credit hours, ${p.all.length} courses, ${p.labs} with labs. Open the ${link(f)} page for the full 8-semester plan.`; }
  if (has(/which|choose|best|suggest|recommend|confus/)) return `It depends on what you enjoy:\n- Building big structures: [Civil](#civil)\n- Machines and energy: [Mechanical](#mechanical)\n- Power and electricity: [Electrical](#electrical)\n- Coding and AI: [Computer Science](#computer-science) or [Software](#software)\n- Robots: [Mechatronics](#mechatronics)\n- Chemistry and plants: [Chemical](#chemical)\n- Aircraft and space: [Aerospace](#aerospace)\n- Medicine and devices: [Biomedical](#biomedical)\n\nTell me your favourite subjects and I'll narrow it down.`;
  if (has(/^(hi|hello|salam|assalam|hey|aoa)\b/)) return "Wa alaikum assalam! Ask me about any engineering degree: semester courses, careers, universities, admission or PEC registration.";
  const hits = A.find(q, 6);
  if (hits.length) return `Here's what I found on ALLENG:\n${list(hits.map(h => `${h.t}: ${h.s.split(" · ").slice(0, 2).join(" · ")} ([open](#${h.h}))`))}`;
  return "I couldn't find that on ALLENG. Try asking about a discipline (for example “semester 3 of electrical”), careers, universities, admission tests or PEC registration.";
}

// ---------- Claude mode ----------
let sample = null;
const SYSTEM = `You are the ALLENG assistant, a friendly guide on a website about engineering and computing degrees in Pakistan. The site covers 16 fields, each with an 8-semester scheme of studies in the HEC/PEC pattern (modelled on UET Peshawar and other Pakistani universities), careers, tools, formulas, universities and a calculator.
Rules:
- Use the tools to look up the site's data before answering questions about a field, its semesters, courses, careers or universities. Don't invent courses.
- Background facts: ${ADMISSION} ${PEC} ${CREDITS}
- Never invent fees, merit cut-offs, deadlines or salaries; say they vary and point to the university's prospectus.
- Be concise: usually under 150 words. Use short "- " bullet lines for lists and **bold** for key names. No headings or tables.
- Link site pages in Markdown as [Name](#id), using ids from the tools (for example [Civil Engineering](#civil), [Compare](#compare), [Calculators](#calculators)).
- Reply in the user's language (English, Urdu or Roman Urdu).
- For questions unrelated to studying engineering or engineering careers, politely say you can help with engineering degrees.`;
const TOOLS = [
  { name: "list_fields", description: "List the 16 disciplines on ALLENG with id, name, family, total credit hours and one-line summary.",
    inputSchema: { type: "object", properties: {} },
    execute: () => FIELDS.map(f => { const p = A.plan(f); return { id: f.id, name: f.name, code: f.code, family: f.fam, credit_hours: p.tot, lab_courses: p.labs, summary: f.tag }; }) },
  { name: "get_field", description: "Full details of one discipline: overview, 8-semester plan (course, credit hours theory+lab, topics), specialisations, electives, careers, sectors, tools, formulas, universities, certificates, books. Pass semester (1-8) to get just that semester.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "Field id from list_fields, e.g. civil, computer-science" }, semester: { type: "number" } }, required: ["id"] },
    execute: ({ id, semester }) => {
      const f = A.byId(id); if (!f) throw new Error("Unknown field id. Call list_fields.");
      const p = A.plan(f), sem = (s, i) => ({ semester: i + 1, credit_hours: s.reduce((x, c) => x + c.cr, 0), courses: s.map(c => `${c.name} (${c.crs}): ${c.topics}`) });
      if (semester >= 1 && semester <= 8) return { field: f.name, ...sem(p.sems[semester - 1], semester - 1) };
      return { id: f.id, name: f.name, overview: f.about, suits: f.fit, credit_hours: p.tot, courses: p.all.length, lab_courses: p.labs,
        year_themes: f.years, semesters: p.sems.map(sem), specialisations: f.spec, electives: f.electives, careers: f.careers, sectors: f.sectors,
        tools: f.tools, formulas: f.formulas.map(x => x.join(": ")), universities: f.unis, certificates: f.certs, bodies: f.bodies,
        books: f.books.map(x => x.join(" by ")), calculator: (CALCS.find(c => c.id === f.calc) || {}).name };
    } },
  { name: "search_site", description: "Keyword search across all courses, topics, tools, careers and calculators on ALLENG. Use to find which fields teach a topic.",
    inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
    execute: ({ query }) => A.find(query, 12).map(h => ({ title: h.t, where: h.s.slice(0, 160), page_id: h.h })) }
];

// ---------- UI ----------
const box = document.createElement("div");
box.innerHTML = `
<button class="chatfab" id="chatOpen" type="button" aria-expanded="false" aria-controls="chatPanel">
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="9" cy="10.5" r="1.2" fill="currentColor"/><circle cx="12.5" cy="10.5" r="1.2" fill="currentColor"/><circle cx="16" cy="10.5" r="1.2" fill="currentColor"/></svg>
  <span>Ask ALLENG</span>
</button>
<section class="chat" id="chatPanel" role="dialog" aria-label="ALLENG assistant" hidden>
  <header class="chathead">
    <div><b>ALLENG assistant</b><small id="chatMode">Quick answers from ALLENG's data</small></div>
    <div class="row"><button class="ghost sm" id="chatClear" type="button">New chat</button><button class="ghost sm" id="chatClose" type="button" aria-label="Close chat">Close</button></div>
  </header>
  <div class="chatlog" id="chatLog" aria-live="polite"></div>
  <div class="chatsug" id="chatSug"></div>
  <form class="chatform" id="chatForm">
    <textarea id="chatIn" rows="1" placeholder="Ask about courses, careers, admission…" aria-label="Your question"></textarea>
    <button class="btn" type="submit" id="chatSend">Send</button>
  </form>
</section>`;
document.body.append(box);
const $ = s => document.querySelector(s);
const log = $("#chatLog"), input = $("#chatIn"), panel = $("#chatPanel"), fab = $("#chatOpen"), send = $("#chatSend");
const SUGG = ["Which engineering should I choose?", "Semester 5 of Civil Engineering", "Careers after Mechatronics", "How do I get admission in UET Peshawar?", "Computer Science vs Software Engineering"];

let msgs = [];
try { msgs = JSON.parse(sessionStorage.getItem("alleng-chat") || "[]"); } catch (e) {}
const save = () => { try { sessionStorage.setItem("alleng-chat", JSON.stringify(msgs.slice(-30))); } catch (e) {} };
const greet = "Assalam o alaikum! I'm the ALLENG assistant. Ask me about any engineering degree: semester courses, careers, universities, admission tests or PEC registration.";

function bubble(role, text) {
  const d = document.createElement("div"); d.className = "msg " + role;
  d.innerHTML = fmt(text); log.append(d); log.scrollTop = log.scrollHeight; return d;
}
function render() {
  log.innerHTML = ""; bubble("bot", greet); msgs.forEach(m => bubble(m.role === "user" ? "me" : "bot", m.content));
  $("#chatSug").innerHTML = msgs.length ? "" : SUGG.map(s => `<button type="button" class="chip">${esc(s)}</button>`).join("");
}
let busy = false, ctrl = null;
async function ask(q) {
  q = q.trim(); if (!q || busy) return;
  busy = true; send.disabled = true; $("#chatSug").innerHTML = "";
  msgs.push({ role: "user", content: q }); bubble("me", q); save();
  const out = bubble("bot", "…"); out.classList.add("wait");
  let answer = "";
  if (sample) {
    try {
      ctrl = new AbortController();
      const hist = msgs.slice(-12).map((m, i, a) => ({ role: m.role, content: i === 0 && m.role === "user" ? SYSTEM + "\n\nVisitor's question: " + m.content : m.content }));
      if (hist[0].role !== "user") hist.shift();
      if (!hist[0].content.startsWith("You are the ALLENG")) hist[0] = { role: "user", content: SYSTEM + "\n\nVisitor's question: " + hist[0].content };
      const r = await sample(hist, { tools: TOOLS, cache: false, signal: ctrl.signal, onText: ({ text }) => { out.classList.remove("wait"); out.innerHTML = fmt(text); log.scrollTop = log.scrollHeight; } });
      answer = r.text;
    } catch (e) {
      if (e && e.code === "not_granted") { sample = null; setMode(); }
      answer = localAnswer(q) + (e && e.code === "rate_limited" ? "\n\n(Claude is busy right now, so this is a quick answer from ALLENG's data.)" : "");
    }
  } else answer = localAnswer(q);
  out.classList.remove("wait"); out.innerHTML = fmt(answer);
  msgs.push({ role: "assistant", content: answer }); save();
  log.scrollTop = log.scrollHeight; busy = false; send.disabled = false; ctrl = null;
}
function setMode() { $("#chatMode").textContent = sample ? "Answers by Claude, using ALLENG's data" : "Quick answers from ALLENG's data"; }
function open(v) {
  panel.hidden = !v; fab.setAttribute("aria-expanded", v); fab.hidden = v;
  if (v) { if (!log.childElementCount) render(); input.focus(); } else fab.focus();
}

fab.addEventListener("click", () => open(true));
$("#chatClose").addEventListener("click", () => open(false));
$("#chatClear").addEventListener("click", () => { if (ctrl) ctrl.abort(); msgs = []; save(); render(); input.focus(); });
$("#chatForm").addEventListener("submit", e => { e.preventDefault(); const q = input.value; input.value = ""; input.style.height = ""; ask(q); });
input.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#chatForm").requestSubmit(); } });
input.addEventListener("input", () => { input.style.height = ""; input.style.height = Math.min(input.scrollHeight, 120) + "px"; });
$("#chatSug").addEventListener("click", e => { const b = e.target.closest("button"); if (b) ask(b.textContent); });
log.addEventListener("click", e => { const a = e.target.closest("a[href^='#']"); if (a && matchMedia("(max-width:600px)").matches) open(false); });
panel.addEventListener("keydown", e => { if (e.key === "Escape") open(false); });

// light up Claude answers when this viewer can use them
if (window.claude && window.claude.use) window.claude.use("sample").then(s => { sample = s || null; setMode(); }).catch(() => {});
}
