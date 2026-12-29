const $ = (id) => document.getElementById(id),
  I = (n) => icons[n] || "",
  esc = (v) =>
    String(v)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;"),
  num = (x) => x.toLocaleString("en-US", { maximumFractionDigits: 2 }),
  cash = (x) => (x < 0 ? "−" : "") + "฿" + num(Math.abs(x)),
  signed = (x) => (x > 0 ? "+" : "") + cash(x),
  round = (x) => Math.round(x * 100) / 100;
const sports = [
    "ฟุตบอล",
    "บาสเกตบอล",
    "เทนนิส",
    "วอลเลย์บอล",
    "เบสบอล",
    "ฮอกกี้",
    "อื่น ๆ",
  ],
  tiers = ["สูงสุด / ลีกใหญ่", "ระดับรอง", "เล็ก / ท้องถิ่น", "เยาวชน / กระชับมิตร"],
  markets = [
    "เจ้าบ้านชนะ",
    "ทีมเยือนชนะ",
    "เสมอ",
    "สูง",
    "ต่ำ",
    "แต้มต่อเจ้าบ้าน",
    "แต้มต่อทีมเยือน",
  ],
  levels = ["ต่ำ", "กลาง", "สูง", "สูงมาก"],
  conf = ["ต่ำมาก", "ต่ำ", "กลาง", "สูง", "สูงมาก"],
  states = ["กำลังแข่ง", "รอแข่ง", "จบแล้ว", "รอผล"],
  colors = ["green", "blue", "gray", "gold"],
  stages = ["เก็บไว้", "วิเคราะห์แล้ว", "วางแผน", "ยืนยันแล้ว", "สรุปผล", "ยกเลิก"];
