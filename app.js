const tag = (t, c = "gray") => `<span class="tag ${c}">${t}</span>`,
  dot = '<i class="dot"></i>',
  btn = (txt, fn, cl = "", icon = "") =>
    `<button type="button" class="${cl}" onclick="${fn}">${I(icon)}${txt}</button>`,
  opt = (arr, v) =>
    arr
      .map(
        (s, i) =>
          `<option value="${i}" ${+v === i ? "selected" : ""}>${s}</option>`,
      )
      .join("");
const links = [
    "แผนประจำวัน",
    "รายการที่สนใจ",
    "วิเคราะห์แล้ว",
    "ไทม์ไลน์",
    "บัญชีเงินทุน",
    "เป้าหมายและวงเงิน",
    "รายงานผล",
    "ระดับความเสี่ยง",
    "ตั้งค่าและข้อมูล",
    "ทะเบียนการแข่งขัน",
  ],
  symbols = [
    "calendar-days",
    "bookmark",
    "chart-no-axes-combined",
    "clock-3",
    "wallet",
    "target",
    "chart-pie",
    "shield-check",
    "settings",
    "history",
  ];
function card(title, value, sub, i, c = "#078779", data = []) {
  let min = Math.min(...data),
    max = Math.max(...data),
    pts = data
      .map(
        (v, j) =>
          `${(j * 100) / (data.length - 1)},${33 - (28 * (v - min)) / (max - min || 1)}`,
      )
      .join(" ");
  return `<div class="card" style="--c:${c};--bg:${c}14"><div class="row"><span class="badge">${I(i)}</span>${title}</div><strong>${value}</strong><small>${sub}</small>${data.length > 1 ? `<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none"><polygon points="0,40 ${pts} 100,40" fill="${c}12"/><polyline fill="none" stroke="${c}" stroke-width="2.5" points="${pts}"/></svg>` : ""}</div>`;
}
function table(cols, body, id = "") {
  return `<div class="scroll"><table><thead><tr>${cols
    .split("|")
    .map((s) => `<th>${s}</th>`)
    .join(
      "",
    )}</tr></thead><tbody id="${id}">${body || '<tr><td colspan="15" class="empty">ยังไม่มีรายการ</td></tr>'}</tbody></table></div>`;
}
function modal(title, html) {
  $("dlg").innerHTML =
    `<div class="row between"><h2 id="dialog-title">${title}</h2>${btn("", "dlg.close()", "plain", "x")}</div>${html}`;
  $("dlg").querySelector("button").setAttribute("aria-label", "ปิดหน้าต่าง");
  if (!$("dlg").open) $("dlg").showModal();
  $("dlg").scrollTop = 0;
}
const field = (label, n, v, type = "number", attrs = 'min="0" step="any"') =>
    `<label>${label}<input required name="${n}" type="${type}" value="${esc(v)}" ${type === "number" ? attrs : ""}></label>`,
  select = (label, n, v, a) =>
    `<label>${label}<select name="${n}">${opt(a, v)}</select></label>`,
  submit = (t = "บันทึก") => `<button class="primary">${I("check")}${t}</button>`,
  form = (fn, body, end = submit()) =>
    `<form onsubmit="event.preventDefault();${fn}(Object.fromEntries(new FormData(this)))"><div class="fields">${body}</div>${end}</form>`;
function finish(msg = "บันทึกแล้ว") {
  if (!save()) return;
  dlg.close();
  render();
  $("toast").textContent = msg;
  clearTimeout(window.tt);
  window.tt = setTimeout(() => ($("toast").textContent = ""), 2800);
}
function panel(t, s) {
  return `<div class="box" style="margin-top:18px"><div class="pad"><h2>${t}</h2></div>${s}</div>`;
}

