// Dashboard and fixture list share the same date, live clock and settlement data.
const teamPalette = new Map([
  ["Arsenal", ["#d92740", "#bd8c2e"]],
  ["Chelsea", ["#1856bb", "#277ad2"]],
  ["Real Madrid", ["#f2bf46", "#3451af"]],
  ["Sevilla", ["#d9293e", "#a51029"]],
  ["Inter Milan", ["#1360cc", "#0a2541"]],
  ["Roma", ["#982740", "#e7891b"]],
  ["Liverpool", ["#cb2036", "#228379"]],
  ["Brighton", ["#2377c8", "#0667b6"]],
  ["Bayern", ["#df1743", "#2874cf"]],
  ["Dortmund", ["#f6cf2b", "#242323"]],
  ["PSG", ["#184491", "#df353d"]],
  ["Man City", ["#6aaedf", "#467197"]],
  ["Barcelona", ["#a21c46", "#243e9f"]],
  ["Milan", ["#cf2b32", "#172740"]],
  ["Napoli", ["#36a5e6", "#187bd1"]],
  ["Lakers", ["#6e409c", "#febd33"]],
]);
function crest(name) {
  const n = [...name].reduce((s, c) => s + c.codePointAt(0), 0),
    [a, b] =
      teamPalette.get(name) ||
      [
        ["#e65c34", "#c93119"],
        ["#1f8876", "#f8c454"],
        ["#8653b3", "#47268d"],
        ["#386bab", "#204581"],
      ][n % 4];
  const roundBadge = [
    "Chelsea",
    "Inter Milan",
    "Bayern",
    "Man City",
    "Napoli",
    "Brighton",
    "PSG",
    "Dortmund",
    "Lakers",
    "Real Madrid",
  ].includes(name);
  const shape = roundBadge
    ? `<circle cx="14" cy="14" r="13" fill="${a}"/><circle cx="14" cy="14" r="10" fill="${b}" stroke="#fff" stroke-width="1.2"/><path d="M8 18l12-8" stroke="white" stroke-width="3" opacity=".22"/>`
    : `<path d="M2 4L14 1 26 4V13Q26 22 14 27Q2 22 2 13Z" fill="${b}"/><path d="M4 5.5L14 3l10 2.5V13Q24 21 14 25Q4 21 4 13Z" fill="${a}" stroke="white" stroke-width="1.2"/><path d="M14 4V24Q23 20 23 13V6Z" fill="${b}" opacity=".7"/>`;
  return `<svg class="crest" width="24" height="24" viewBox="0 0 28 28" aria-hidden="true">${shape}<text x="14" y="18.8" font-family="Arial,thai" font-weight="bold" fill="white" font-size="13.5" text-anchor="middle">${esc([...name][0].toUpperCase())}</text></svg>`;
}
function trend(values, id, c) {
  const min = Math.min(...values),
    max = Math.max(...values);
  const pts = values.map((v, i) => [
    (i * 112) / (values.length - 1),
    37 - (31 * (v - min)) / (max - min || 1),
  ]);
  const line = pts
    .map(([x, y], i) => (i ? `L ${x} ${y}` : `M 0 ${y}`))
    .join(" ");
  return `<svg class="micro" viewBox="-3 0 120 49" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><path fill="url(#${id})" d="${line}V49H0Z"/><path d="${line}" fill="none" stroke="${c}" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.2"/><circle cx="112" cy="${pts.at(-1)[1]}" r="3" fill="${c}"/></svg>`;
}
function kpi(title, amount, note, icon, graphic, fn, style = "", tip = "") {
  return `<button class="kpi ${style}" title="${tip || title}" onclick="${fn}"><span class="caption">${I(icon)}${title}</span><strong>${amount.replace(/฿[0-9,.]{9,}/g, (s) => '<span class="long-total">' + s + "</span>")}</strong><small>${note}</small>${graphic}</button>`;
}
function dailyCards() {
  const a = plan(),
    done = closed()
      .filter((r) => day(r.end) === date)
      .sort((a, b) => a.end - b.end),
    pl = sum(done, profit),
    amt = sum(a, stake),
    live = a.filter((r) => status(r) === 0).length,
    used = sum(
      a.filter((r) => r.st >= 3),
      stake,
    ),
    limit = round((db.fund * db.daily) / 100);
  const stats = [1, 0, 3, 2].map(
    (i) => a.filter((r) => status(r) === i).length,
  );
  const counts = stats
    .map((v, i) =>
      v
        ? `<i style="flex:${v};background:${["#5281ee", "#0cb594", "#efac37", "#b4c2d3"][i]}"></i>`
        : "",
    )
    .join("");
  const series = [0];
  done.forEach((r) => series.push(round(series.at(-1) + profit(r))));
  const money = balance(),
    history = ledgerEvents()
      .slice(-14)
      .map((e) => e.bal);
  const ring = limit ? Math.round((100 * used) / limit) : 0;
  return `<div class="summary">
 ${kpi("เงินทุนคงเหลือ", cash(money), "ใช้ได้ " + cash(free()), "wallet", history.length > 1 ? trend(history, "balanceSpark", "#54e6c6") : "", "go(4)", "capital", "ยอดคงเหลือปัจจุบันและความเคลื่อนไหว 14 รายการล่าสุด")}
 ${kpi("ยอดตามแผน", cash(amt), "ยืนยันแล้ว " + cash(used), "layers", `<span aria-label="ยอดยืนยันเทียบเพดานรายวัน" class="meter" title="ยืนยันแล้ว ${ring}% ของเพดานรายวัน ${cash(limit)}" style="--pct:${Math.min(100, ring)}%;--ink:${ring > 100 ? "#de4959" : "#517aef"}"><b>${ring}%</b></span>`, "go(5)", "budget", "ยอดยืนยันเทียบวงเงินรายวัน " + cash(limit))}
 ${kpi("คู่ในแผน", a.length + " <em>คู่</em>", `<span>${dot} กำลังแข่ง ${live}</span> · รอผล ${stats[2]}`, "list-checks", `<span class="stripes">${counts}</span>`, "jumpTable()", "matches", "เลื่อนไปตารางการแข่งขัน")}
 ${kpi("กำไร / ขาดทุนรายวัน", `<span class="${pl < 0 ? "down" : "up"}">${signed(pl)}</span>`, "สรุปผลแล้ว " + done.length + " คู่", "chart-no-axes-combined", done.length ? trend(series, "plSpark", pl < 0 ? "#dd4853" : "#0ab08b") : "", "go(6)", "daily", "กำไรขาดทุนสะสมตามเวลาที่ลงบัญชี")}
 </div>`;
}
function dashboard() {
  const onboarding =
    !demo && !db.rows.length && !db.moves.length
      ? `<div class="box pad intro"><h2>${I("clipboard-check")}ก่อนสร้างแผนแรก</h2><p>ทุนตั้งต้น ${cash(db.fund)} และวงเงินรายวัน ${db.daily}% เป็นค่าเริ่มต้น ตรวจสอบให้ตรงกับแผนของคุณก่อนยืนยันคู่แรก</p>
 <div class="row">${btn("ตรวจทุนหรือนำเข้าไฟล์", "go(8)", "mini", "wallet")}${btn("ตรวจวงเงิน", "go(5)", "mini", "shield-check")}${btn("วิธีใช้งาน", "guide()", "mini", "book-open")}</div></div>`
      : "";
  return onboarding + dailyCards() + timeline() + listing();
}
function jumpTable() {
  document.querySelector(".board-scroll").scrollTop = 0;
  $("fixtureList").scrollIntoView({ behavior: "smooth", block: "start" });
}
let fold = false;
function timeline(full = false) {
  const zero = stamp(date + "T00:00"),
    a = plan(),
    range = full ? 12 : 8,
    w = range * 60;
  const origin =
    date === day(now())
      ? Math.max(0, Math.floor((now() - zero) / 60) - Math.floor(range * 0.4))
      : Math.floor(((a[0]?.t ?? zero) - zero) / 60);
  shift = Math.min(23 - origin, Math.max(-origin, shift));
  const start = zero + 60 * (origin + shift),
    end = start + w,
    pos = (t) => ((t - start) * 100) / w;
  const visible = a.filter((r) => r.t < end && r.t + r.d > start),
    lanes = [];
  const events = visible
    .map((r) => {
      let j = lanes.findIndex((v) => v <= r.t);
      if (j < 0) j = lanes.length;
      lanes[j] = r.t + r.d;
      const i = status(r),
        left = Math.max(0, pos(r.t)),
        width = Math.min(100, pos(r.t + r.d)) - left;
      const title = `${hm(r.t)}–${hm(r.t + r.d)} · ${r.a} vs ${r.b} · ${states[i]}`;
      return `<button title="${esc(title)}" aria-label="${esc(title)}" onclick="detail(${r.id})" class="event ${colors[i]}" style="top:${32 + j * 41}px;left:${left}%;width:calc(${width}% - 3px)">${crest(r.a)}<span>${esc(r.a + " vs " + r.b)}</span>${i === 0 ? dot : ""}</button>`;
    })
    .join("");
  const cursor = now() >= start && now() < end;
  const step = full ? 4 : 2;
  const ticks = Array.from({ length: range + 1 }, (_, j) => {
    const t = start + j * 60,
      near = cursor && Math.abs(t - now()) < 24;
    return `<div class="tick" style="left:${pos(t)}%"><span>${near ? "" : hm(t)}</span></div>`;
  }).join("");
  const strip = `<div class="scroll tl-scroll"><div class="track" style="height:${29 + 41 * Math.max(1, lanes.length)}px;min-width:${range * 110}px">
 ${Array.from({ length: Math.max(1, lanes.length) }, (_, j) => `<div class="lane" style="top:${29 + j * 41}px"></div>`).join("")}${ticks}
 ${cursor ? `<div class="now" style="left:${pos(now())}%"><b>${hm(now())}</b></div>` : ""}${events}
 </div></div>`;
  return `<div class="box time-box"><div class="pad row between time-title"><h2>${I("activity")}ไทม์ไลน์การแข่งขัน</h2>
 <div class="row timeline-options"><div class="row legend">${[0, 1, 3, 2].map((i) => `<button type="button" class="plain" title="แสดง${states[i]}ในตาราง" onclick="setTab(${i});jumpTable()"><i class="dot ${colors[i]}" style="background:currentColor"></i>${states[i]}</button>`).join("")}</div>
 <div class="row time-arrows">${action("ก่อนหน้า " + step + " ชั่วโมง", "chevron-left", `shift-=${step};render()`, "mini", start === zero ? "disabled" : "")}${btn("ตอนนี้", "fold=false;setDate(day(now()))", "mini")}${action("ถัดไป " + step + " ชั่วโมง", "chevron-right", `shift+=${step};render()`, "mini", start === zero + 1380 ? "disabled" : "")}</div>
 ${full ? "" : action(fold ? "แสดงไทม์ไลน์" : "ย่อไทม์ไลน์", fold ? "chevron-down" : "chevron-up", "fold=!fold;render()")}</div></div>
 ${fold && !full ? "" : events ? strip : `<div class="zero-strip">${I("calendar-clock")} ${a.length ? "ไม่มีคู่ในช่วง " + hm(start) + " – " + hm(end) : "ยังไม่มีคู่ในแผนวันที่เลือก"} ${a.length ? btn("ไปคู่แรก", `shift=${Math.floor((a[0].t - zero) / 60) - origin};render()`, "mini") : btn("เลือกคู่ที่วิเคราะห์แล้ว", "go(2)", "mini")}</div>`}
 ${full ? '<p class="timeline-help">แสดงตามวันเริ่มแข่งและระยะเวลาที่กำหนด คลิกที่คู่เพื่อบันทึกสกอร์</p>' : ""}</div>`;
}
function centerTrack() {
  const marker = document.querySelector(".now"),
    container = document.querySelector(".tl-scroll");
  if (marker && container)
    container.scrollLeft =
      marker.offsetLeft + 34 - container.clientWidth * 0.42;
}

let league = "",
  stage = "",
  startDate = "",
  endDate = "",
  order = "",
  direction = 1,
  offset = 0,
  condensed = false;
const selected = new Set(),
  PAGE_SIZE = 25;
function resetFilters() {
  query = sport = risk = league = stage = startDate = endDate = order = "";
  tab = -1;
  direction = 1;
  offset = 0;
  selected.clear();
}
const isQueue = () => page === 1 || page === 2;
const list = () =>
  isQueue()
    ? db.rows.filter((r) => r.st === page - 1)
    : page === 9
      ? db.rows.slice()
      : plan();
const matchState = (r) => (r.st === 5 ? 4 : status(r));
const statusTitle = [...states, "ยกเลิก"];
const stateClass = [...colors, "red"];
function chooseRows() {
  return list().filter(
    (r) =>
      matchText(r, query) &&
      (!sport || +sport === r.s) &&
      (!risk || +risk === grade(r)) &&
      (!league || league === r.l) &&
      (!stage || +stage === r.st) &&
      (!startDate || day(r.t) >= startDate) &&
      (!endDate || day(r.t) <= endDate),
  );
}
function viewRows(a) {
  const fields = {
    t: (r) => r.t,
    a: (r) => r.a,
    o: (r) => r.o,
    p: (r) => r.p,
    g: grade,
    v: stake,
  };
  return a
    .filter((r) => tab < 0 || matchState(r) === tab)
    .sort((a, b) => {
      if (order)
        return (
          direction *
          (order === "a"
            ? a.a.localeCompare(b.a, "th")
            : fields[order](a) - fields[order](b))
        );
      if (page === 9) return b.t - a.t;
      return (
        (isQueue() ? 0 : [0, 1, 3, 2][status(a)] - [0, 1, 3, 2][status(b)]) ||
        a.t - b.t
      );
    });
}
function listing() {
  const filterCount = [sport, risk, league, stage, startDate, endDate].filter(
    Boolean,
  ).length;
  return `<div class="box fixtures ${condensed ? "compact" : ""}" id="fixtureList">
 <div class="row between pad fixture-heading"><h2>${I(page === 9 ? "history" : "clipboard-list")}${page === 1 ? "คู่ที่บันทึกไว้" : page === 2 ? "คู่ที่ผ่านการวิเคราะห์" : page === 9 ? "รายการทุกวัน" : "รายการแข่งขัน"} <span id="count"></span></h2>
 <div class="row table-tools"><label class="search">${I("search")}<input id="lookup" type="search" aria-label="ค้นหาในตาราง" placeholder="ค้นหาทีม, ลีก..." value="${esc(query)}" oninput="query=this.value;setTab(tab)"></label>${btn("ตัวกรอง" + (filterCount ? " · " + filterCount : ""), "filterDialog()", filterCount ? "mini green" : "mini", "sliders-horizontal")}${action(condensed ? "มุมมองปกติ" : "มุมมองกระชับ", "rows-3", "condensed=!condensed;render()", condensed ? "mini green" : "mini")}</div></div>
 ${filterCount ? `<div class="row chips">${[sports[sport], levels[risk] ? "เสี่ยง" + levels[risk] : "", esc(league), stages[stage], startDate ? "จาก " + startDate : "", endDate ? "ถึง " + endDate : ""].map((x, i) => (x ? btn(x + " ×", `clearFilter(${i})`, "mini blue") : "")).join("")}${btn("ล้างตัวกรอง", "resetFilters();render()", "plain mini")}</div>` : ""}
 <div id="tabs" class="tabs"></div><div id="bulk"></div>
 <div class="board-scroll"><table class="board"><thead id="boardHead"></thead><tbody id="body"></tbody></table></div>
 <div id="resultsFooter" class="row between"></div></div>
 <p class="board-notice">${I("info")}${isQueue() ? "เลือกหลายคู่เพื่อเพิ่มเข้าแผนตามวันแข่ง การย้ายเข้าแผนยังไม่กันเงิน" : "สถานะคำนวณจากเวลาที่กำหนด กรอกสกอร์เองโดยเลือกคู่แข่งขัน"}</p>`;
}
function setTab(i) {
  tab = i;
  offset = 0;
  rows();
  document.querySelector(".board-scroll").scrollTop = 0;
}
function sortRows(k) {
  direction = k === order ? -direction : 1;
  order = k;
  setTab(tab);
}
function clearFilter(i) {
  [
    () => (sport = ""),
    () => (risk = ""),
    () => (league = ""),
    () => (stage = ""),
    () => (startDate = ""),
    () => (endDate = ""),
  ][i]();
  offset = 0;
  render();
}
function filterDialog() {
  const leagues = Array.from(new Set(list().map((r) => r.l))).sort();
  const drop = (t, k, v, arr) =>
    `<label>${t}<select name="${k}"><option value="">ทั้งหมด</option>${arr.map((x, i) => `<option value="${i}" ${v === String(i) ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>`;
  modal(
    "กรองการแข่งขัน",
    form(
      "filterBoard",
      drop("กีฬา", "s", sport, sports) +
        `<label>ลีก<select name="l"><option value="">ทั้งหมด</option>${leagues.map((x) => `<option ${league === x ? "selected" : ""} value="${esc(x)}">${esc(x)}</option>`).join("")}</select></label>` +
        drop("ความเสี่ยง", "g", risk, levels) +
        (isQueue() ? "" : drop("ขั้นตอน", "st", stage, stages)) +
        (page === 9 || isQueue()
          ? `<label>วันเริ่มต้น<input name="from" type="date" value="${startDate}"></label><label>วันสิ้นสุด<input name="to" type="date" value="${endDate}"></label>`
          : "") +
        '<p class="wide down" id="filterError"></p>',
      `<div class="row between">${btn("ล้างทั้งหมด", "resetFilters();dlg.close();render()", "plain")}${submit("แสดงผล")}</div>`,
    ),
  );
}
function filterBoard(f) {
  if (f.from && f.to && f.from > f.to) {
    $("filterError").textContent = "วันเริ่มต้นต้องมาก่อนหรือเท่ากับวันสิ้นสุด";
    return;
  }
  sport = f.s;
  league = f.l;
  risk = f.g;
  stage = f.st || "";
  startDate = f.from || "";
  endDate = f.to || "";
  offset = 0;
  dlg.close();
  render();
}
function boardEntry(r) {
  const i = matchState(r),
    g = grade(r),
    c = ["#db4153", "#ce6f00", "#b77a0b", "#008875", "#008171"][r.c];
  const first = isQueue()
    ? `<td class="check-cell" onclick="event.stopPropagation()"><input type="checkbox" aria-label="เลือก ${esc(r.a)}" ${selected.has(r.id) ? "checked" : ""} onchange="selectRows(${r.id},this.checked)"></td>`
    : "";
  const outcomeBtn =
    r.st === 4
      ? `<span class="net ${profit(r) < 0 ? "down" : "up"}">${signed(profit(r))}<small>${result(r)}</small></span>`
      : r.st === 5
        ? tag("ยกเลิก", "gray")
        : r.st === 0
          ? btn("วิเคราะห์", `event.stopPropagation();edit(${r.id},1)`, "mini")
          : btn(
              r.st === 1
                ? "เข้าแผน"
                : r.st === 2
                  ? "ยืนยัน"
                  : i === 1
                    ? "ดูข้อมูล"
                    : "ลงผล",
              `event.stopPropagation();${r.st < 3 ? "advance" : "detail"}(${r.id})`,
              "mini " + (r.st === 3 && i !== 1 ? "score-button" : ""),
            );
  const score = hasScore(r) && i !== 1;

  return `<tr class="game ${selected.has(r.id) ? "marked" : ""}" onclick="detail(${r.id})">${first}
 <td class="when"><b>${hm(r.t)}</b>${isQueue() || page === 9 ? `<small>${shortDay(r.t)} ${new Date(r.t * 60000).getUTCFullYear() + 543}</small>` : ""}</td>
 <td class="state">${tag(dot + statusTitle[i], stateClass[i])}</td>
 <td class="pair"><div class="duel"><div class="emblems">${crest(r.a)}${crest(r.b)}</div><div><b title="${esc(r.a + " vs " + r.b)}">${esc(r.a)} <em>vs</em> ${esc(r.b)}</b><small>${sports[r.s]} · ${esc(r.l)}</small></div></div></td>
 <td class="score-cell">${score ? `<b class="${i === 0 ? "up" : ""}">${r.x} : ${r.y}</b>` : "–"}</td>
 <td class="pick" data-info="ตัวเลือก"><b title="${esc(pick(r))}">${esc(pick(r))}</b><small>${r.m < 3 ? "1X2" : r.m < 5 ? "สูง / ต่ำ" : "แฮนดิแคป"}</small></td>
 <td class="price" data-info="ราคา"><b>${r.o.toFixed(2)}</b></td>
 <td class="chance" data-info="โอกาส"><b style="color:${c}">${r.p}%</b> <small>${conf[r.c]}</small><div class="bar"><div style="background:${c};width:${r.p}%"></div></div></td>
 <td class="risk" data-info="เสี่ยง">${tag(levels[g], ["green", "gold", "red", "red"][g])}</td>
 <td class="amount"><b>${cash(stake(r))}</b><small>${r.pct}% · ${stages[r.st]}</small></td>
 <td class="manage"><div class="row">${outcomeBtn}${action("ดูรายละเอียด", "chevron-right", `event.stopPropagation();detail(${r.id})`, "plain")}</div></td></tr>`;
}
function rows() {
  const filtered = chooseRows(),
    valid = viewRows(filtered),
    count = valid.length;
  offset = Math.min(
    offset,
    Math.max(0, Math.floor((count - 1) / PAGE_SIZE) * PAGE_SIZE),
  );
  const slice = valid.slice(offset, offset + PAGE_SIZE);
  $("count").innerHTML = tag(count, "gray");
  $("tabs").innerHTML = [
    -1,
    0,
    1,
    3,
    ...(isQueue() ? [] : [2]),
    ...(page === 9 ? [4] : []),
  ]
    .map((i) =>
      btn(
        (statusTitle[i] || "ทั้งหมด") +
          ` <span>${filtered.filter((r) => i < 0 || matchState(r) === i).length}</span>`,
        `setTab(${i})`,
        tab === i ? "sel" : "",
      ),
    )
    .join("");
  const head = (t, k) =>
    `<th ${k && k === order ? 'aria-sort="' + (direction > 0 ? "ascending" : "descending") + '"' : ""}>${k ? btn(t, `sortRows('${k}')`, "plain", k === order ? (direction > 0 ? "arrow-up" : "arrow-down") : "arrow-up-down") : t}</th>`;
  $("boardHead").innerHTML =
    `<tr>${isQueue() ? `<th class="check-cell"><input type="checkbox" aria-label="เลือกทั้งหน้า" id="allCheck" onchange="selectRows(null,this.checked)" ${slice.length ? "" : "disabled"}></th>` : ""}${head("เวลา", "t")}${head("สถานะ")}${head("คู่แข่งขัน / ลีก", "a")}${head("สกอร์")}${head("ตัวเลือก")}${head("ราคา", "o")}${head("โอกาส / มั่นใจ", "p")}${head("เสี่ยง", "g")}${head("ยอด / % ทุน", "v")}${head("จัดการ")}</tr>`;
  $("body").innerHTML =
    slice.map(boardEntry).join("") ||
    `<tr><td colspan="12" class="empty"><div>${I("calendar-range")}<b>${list().length ? "ไม่พบคู่ตรงตามเงื่อนไข" : "ยังไม่มีคู่แข่งขันในรายการนี้"}</b>${list().length ? btn("ล้างการค้นหาและตัวกรอง", "resetFilters();render()", "mini") : btn("เพิ่มคู่แข่งขัน", "edit()", "mini", "plus")}</div></td></tr>`;
  $("resultsFooter").innerHTML =
    `<small>${count ? `${offset + 1}–${offset + slice.length} จาก ${count}` : "0"} คู่${
      count
        ? "　·　ยอดหลังกรอง " +
          cash(
            sum(
              valid.filter((r) => r.st !== 5),
              stake,
            ),
          )
        : ""
    }</small>` +
    (count > PAGE_SIZE
      ? `<div class="row">${action("หน้าก่อน", "chevron-left", "offset-=PAGE_SIZE;rows();jumpTable()", "mini", offset ? "" : "disabled")}${Math.floor(offset / PAGE_SIZE) + 1} / ${Math.ceil(count / PAGE_SIZE)}${action("หน้าถัดไป", "chevron-right", "offset+=PAGE_SIZE;rows();jumpTable()", "mini", offset + PAGE_SIZE >= count ? "disabled" : "")}</div>`
      : "");
  if (isQueue()) {
    for (const id of selected)
      if (find(id)?.st !== page - 1) selected.delete(id);
    const n = slice.filter((r) => selected.has(r.id)).length;
    $("allCheck").indeterminate = n > 0 && n < slice.length;
    $("allCheck").checked = !!n && n === slice.length;
    $("bulk").innerHTML = selected.size
      ? `<div class="row between selection"><b>เลือกไว้ ${selected.size} คู่</b>${btn("ล้าง", "selected.clear();rows()", "mini plain")}${btn("ตรวจรายการเข้าแผน", "reviewBatch()", "mini primary", "list-plus")}</div>`
      : "";
  }
}
function selectRows(id, checked) {
  const arr = id
    ? [find(id)]
    : viewRows(chooseRows()).slice(offset, offset + PAGE_SIZE);
  for (const r of arr) checked ? selected.add(r.id) : selected.delete(r.id);
  rows();
}
function batchRows() {
  return Array.from(selected, find)
    .filter((r) => r && r.st === page - 1 && r.st < 2)
    .sort((a, b) => a.t - b.t);
}
function reviewBatch() {
  const a = batchRows();
  modal(
    "ตรวจรายการก่อนเข้าแผน",
    `<div class="hint">จำนวน ${a.length} คู่ · ยอดตามแผน ${cash(sum(a, stake))}<br>จัดเข้าตามวันเริ่มแข่งและยังไม่กันเงิน ต้องยืนยันยอดทีละคู่</div><div class="batch-items">${a.map((r) => `<div class="row between"><small>${day(r.t)} ${hm(r.t)}</small><b>${esc(r.a + " vs " + r.b)}</b>${cash(stake(r))}</div>`).join("")}</div>${btn("เพิ่มเข้าแผนและเปิดวันแรก", "commitBatch()", "primary", "check")}`,
  );
}
function commitBatch() {
  const a = batchRows();
  if (!a.length) return;
  for (const r of a) r.st = 2;
  date = day(a[0].t);
  page = 0;
  shift = 0;
  resetFilters();
  finish("เพิ่มเข้าแผน " + a.length + " คู่แล้ว");
}