const real = () => new Date(Date.now() + 25200000).toISOString().slice(0, 16),
  stamp = (s) => Date.parse(s + "Z") / 60000,
  iso = (t) => new Date(t * 60000).toISOString().slice(0, 16),
  day = (t) => iso(t).slice(0, 10),
  hm = (t) => iso(t).slice(11),
  today = real().slice(0, 10),
  base = stamp(today + "T00:00"),
  dateText = (d) =>
    new Date(d).toLocaleDateString("th-TH", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
let demo = initialDemo(),
  db,
  page = 0,
  date = today,
  tab = -1,
  query = "",
  sport = "",
  risk = "",
  shift = 0,
  period = 2,
  metric = 0;
function seed(sample) {
  let d = {
    fund: 50000,
    sr: [1, 2, 2, 2, 2, 2, 3],
    lr: [1, 2, 3, 4],
    hour: 5,
    daily: 15,
    loss: 5,
    rows: [],
    moves: [],
    start: Date.now(),
    date: today,
  };
  if (!sample) return d;
  const teams = [
    ["Arsenal", "Chelsea", "พรีเมียร์ลีก"],
    ["Real Madrid", "Sevilla", "ลาลีกา"],
    ["Inter Milan", "Roma", "เซเรีย อา"],
    ["Liverpool", "Brighton", "พรีเมียร์ลีก"],
    ["Bayern", "Dortmund", "บุนเดสลีกา"],
    ["PSG", "Lyon", "ลีกเอิง"],
    ["Man City", "Everton", "พรีเมียร์ลีก"],
    ["Barcelona", "Valencia", "ลาลีกา"],
    ["Milan", "Napoli", "เซเรีย อา"],
    ["Lakers", "Celtics", "NBA"],
    ["Leeds", "Hull City", "แชมเปียนชิป"],
    ["Ajax", "PSV", "เอเรดิวิซี"],
    ["Tottenham", "West Ham", "พรีเมียร์ลีก"],
    ["Juventus", "Genoa", "เซเรีย อา"],
  ];
  [
    1140, 1155, 1170, 1260, 1275, 1320, 960, 990, 1005, 1380, 1410, 1350, 1210,
    1260,
  ].forEach((t, i) => {
    let [a, b, l] = teams[i],
      st =
        i < 3
          ? 3
          : i < 6
            ? 2
            : i < 8
              ? 4
              : i === 8
                ? 3
                : i < 10
                  ? 2
                  : i < 12
                    ? 1
                    : 0;
    d.rows.push({
      id: i + 1,
      a,
      b,
      l,
      s: i === 9 ? 1 : 0,
      k: i === 10 ? 1 : 0,
      t: base + t,
      d: 105,
      m: [0, 3, 5, 0, 4, 1, 0, 3, 1, 0, 0, 1, 0, 3][i],
      line: i === 2 ? -0.5 : 2.5,
      o: [1.85, 1.92, 2.05, 1.75, 1.9, 2, 1.9, 1.8, 2.1, 1.95, 1.7, 1.9, 2, 2][
        i
      ],
      p: [78, 68, 59, 73, 62, 55, 72, 66, 58, 52, 65, 75, 50, 50][i],
      c: [3, 2, 1, 3, 2, 1, 3, 3, 2, 1, 2, 3, 2, 2][i],
      pct: [2, 1.5, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1][i],
      ref: 50000,
      st,
      x: st === 4 ? 2 : i === 0 || i === 8 ? 1 : 0,
      y: st === 4 || i === 1 || i === 8 ? 1 : 0,
      lock: st >= 3 ? base + t - 20 : null,
      end: st === 4 ? base + t + 105 : null,
      note: "",
    });
  });
  // Synthetic completed matches for the rolling 14-day report.
  for (let days = 1; days <= 13; days++) {
    for (let k = 0; k < 3; k++) {
      const i = days * 3 + k;
      const r = d.rows[(days * 5 + k) % 12];
      const t = base - days * 1440 + 840 + 135 * k;
      const x = (i * 5 + days) % 4;
      const y = (days * k + days + 1) % 3;
      d.rows.push({
        ...r,
        id: 100 + i,
        t,
        lock: t - 30,
        end: t + r.d,
        st: 4,
        x: r.s ? 90 + 8 * x : x,
        y: r.s ? 95 + 6 * y : y,
        pct: k === 0 ? 0.5 : 1,
      });
    }
  }
  return d;
}
const key = () => (demo ? "mp-demo-1" : "mp-real-1");
function now() {
  return demo
    ? stamp(db.date + "T19:40") + Math.floor((Date.now() - db.start) / 60000)
    : stamp(real());
}
// Keep the original rounding for rows confirmed before confirmation history existed.
const legacyRecord = (r) =>
  r.st >= 3 && !r.audit?.some((log) => log.action === "confirm");
// For new entries, round half-satang ties away from zero once.
const cents = (amount) => Math.round(amount * 100);
const stake = (r) =>
    legacyRecord(r)
      ? round((r.ref * r.pct) / 100)
      : Math.round((cents(r.ref) * cents(r.pct)) / 10000) / 100,
  hasScore = (r) =>
    r.st === 4 ||
    (r.st === 3 && (!r.audit || r.audit.some((log) => log.action === "live"))),
  status = (r) => (r.st >= 4 ? 2 : r.t > now() ? 1 : r.t + r.d > now() ? 0 : 3);
function outcome(r) {
  const { x, y, m, line } = r;
  if (m < 3) return (m === 0 ? x > y : m === 1 ? x < y : x === y) ? 1 : -1;
  const side = (v) =>
    Math.sign([0, 0, 0, x + y - v, v - x - y, x - y + v, y - x + v][m]);
  return Number.isInteger(line * 2)
    ? side(line)
    : (side(line - 0.25) + side(line + 0.25)) / 2;
}
function profit(r) {
  let z = outcome(r);
  if (legacyRecord(r)) return round(stake(r) * z * (z > 0 ? r.o - 1 : 1));
  const rate = z > 0 ? cents(r.o) - 100 : 100;
  return (
    (Math.sign(z) * Math.round((cents(stake(r)) * Math.abs(z) * rate) / 100)) /
    100
  );
}
const result = (r) =>
    ["เสีย", "เสียครึ่ง", "คืนทุน", "ได้ครึ่ง", "ชนะ"][2 + 2 * outcome(r)],
  sum = (rs, fn) => round(rs.reduce((a, r) => a + fn(r), 0)),
  closed = () => db.rows.filter((r) => r.st === 4),
  balance = () =>
    round(db.fund + sum(db.moves, (m) => m.v) + sum(closed(), profit)),
  held = () =>
    sum(
      db.rows.filter((r) => r.st === 3),
      stake,
    ),
  free = () => round(balance() - held()),
  plan = () =>
    db.rows
      .filter((r) => r.st >= 2 && r.st <= 4 && day(r.t) === date)
      .sort((a, b) => a.t - b.t);
const grade = (r) =>
  Math.max(
    db.sr[r.s],
    db.lr[r.k],
    r.pct > 3 ? 4 : r.pct > 2 ? 3 : r.pct > 1 ? 2 : 1,
    r.c < 2 || r.p < 50 ? 3 : r.c === 2 || r.p < 65 ? 2 : 1,
  ) - 1;
const pick = (r) =>
  [r.a, r.b, "เสมอ", "สูง", "ต่ำ", r.a, r.b][r.m] +
  (r.m >= 3 ? " " + (r.m >= 5 && r.line > 0 ? "+" : "") + r.line : "");
const find = (id) => db.rows.find((r) => r.id === id);
function hourKey(r) {
  return iso(r.t).slice(0, 13);
}
function limits(r) {
  let a = db.rows.filter((q) => [3, 4].includes(q.st) && day(q.t) === day(r.t));
  return [
    sum(
      a.filter((q) => hourKey(q) === hourKey(r)),
      stake,
    ),
    sum(a, stake),
    -sum(
      closed().filter((q) => day(q.end) === day(now())),
      profit,
    ),
  ];
}
function stats(a) {
  let b = a.filter(
      (r) => outcome(r) !== 0 && Number.isFinite(r.lock) && r.lock < r.t,
    ),
    n = b.length,
    avg = (f) => (n ? round(sum(b, f) / n) : null),
    v = sum(a, stake),
    p = sum(a, profit);
  return [
    p,
    v,
    avg((r) => r.p),
    avg((r) => (outcome(r) > 0 ? 100 : 0)),
    avg((r) => r.c + 1),
    v ? round((p * 100) / v) : null,
    n,
  ];
}
const fmt = (z, i) =>
  z === null ? "—" : i < 2 ? cash(z) : i === 4 ? num(z) + "/5" : num(z) + "%";