const groups = [
  ["วางแผนการแข่งขัน", [0, 1, 2, 3]],
  ["ติดตามและสรุปผล", [9, 4, 6]],
  ["จัดการระบบ", [5, 7, 8]],
];
const paths = [
  "plan",
  "watchlist",
  "analysis",
  "timeline",
  "wallet",
  "limits",
  "reports",
  "risk",
  "settings",
  "matches",
];
const action = (label, icon, fn, cls = "plain", extra = "") =>
  `<button type="button" class="${cls}" aria-label="${label}" title="${label}" onclick="${fn}" ${extra}>${I(icon)}</button>`;
const shortDay = (t) =>
  new Date(t * 60000).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const waiting = () => db.rows.filter((r) => r.st === 3 && status(r) === 3);
let renderedDB, previousPage, last;
function toggleMenu() {
  if (matchMedia("(max-width:960px)").matches) {
    $("nav").classList.toggle("show");
    if ($("nav").classList.contains("show"))
      $("nav").querySelector(".active").focus();
  } else document.body.classList.toggle("collapsed");
}
function closeMenu() {
  $("nav").classList.remove("show");
}
function go(i, restore = false) {
  if (!restore && location.hash !== `#${paths[i]}`)
    history.pushState({}, "", `#${paths[i]}`);
  page = i;
  resetFilters();
  shift = 0;
  closeMenu();
  render();
  window.scrollTo(0, 0);
}
function setDate(d) {
  if (!/^\d{4}-\d\d-\d\d$/.test(d) || d < "1900-01-01" || d > "9998-12-31")
    return;
  date = d;
  shift = 0;
  resetFilters();
  render();
}
function changeDay(i) {
  setDate(day(stamp(date + "T00:00") + 1440 * i));
}
function dateBar() {
  return `<div class="datebar row">${action("วันก่อนหน้า", "chevron-left", "changeDay(-1)")}<label class="date row">${I("calendar-days")}${dateText(date)}${I("chevron-down")}<input aria-label="เลือกวันที่" type="date" min="1900-01-01" max="9998-12-31" value="${date}" onchange="setDate(this.value)" onclick="try{this.showPicker()}catch{}"></label>${action("วันถัดไป", "chevron-right", "changeDay(1)")}</div>${day(now()) !== date ? btn("วันนี้", "setDate(day(now()))", "mini") : ""}`;
}
function navigation() {
  return (
    `<div class="logo"><svg width="34" height="34" viewBox="0 0 40 36" aria-hidden="true"><path fill="#40e4bf" d="M1 30 9 6h7l5 12L32 6h8l-8 24h-8l4-11-10 10-5-10-4 11z"/><path fill="#0ba18b" d="M13 19l3-13 5 12-3 11z"/></svg><div>Match<span>Plan</span></div>${action("ปิดเมนู", "x", "closeMenu()", "plain menu")}</div>` +
    groups
      .map(
        ([name, idx]) =>
          `<small>${name}</small>` +
          idx
            .map((i) => {
              const count =
                i === 1 || i === 2
                  ? db.rows.filter((r) => r.st === i - 1).length
                  : 0;
              return `<a href="#${paths[i]}" title="${links[i]}" ${page === i ? 'class="active" aria-current="page"' : ""} onclick="event.preventDefault();go(${i})">${I(symbols[i])}<span>${links[i]}</span>${count ? `<em>${count}</em>` : ""}</a>`;
            })
            .join(""),
      )
      .join("") +
    `<div class="bottom"><a tabindex="0" role="button" title="คู่มือใช้งาน" onclick="guide()" onkeydown="if(event.key==='Enter')guide()">${I("circle-help")}<span>คู่มือใช้งาน</span></a><div class="user row"><span class="avatar">${I("user-round")}</span><div>พื้นที่ส่วนตัว<small>จัดเก็บในเบราว์เซอร์</small></div></div></div>`
  );
}
function render() {
  if (renderedDB !== db) {
    renderedDB = db;
    fold = false;
    resetFilters();
    resetAnalytics();
    resetLedger();
    last = now();
  }
  if (
    previousPage !== page &&
    location.hash !== "#" + paths[page] &&
    (previousPage !== undefined || location.hash)
  )
    history.replaceState({}, "", `#${paths[page]}`);
  previousPage = page;
  document.title = links[page] + " • MatchPlan";
  const pending = waiting().length;
  $("nav").innerHTML = navigation();
  $("head").innerHTML =
    `<div class="row crumbs">${action("ย่อหรือขยายเมนู", "panel-left", "toggleMenu()", "plain hide-desktop-small")}${action("เปิดเมนู", "menu", "toggleMenu()", "plain menu")}<span class="hide">${groups.find((g) => g[1].includes(page))[0]} ${I("chevron-right")}</span><b>${links[page]}</b></div>
 <div class="row tools"><button class="finder" onclick="finder()" title="ค้นหาทั้งระบบ" aria-label="ค้นหาทั้งระบบ">${I("search")}<span>ค้นหาทั้งระบบ</span><kbd>Ctrl K</kbd></button>
 <button class="mode ${demo ? "demo" : "green"}" onclick="go(8)">${dot}${demo ? "โหมดตัวอย่าง" : "ข้อมูลของฉัน"}</button><span class="clock row" title="${demo ? "เวลาจำลอง" : "เวลาประเทศไทย"}">${I("clock-3")}<b id="clockText">${hm(now())}</b><span class="hide">${demo ? "เวลาจำลอง" : "เวลาไทย"}</span></span>
 <button type="button" class="plain bell" onclick="notifications()" aria-label="รายการรอผล ${pending} คู่" title="รายการรอผล">${I("bell")}${pending ? "<i></i>" : ""}</button></div>`;
  $("app").innerHTML =
    `<div class="row between heading"><h1>${links[page]}</h1><div class="row page-actions">${[0, 3, 5, 6].includes(page) ? dateBar() : ""}${page <= 3 ? btn("เพิ่มคู่แข่งขัน", "edit()", "primary", "plus") : page === 4 ? btn("ฝาก / ถอน", "move()", "primary", "arrow-left-right") : page === 9 ? btn("ส่งออกทั้งหมด", "csv()", "", "file-down") : ""}</div></div>` +
    [
      dashboard,
      listing,
      listing,
      () => timeline(true) + listing(),
      wallet,
      goals,
      reports,
      risks,
      settings,
      listing,
    ][page]();
  if (page <= 3 || page === 9) rows();
  if ((page === 0 || page === 3) && shift === 0) centerTrack();
  if (page === 4) renderLedger();
}
function showMatches(a) {
  return a
    .map(
      (r) =>
        `<button class="result-item" onclick="detail(${r.id})">${crest(r.a)}<span>${esc(r.a + " vs " + r.b)}<small>${esc(r.l)} · ${shortDay(r.t)} ${hm(r.t)}</small></span>${tag(stages[r.st], r.st === 3 ? "green" : "gray")}${I("chevron-right")}</button>`,
    )
    .join("");
}
function finder() {
  modal(
    "ค้นหาทั้งระบบ",
    `<div class="row search quick">${I("search")}<input id="look" placeholder="ค้นหาชื่อทีม ลีก หรือเมนู" aria-label="ค้นหาชื่อทีม ลีก หรือเมนู" oninput="showResults(this.value)" autocomplete="off"></div><div id="found"></div>`,
  );
  showResults("");
  $("look").focus();
}
function matchText(r, q) {
  return [r.a, r.b, r.l, sports[r.s], r.note]
    .join(" ")
    .toLowerCase()
    .includes(q.trim().toLowerCase());
}
function showResults(q) {
  const pages = links
    .map((l, i) =>
      l.includes(q.trim())
        ? `<button class="mini" onclick="dlg.close();go(${i})">${I(symbols[i])}${l}</button>`
        : "",
    )
    .join("");
  const matches = db.rows
    .filter((r) => matchText(r, q))
    .sort((a, b) => Math.abs(now() - a.t) - Math.abs(now() - b.t));
  $("found").innerHTML =
    `<div class="row shortcuts">${pages}</div><small>คู่แข่งขัน ${matches.length} รายการ${matches.length > 10 ? " · แสดง 10 คู่ที่ใกล้เวลาปัจจุบันที่สุด" : ""}</small>` +
    showMatches(matches.slice(0, 10));
}
function notifications() {
  let a = waiting().sort((a, b) => a.t - b.t);
  modal(
    `รอลงผล ${a.length} คู่`,
    `<p class="hint">รวมคู่ที่ยืนยันแล้วทุกวันและเลยเวลาที่คาดว่าจะแข่งจบ โปรดตรวจผลจริงก่อนลงบัญชี</p>` +
      (a.length ? showMatches(a) : '<div class="empty">ไม่มีผลค้างบันทึก</div>') +
      btn(
        "เปิดทะเบียนการแข่งขัน",
        "dlg.close();go(9);stage=String(3);tab=3;render()",
        "primary",
      ),
  );
}
function guide() {
  modal(
    "วิธีใช้งาน MatchPlan",
    `<div class="hint">${demo ? "โหมดตัวอย่างใช้ข้อมูลสมมติและนาฬิกาจำลอง ไปที่ตั้งค่าเพื่อสลับเป็นข้อมูลของคุณ" : "ใช้เวลาไทยและจัดเก็บข้อมูลในเบราว์เซอร์นี้เท่านั้น"} โปรแกรมใช้สกอร์ที่คุณกรอกเอง ไม่มีการส่งคำสั่งเดิมพัน</div>` +
      [
        [8, "เริ่มต้น", "ตั้งทุน สำรองไฟล์ และกู้คืนข้อมูล"],
        [5, "กำหนดวงเงิน", "ตรวจเพดานรายชั่วโมง รายวัน และจุดหยุดขาดทุน"],
        [1, "รวบรวมคู่", "เพิ่มคู่ไว้พิจารณา แล้วกรอกผลวิเคราะห์"],
        [2, "คัดเลือก", "เลือกหลายคู่เข้าแผนตามวันเริ่มแข่ง"],
        [0, "ตรวจแผน", "ตรวจงบและยืนยันทีละคู่เพื่อกันเงิน"],
        [9, "บันทึกผล", "เปิดรายการรอผล กรอกสกอร์ และตรวจยอดก่อนลงบัญชี"],
        [4, "กระทบยอด", "ตรวจรายการเงินเข้าออกและยอดกันไว้"],
        [6, "ทบทวน", "เทียบผลกับค่าประเมินก่อนแข่ง"],
      ]
        .map(
          ([i, t, s]) =>
            `<button class="result-item" onclick="dlg.close();go(${i})">${I(symbols[i])}<span>${t}<small>${s}</small></span>${I("chevron-right")}</button>`,
        )
        .join(""),
  );
}
function fromHash() {
  return Math.max(0, paths.indexOf(location.hash.slice(1)));
}
window.addEventListener("hashchange", () => {
  if (dlg.open) dlg.close();
  go(fromHash(), true);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeMenu();
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !dlg.open) {
    e.preventDefault();
    finder();
  }
});
load();
page = fromHash();
render();
setInterval(() => {
  if (now() === last) return;
  $("clockText").textContent = hm(now());
  if (
    dlg.open ||
    document.activeElement.matches("input,select,textarea") ||
    $("nav").classList.contains("show")
  )
    return;
  if (date === day(last) && page !== 5) date = day(now());
  last = now();
  const bell = document.querySelector(".bell");
  const pending = waiting().length;
  bell.setAttribute("aria-label", "รายการรอผล " + pending + " คู่");
  bell.innerHTML = I("bell") + (pending ? "<i></i>" : "");
  if ([0, 1, 2, 3, 6, 9].includes(page)) {
    const scroll = [
      ...document.querySelectorAll("#app .scroll,.board-scroll,.tabs"),
    ].map((n) => [n.scrollLeft, n.scrollTop]);
    render();
    document
      .querySelectorAll("#app .scroll,.board-scroll,.tabs")
      .forEach((el, i) => {
        if (scroll[i]) el.scrollTo(...scroll[i]);
      });
  }
}, 1000);
