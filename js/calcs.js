// ALLENG calculators. Each run(v) returns { out: [[label, value, unit]], sub: "substitution text" }.
{
const f = (x, d = 2) => Number.isFinite(x) ? x.toLocaleString("en-US", { maximumFractionDigits: d }) : "—";
const PI = Math.PI;
const human = s => {
  if (!Number.isFinite(s)) return "longer than the age of the universe";
  if (s < 1e-6) return f(s * 1e9, 1) + " ns";
  if (s < 1e-3) return f(s * 1e6, 1) + " µs";
  if (s < 1) return f(s * 1e3, 1) + " ms";
  if (s < 60) return f(s, 2) + " s";
  if (s < 3600) return f(s / 60, 1) + " min";
  if (s < 86400) return f(s / 3600, 1) + " h";
  if (s < 3.15e7) return f(s / 86400, 1) + " days";
  if (s < 4.3e17) return f(s / 3.15e7, 1) + " years";
  return "longer than the age of the universe";
};

window.CALCS = [
{
  id: "beam", field: "civil", name: "Simply supported beam",
  desc: "Moment, shear, bending stress and deflection of a rectangular beam under uniform load.",
  formula: "M = wL²/8 · V = wL/2 · I = bh³/12 · σ = M(h/2)/I · δ = 5wL⁴/384EI",
  inputs: [["w", "Uniform load w", "kN/m", 20], ["L", "Span L", "m", 6], ["b", "Width b", "mm", 300], ["h", "Depth h", "mm", 500], ["E", "Elastic modulus E", "GPa", 25]],
  run: v => {
    const M = v.w * v.L ** 2 / 8, V = v.w * v.L / 2, I = v.b * v.h ** 3 / 12;
    const s = M * 1e6 * (v.h / 2) / I;
    const d = 5 * v.w * (v.L * 1000) ** 4 / (384 * v.E * 1000 * I);
    const ratio = v.L * 1000 / d;
    return { out: [["Max moment M", f(M), "kN·m"], ["Max shear V", f(V), "kN"], ["Second moment I", f(I / 1e6, 1) + " × 10⁶", "mm⁴"], ["Max bending stress σ", f(s), "MPa"], ["Mid-span deflection δ", f(d), "mm"], ["Span / deflection", "L/" + f(ratio, 0) + (ratio >= 250 ? " (passes L/250)" : " (fails L/250)"), ""]],
      sub: `M = ${v.w} × ${v.L}² / 8 = ${f(M)} kN·m;  δ = 5 × ${v.w} × ${v.L * 1000}⁴ / (384 × ${v.E * 1000} × ${f(I, 0)}) = ${f(d)} mm` };
  },
  notes: ["Linear elastic, uncracked rectangular section", "Self-weight is included only if you add it to w", "L/250 is a common serviceability limit for total deflection"]
},
{
  id: "shaft", field: "mechanical", name: "Shaft power and torsion",
  desc: "Torque and shear stress in a solid circular shaft, with factor of safety.",
  formula: "T = 60P / 2πN · τ = 16T / πd³ · FS = τ_allow / τ",
  inputs: [["P", "Power P", "kW", 15], ["N", "Speed N", "rpm", 1450], ["d", "Shaft diameter d", "mm", 40], ["ta", "Allowable shear stress", "MPa", 40]],
  run: v => {
    const T = 60 * v.P * 1000 / (2 * PI * v.N), tau = 16 * T * 1000 / (PI * v.d ** 3), fs = v.ta / tau;
    const dmin = Math.cbrt(16 * T * 1000 / (PI * v.ta));
    return { out: [["Torque T", f(T), "N·m"], ["Shear stress τ", f(tau), "MPa"], ["Factor of safety", f(fs), ""], ["Minimum diameter", f(dmin, 1), "mm"]],
      sub: `T = 60 × ${v.P * 1000} / (2π × ${v.N}) = ${f(T)} N·m;  τ = 16 × ${f(T * 1000, 0)} / (π × ${v.d}³) = ${f(tau)} MPa` };
  },
  notes: ["Pure torsion: bending and keyway stress concentrations are ignored", "Steady load; apply shock factors for fluctuating torque"]
},
{
  id: "threephase", field: "electrical", name: "Three-phase power",
  desc: "Real, apparent and reactive power of a balanced three-phase load.",
  formula: "S = √3·V_L·I_L · P = S·cos φ · Q = S·sin φ",
  inputs: [["V", "Line voltage V_L", "V", 400], ["I", "Line current I_L", "A", 50], ["pf", "Power factor cos φ", "", 0.85]],
  run: v => {
    const S = Math.sqrt(3) * v.V * v.I / 1000, P = S * v.pf, Q = S * Math.sin(Math.acos(Math.min(1, v.pf)));
    return { out: [["Real power P", f(P), "kW"], ["Apparent power S", f(S), "kVA"], ["Reactive power Q", f(Q), "kvar"], ["Phase voltage (star)", f(v.V / Math.sqrt(3), 1), "V"]],
      sub: `S = √3 × ${v.V} × ${v.I} = ${f(S)} kVA;  P = ${f(S)} × ${v.pf} = ${f(P)} kW` };
  },
  notes: ["Balanced, sinusoidal supply", "400 V line voltage is the standard LV supply in Pakistan"]
},
{
  id: "rc", field: "electronics", name: "RC low-pass filter",
  desc: "Cut-off frequency, time constant and attenuation at a test frequency.",
  formula: "f_c = 1 / 2πRC · τ = RC · |H| = 1/√(1 + (f/f_c)²)",
  inputs: [["R", "Resistance R", "kΩ", 10], ["C", "Capacitance C", "nF", 100], ["fr", "Test frequency f", "Hz", 1000]],
  run: v => {
    const R = v.R * 1e3, C = v.C * 1e-9, fc = 1 / (2 * PI * R * C), H = 1 / Math.sqrt(1 + (v.fr / fc) ** 2);
    return { out: [["Cut-off f_c", f(fc, 1), "Hz"], ["Time constant τ", f(R * C * 1e3, 3), "ms"], ["Gain at f", f(H, 3), "V/V"], ["Gain at f", f(20 * Math.log10(H), 1), "dB"]],
      sub: `f_c = 1 / (2π × ${R} × ${f(C * 1e9, 1)}e-9) = ${f(fc, 1)} Hz` };
  },
  notes: ["Ideal components and zero source impedance", "Unloaded output"]
},
{
  id: "amdahl", field: "computer-engineering", name: "Amdahl's law speedup",
  desc: "How much a program speeds up on more cores when only part of it runs in parallel.",
  formula: "S = 1 / ((1 − p) + p/s) · Efficiency = S / s",
  inputs: [["p", "Parallel fraction p", "%", 90], ["s", "Number of cores s", "", 8]],
  run: v => {
    const p = v.p / 100, S = 1 / ((1 - p) + p / v.s), max = 1 / (1 - p);
    return { out: [["Speedup S", f(S) + "×", ""], ["Parallel efficiency", f(S / v.s * 100, 1), "%"], ["Limit with infinite cores", p >= 1 ? "unbounded" : f(max) + "×", ""]],
      sub: `S = 1 / ((1 − ${p}) + ${p} / ${v.s}) = ${f(S)}` };
  },
  notes: ["Fixed problem size (strong scaling)", "Ignores communication and synchronisation overhead"]
},
{
  id: "bigo", field: "computer-science", name: "Algorithm growth",
  desc: "Running time for common complexity classes on input size n.",
  formula: "time = operations(n) / operations per second",
  inputs: [["n", "Input size n", "", 1000000], ["ops", "Operations per second", "", 1000000000]],
  run: v => {
    const n = v.n, o = v.ops, lg = Math.log2(Math.max(n, 2));
    const two = n > 1100 ? Infinity : 2 ** n / o;
    return { out: [["O(log n)", human(lg / o), ""], ["O(n)", human(n / o), ""], ["O(n log n)", human(n * lg / o), ""], ["O(n²)", human(n * n / o), ""], ["O(n³)", human(n ** 3 / o), ""], ["O(2ⁿ)", human(two), ""]],
      sub: `n log n = ${f(n)} × ${f(lg, 1)} = ${f(n * lg, 0)} operations` };
  },
  notes: ["Constant factors are taken as 1", "10⁹ simple operations per second is a rough figure for one modern core"]
},
{
  id: "cocomo", field: "software", name: "Basic COCOMO estimate",
  desc: "Effort, schedule and team size for a software project from its size.",
  formula: "E = a·KLOC^b · T = c·E^d · People = E / T",
  inputs: [["k", "Size", "KLOC", 50], ["m", "Project type", "", "organic", ["organic", "semi-detached", "embedded"]]],
  run: v => {
    const t = { organic: [2.4, 1.05, 2.5, 0.38], "semi-detached": [3.0, 1.12, 2.5, 0.35], embedded: [3.6, 1.2, 2.5, 0.32] }[v.m] || [2.4, 1.05, 2.5, 0.38];
    const E = t[0] * v.k ** t[1], T = t[2] * E ** t[3];
    return { out: [["Effort E", f(E, 1), "person-months"], ["Schedule T", f(T, 1), "months"], ["Average team size", f(E / T, 1), "people"], ["Productivity", f(v.k * 1000 / E, 0), "LOC / person-month"]],
      sub: `E = ${t[0]} × ${v.k}^${t[1]} = ${f(E, 1)};  T = ${t[2]} × ${f(E, 1)}^${t[3]} = ${f(T, 1)}` };
  },
  notes: ["Boehm's 1981 basic model: a rough early estimate only", "Organic: small teams on familiar problems; embedded: tight hardware or regulatory constraints"]
},
{
  id: "gear", field: "mechatronics", name: "Motor and gearbox",
  desc: "Output torque, speed and power of a motor driving a gearbox.",
  formula: "τ_out = τ_in·N·η · ω_out = ω_in/N · P = τω",
  inputs: [["t", "Motor torque", "N·m", 0.5], ["n", "Motor speed", "rpm", 3000], ["N", "Gear ratio N", ": 1", 20], ["e", "Gearbox efficiency", "%", 85]],
  run: v => {
    const to = v.t * v.N * v.e / 100, no = v.n / v.N, pi = v.t * v.n * 2 * PI / 60, po = to * no * 2 * PI / 60;
    return { out: [["Output torque", f(to), "N·m"], ["Output speed", f(no, 1), "rpm"], ["Input power", f(pi, 1), "W"], ["Output power", f(po, 1), "W"]],
      sub: `τ_out = ${v.t} × ${v.N} × ${v.e / 100} = ${f(to)} N·m;  n_out = ${v.n} / ${v.N} = ${f(no, 1)} rpm` };
  },
  notes: ["Steady state, constant efficiency", "Check the gearbox's rated output torque before use"]
},
{
  id: "gas", field: "chemical", name: "Ideal gas",
  desc: "Moles, mass and density of a gas from pressure, volume and temperature.",
  formula: "n = PV / RT · m = n·M · ρ = PM / RT",
  inputs: [["P", "Pressure P", "kPa", 101.325], ["V", "Volume V", "m³", 1], ["T", "Temperature", "°C", 25], ["M", "Molar mass M", "g/mol", 28.97]],
  run: v => {
    const T = v.T + 273.15, n = v.P * 1000 * v.V / (8.314 * T), m = n * v.M / 1000;
    return { out: [["Amount n", f(n), "mol"], ["Mass m", f(m, 3), "kg"], ["Density ρ", f(m / v.V, 3), "kg/m³"], ["Molar volume", f(v.V / n * 1000, 2), "L/mol"]],
      sub: `n = ${v.P * 1000} × ${v.V} / (8.314 × ${f(T)}) = ${f(n)} mol` };
  },
  notes: ["Ideal behaviour: accurate at low pressure and high temperature", "28.97 g/mol is dry air"]
},
{
  id: "lift", field: "aerospace", name: "Wing lift and stall speed",
  desc: "Lift at a given speed and the stall speed for an aircraft's weight.",
  formula: "L = ½ρv²S·C_L · V_s = √(2W / ρS·C_Lmax)",
  inputs: [["r", "Air density ρ", "kg/m³", 1.225], ["v", "Airspeed v", "m/s", 40], ["S", "Wing area S", "m²", 16.2], ["cl", "Lift coefficient C_L", "", 1.2], ["m", "Aircraft mass", "kg", 1100], ["cm", "Max lift coefficient", "", 1.6]],
  run: v => {
    const q = 0.5 * v.r * v.v ** 2, L = q * v.S * v.cl, W = v.m * 9.81, vs = Math.sqrt(2 * W / (v.r * v.S * v.cm));
    return { out: [["Dynamic pressure q", f(q, 0), "Pa"], ["Lift L", f(L, 0), "N"], ["Mass supported", f(L / 9.81, 0), "kg"], ["Stall speed V_s", f(vs, 1) + " (" + f(vs * 1.944, 0) + " kt)", "m/s"]],
      sub: `L = 0.5 × ${v.r} × ${v.v}² × ${v.S} × ${v.cl} = ${f(L, 0)} N` };
  },
  notes: ["Level flight, sea-level standard air by default", "Defaults are sample values for a light four-seat aircraft"]
},
{
  id: "cardiac", field: "biomedical", name: "Cardiac output",
  desc: "Cardiac output, mean arterial pressure and cardiac index.",
  formula: "CO = HR × SV · MAP = DBP + (SBP − DBP)/3 · CI = CO / BSA",
  inputs: [["hr", "Heart rate", "bpm", 72], ["sv", "Stroke volume", "mL", 70], ["sbp", "Systolic pressure", "mmHg", 120], ["dbp", "Diastolic pressure", "mmHg", 80], ["h", "Height", "cm", 170], ["w", "Weight", "kg", 70]],
  run: v => {
    const co = v.hr * v.sv / 1000, map = v.dbp + (v.sbp - v.dbp) / 3, bsa = Math.sqrt(v.h * v.w / 3600);
    return { out: [["Cardiac output", f(co), "L/min"], ["Mean arterial pressure", f(map, 1), "mmHg"], ["Body surface area", f(bsa), "m²"], ["Cardiac index", f(co / bsa), "L/min/m²"]],
      sub: `CO = ${v.hr} × ${v.sv} mL = ${f(co)} L/min;  BSA = √(${v.h} × ${v.w} / 3600) = ${f(bsa)} m²` };
  },
  notes: ["For engineering coursework only, not for clinical decisions", "Mosteller formula for body surface area"]
},
{
  id: "eoq", field: "industrial", name: "Economic order quantity",
  desc: "Best order size, number of orders, total cost and reorder point.",
  formula: "EOQ = √(2DS/H) · TC = (D/Q)S + (Q/2)H · ROP = d × L",
  inputs: [["D", "Annual demand D", "units", 12000], ["S", "Cost per order S", "Rs", 5000], ["H", "Holding cost H", "Rs/unit/yr", 240], ["L", "Lead time", "days", 7]],
  run: v => {
    const Q = Math.sqrt(2 * v.D * v.S / v.H), n = v.D / Q, tc = n * v.S + Q / 2 * v.H, rop = v.D / 365 * v.L;
    return { out: [["EOQ", f(Q, 0), "units"], ["Orders per year", f(n, 1), ""], ["Days between orders", f(365 / n, 1), "days"], ["Annual ordering + holding cost", "Rs " + f(tc, 0), ""], ["Reorder point", f(rop, 0), "units"]],
      sub: `EOQ = √(2 × ${v.D} × ${v.S} / ${v.H}) = ${f(Q, 0)} units` };
  },
  notes: ["Constant demand and lead time, no stock-outs", "No quantity discounts"]
},
{
  id: "runoff", field: "environmental", name: "Rational method runoff",
  desc: "Peak storm runoff from a small catchment, for drain and culvert sizing.",
  formula: "Q = C·i·A / 360",
  inputs: [["c", "Runoff coefficient C", "", 0.7], ["i", "Rainfall intensity i", "mm/h", 50], ["A", "Catchment area A", "ha", 12], ["t", "Storm duration", "min", 30]],
  run: v => {
    const Q = v.c * v.i * v.A / 360;
    return { out: [["Peak runoff Q", f(Q, 3), "m³/s"], ["Peak runoff", f(Q * 1000, 0), "L/s"], ["Approx. runoff volume", f(Q * v.t * 60, 0), "m³"]],
      sub: `Q = ${v.c} × ${v.i} × ${v.A} / 360 = ${f(Q, 3)} m³/s` };
  },
  notes: ["Valid for small catchments (under about 80 ha)", "Duration should be at least the time of concentration; volume is a rough rectangular estimate"]
},
{
  id: "mud", field: "petroleum", name: "Hydrostatic mud pressure",
  desc: "Bottom-hole pressure of a mud column and overbalance against pore pressure.",
  formula: "P = 0.052 × MW × TVD",
  inputs: [["mw", "Mud weight MW", "ppg", 10.5], ["tvd", "True vertical depth", "ft", 10000], ["pp", "Pore pressure", "psi", 5000]],
  run: v => {
    const P = 0.052 * v.mw * v.tvd, ob = P - v.pp;
    return { out: [["Hydrostatic pressure", f(P, 0), "psi"], ["In SI", f(P * 0.006895, 1), "MPa"], ["Pressure gradient", f(0.052 * v.mw, 3), "psi/ft"], ["Overbalance", f(ob, 0) + (ob < 0 ? " (underbalanced: kick risk)" : ""), "psi"]],
      sub: `P = 0.052 × ${v.mw} × ${v.tvd} = ${f(P, 0)} psi` };
  },
  notes: ["Static mud column; circulating pressure (ECD) is higher", "Oilfield units: ppg and ft"]
},
{
  id: "blast", field: "mining", name: "Bench blast design",
  desc: "Rock volume, tonnage and powder factor per blast hole.",
  formula: "V = B × S × H · PF = Q / V",
  inputs: [["B", "Burden B", "m", 3], ["S", "Spacing S", "m", 3.5], ["H", "Bench height H", "m", 10], ["Q", "Explosive per hole", "kg", 60], ["d", "Rock density", "t/m³", 2.6]],
  run: v => {
    const V = v.B * v.S * v.H, t = V * v.d;
    return { out: [["Rock volume per hole", f(V, 1), "m³"], ["Tonnage per hole", f(t, 0), "t"], ["Powder factor", f(v.Q / V, 3), "kg/m³"], ["Powder factor", f(v.Q / t, 3), "kg/t"]],
      sub: `V = ${v.B} × ${v.S} × ${v.H} = ${f(V, 1)} m³;  PF = ${v.Q} / ${f(V, 1)} = ${f(v.Q / V, 3)} kg/m³` };
  },
  notes: ["Sub-drill is ignored in the volume", "Typical quarry powder factors are about 0.3 to 0.8 kg/m³ depending on rock"]
},
{
  id: "tensile", field: "materials", name: "Tensile test",
  desc: "Stress, strain and Young's modulus of a round test bar.",
  formula: "A₀ = πd²/4 · σ = F/A₀ · ε = ΔL/L₀ · E = σ/ε",
  inputs: [["F", "Load F", "kN", 30], ["d", "Bar diameter d", "mm", 10], ["L", "Gauge length L₀", "mm", 50], ["dl", "Extension ΔL", "mm", 0.09]],
  run: v => {
    const A = PI * v.d ** 2 / 4, s = v.F * 1000 / A, e = v.dl / v.L;
    return { out: [["Area A₀", f(A), "mm²"], ["Stress σ", f(s, 1), "MPa"], ["Strain ε", f(e, 5), ""], ["Young's modulus E", f(s / e / 1000, 1), "GPa"]],
      sub: `σ = ${v.F * 1000} / ${f(A)} = ${f(s, 1)} MPa;  E = ${f(s, 1)} / ${f(e, 5)} = ${f(s / e / 1000, 1)} GPa` };
  },
  notes: ["Valid only in the elastic region", "Steel is about 200 GPa, aluminium about 70 GPa"]
}
];
}
