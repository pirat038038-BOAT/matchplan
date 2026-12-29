// Ledger is rebuilt from underlying records, so repeat edits cannot double-post results.
let ledgerPage,
  ledgerType,
  ledgerQuery,
  ledgerStart,
  ledgerEnd,
  allHours = false;
function resetLedger() {
  ledgerPage = 0;
  ledgerQuery = ledgerStart = ledgerEnd = ledgerType = "";
}
function ledgerEvents() {
  const events = db.moves.map((m) => ({
    t: m.t,
    title: m.note || "บันทึกด้วยตนเอง",
    kind: m.n,
    v: m.v,
    delta: 0,
  }));
  for (const r of db.rows.filter((r) => r.st >= 3)) {
    const title = r.a + " vs " + r.b,
      id = r.id,
      amount = stake(r);
    events.push({ t: r.lock, title, id, kind: "กันเงิน", v: 0, delta: amount });
    if (r.st >= 4)
      events.push({
        t: r.end,
        title,
        id,
        kind: r.st === 5 ? "ยกเลิก" : "สรุปผล",
        v: r.st === 5 ? 0 : profit(r),
        delta: -amount,
        updated: r.audit?.some((entry) => entry.action === "correct"),
      });
  }
  let bal = db.fund,
    reserved = 0;
  return events
    .sort((a, b) => a.t - b.t)
    .map((e) => {
      bal = round(bal + e.v);
      reserved = round(reserved + e.delta);
      return { ...e, bal, reserved, available: round(bal - reserved) };
    });
}
function wallet() {
  const gain = sum(closed(), profit);
  return `<div class="grid">${card("ยอดคงเหลือ", cash(balance()), "ทุนตั้งต้น " + cash(db.fund), "wallet") + card("เงินกันไว้", cash(held()), db.rows.filter((r) => r.st === 3).length + " คู่ยังไม่ปิดผล", "timer", "#ca8315") + card("เงินที่ใช้ได้", cash(free()), "หลังหักยอดกันไว้", "coins", "#4971da") + card("กำไรสุทธิสะสม", `<span class="${gain < 0 ? "down" : "up"}">${signed(gain)}</span>`, "ไม่รวมฝากถอน", "activity")}</div>
 <div class="box"><div class="pad row between"><h2>${I("receipt-text")}สมุดบัญชี</h2>${btn("ดาวน์โหลดรายงาน", "exportLedger()", "mini", "file-down")}</div>
 <div class="ledger-controls">
 <label>ค้นหารายการ<input type="search" oninput="ledgerQuery=this.value;ledgerPage=0;renderLedger()" value="${esc(ledgerQuery)}" placeholder="ทีม หรือบันทึก"></label>
 <label>ประเภท<select onchange="ledgerType=this.value;ledgerPage=0;renderLedger()"><option value="">ทั้งหมด</option>${["ฝาก", "ถอน", "กันเงิน", "สรุปผล", "ยกเลิก"].map((s) => `<option ${ledgerType === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
 <label>ตั้งแต่<input type="date" value="${ledgerStart}" onchange="ledgerStart=this.value;ledgerPage=0;renderLedger()"></label>
 <label>ถึง<input type="date" value="${ledgerEnd}" onchange="ledgerEnd=this.value;ledgerPage=0;renderLedger()"></label>${btn("ล้าง", "resetLedger();render()", "plain mini", "rotate-ccw")}</div>
 <div id="entries"></div></div>
 <p>คลิกชื่อคู่เพื่อดูประวัติผล การแก้สกอร์จะปรับยอด ณ เวลาลงผลเดิม ยอดคงเหลือและเงินใช้ได้คำนวณจากรายการทั้งหมดก่อนกรอง</p>`;
}
function filteredLedger() {
  return ledgerEvents()
    .reverse()
    .filter(
      (e) =>
        (!ledgerType || e.kind === ledgerType) &&
        (!ledgerStart || day(e.t) >= ledgerStart) &&
        (!ledgerEnd || day(e.t) <= ledgerEnd) &&
        e.title.toLowerCase().includes(ledgerQuery.trim().toLowerCase()),
    );
}
function renderLedger() {
  const all = filteredLedger(),
    n = all.length;
  ledgerPage = Math.min(ledgerPage, Math.max(0, Math.ceil(n / 20) - 1));
  const a = all.slice(ledgerPage * 20, ledgerPage * 20 + 20);
  $("entries").innerHTML =
    (ledgerStart && ledgerEnd && ledgerStart > ledgerEnd
      ? '<p class="pad down">กรุณาตรวจสอบวันเริ่มต้นและวันสิ้นสุด</p>'
      : table(
          "วันที่ / เวลา|ประเภท|รายการ|เงินเข้าออก|เปลี่ยนยอดกันไว้|คงเหลือ|เงินใช้ได้",
          a
            .map(
              (e) => `<tr><td>${day(e.t)}<small>${hm(e.t)} น.</small></td>
 <td>${tag(e.kind, e.kind === "สรุปผล" ? "green" : e.kind === "กันเงิน" ? "gold" : "gray")}</td><td>${e.id ? btn(esc(e.title), "detail(" + e.id + ")", "plain entry-link") : `<div class="ledger-note">${esc(e.title)}</div>`}${e.updated ? "<small>ปรับผลแล้ว</small>" : ""}</td><td class="${e.v > 0 ? "up" : e.v < 0 ? "down" : ""}"><b>${e.v ? signed(e.v) : "—"}</b></td><td>${e.delta ? signed(e.delta) : "—"}</td><td>${cash(e.bal)}</td><td><b>${cash(e.available)}</b></td></tr>`,
            )
            .join(""),
        )) +
    `<div class="pad row between"><small>${n} รายการ · เงินเข้าออกสุทธิ ${signed(sum(all, (e) => e.v))}</small>${n > 20 ? `<div class="row">${action("ก่อนหน้า", "chevron-left", "ledgerPage--;renderLedger()", "mini", ledgerPage ? "" : "disabled")}${ledgerPage + 1} / ${Math.ceil(n / 20)}${action("ถัดไป", "chevron-right", "ledgerPage++;renderLedger()", "mini", ledgerPage * 20 + 20 >= n ? "disabled" : "")}</div>` : ""}</div>`;
}
function exportLedger() {
  const arr = [
    [
      "เวลา",
      "ประเภท",
      "รายการ",
      "เงินเข้าออก",
      "เปลี่ยนยอดกันไว้",
      "ยอดกันไว้",
      "คงเหลือ",
      "ใช้ได้",
      "แก้ผลแล้ว",
    ],
    ...filteredLedger().map((e) => [
      iso(e.t),
      e.kind,
      e.title,
      e.v,
      e.delta,
      e.reserved,
      e.bal,
      e.available,
      e.updated ? "ใช่" : "",
    ]),
  ];
  const file = arr
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            (typeof v === "string" && /^\s*[=+@-]/.test(v) ? "'" : "") +
            String(v).replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff", file], { type: "text/csv;charset=utf-8" }),
  );
  a.download = key() + "-ledger.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function move() {
  modal(
    "บันทึกฝาก / ถอน",
    form(
      "saveMove",
      select("ประเภท", "kind", 0, ["ฝาก", "ถอน"]) +
        field(
          "จำนวน ฿",
          "v",
          "",
          "number",
          'step=".01" min=".01" max="1000000000"',
        ) +
        `<label class="wide">บันทึกเพิ่มเติม<input name="note" maxlength="240" placeholder="เช่น ยอดยกมา"></label><div class="wide hint" id="movePreview"></div>`,
      submit("บันทึกรายการ"),
    ),
  );
  const f = dlg.querySelector("form");
  f.oninput = () => {
    const next = round(free() + (+f.kind.value ? -1 : 1) * Number(f.v.value));
    $("movePreview").innerHTML =
      `เงินใช้ได้ ${cash(free())} → <b class="${next < 0 ? "down" : "up"}">${cash(next)}</b>${next < 0 && +f.kind.value ? " · ยอดถอนเกินเงินที่ใช้ได้" : ""}`;
    f.querySelector(".primary").disabled = next < 0 && +f.kind.value === 1;
  };
  f.oninput();
}
function saveMove(m) {
  if (+m.kind && +m.v > free()) return;
  db.moves.push({
    t: now(),
    v: m.kind == 1 ? -m.v : +m.v,
    n: m.kind == 1 ? "ถอน" : "ฝาก",
    note: m.note.trim(),
  });
  resetLedger();
  finish("บันทึกรายการแล้ว");
}
function goals() {
  const h = round((db.fund * db.hour) / 100),
    d = round((db.fund * db.daily) / 100),
    l = round((db.fund * db.loss) / 100),
    used = limits({ t: stamp(date + "T00:00") })[1],
    pl = sum(
      closed().filter((r) => day(r.end) === date),
      profit,
    ),
    a = plan();
  const hours = Array.from({ length: 24 }, (_, i) => {
    const games = a.filter((r) => +hm(r.t).slice(0, 2) === i),
      u = sum(
        games.filter((r) => r.st >= 3),
        stake,
      ),
      avail = Math.max(0, round(Math.min(h - u, d - used)));
    if (!games.length && !allHours) return "";
    return `<tr><td><b>${String(i).padStart(2, "0")}:00</b></td><td>${games.length}</td><td>${cash(sum(games, stake))}</td><td>${cash(u)}<div class="bar"><div style="width:${Math.min(100, (100 * u) / h)}%;background:${u > h ? "#d84855" : "var(--g)"}"></div></div></td><td>${cash(h)}</td><td>${cash(avail)}</td><td>${signed(
      sum(
        games.filter((r) => r.st === 4),
        profit,
      ),
    )}</td></tr>`;
  }).join("");
  return `<div class="grid">${card("ยอดตามแผน", cash(sum(a, stake)), a.length + " คู่ตามวันเริ่มแข่ง", "calendar-days") + card("ยืนยันแล้ว", cash(used), "เพดาน " + cash(d), "shield-check", "#3769d1") + card("วงเงินรายวันเหลือ", cash(Math.max(0, round(d - used))), "ก่อนตรวจเพดานชั่วโมง", "target") + card("ผลสุทธิรายวัน", signed(pl), "จุดหยุด −" + cash(l), "activity", pl < 0 ? "#d84855" : "#078779")}</div>
 <div class="box pad"><h2>${I("sliders-horizontal")}กำหนดวงเงินจากทุน ${cash(db.fund)}</h2>
 <p class="limit-desc">เพดานใช้กับทุกวันตามเวลาเริ่มแข่ง หากยอดสุทธิที่ลงบัญชีวันนี้ขาดทุนถึงจุดหยุด ระบบจะระงับการยืนยันคู่ใหม่</p>
 <form class="limit-form" oninput="limitPreview(this)" onsubmit="event.preventDefault();saveGoals(Object.fromEntries(new FormData(this)))">${[
   "ต่อชั่วโมง",
   "ต่อวัน",
   "หยุดขาดทุนต่อวัน",
 ]
   .map((n, i) => {
     const k = ["hour", "daily", "loss"][i];
     return `<div>${field(n + " (%)", k, db[k], "number", 'step=".01" min=".01" max="100"')}<small id="limit-${k}">${cash(round((db.fund * db[k]) / 100))}</small></div>`;
   })
   .join(
     "",
   )}${submit("บันทึกวงเงิน")}</form><p id="limitError" class="down"></p></div>
 <div class="box"><div class="pad row between"><h2>${I("clock-3")}ติดตามตามเวลาเริ่มแข่ง</h2>${btn(allHours ? "เฉพาะที่มีคู่" : "ดูครบ 24 ชั่วโมง", "allHours=!allHours;render()", "mini")}</div>${table("เวลา|คู่|ยอดตามแผน|ยืนยันแล้ว|เพดานชั่วโมง|วงเงินเหลือ|ผลสุทธิ", hours)}</div>`;
}
function limitPreview(f) {
  for (const k of ["hour", "daily", "loss"])
    $("limit-" + k).textContent = cash(
      round((db.fund * f.elements[k].value) / 100),
    );
  $("limitError").textContent =
    +f.hour.value > +f.daily.value ? "วงเงินต่อชั่วโมงต้องไม่เกินวงเงินต่อวัน" : "";
}
function saveGoals(v) {
  if (+v.hour > +v.daily) return;
  if (Object.values(v).some((n) => round((+n * db.fund) / 100) < 0.01)) {
    $("limitError").textContent = "แต่ละวงเงินต้องไม่น้อยกว่า ฿0.01";
    return;
  }
  for (const k of ["hour", "daily", "loss"]) db[k] = +v[k];
  finish();
}
function risks() {
  const column = (label, icon, arr, prefix, values) =>
    `<div class="box pad"><h2>${I(icon)}${label}</h2>${arr.map((n, i) => `<label class="risk-line">${n}<select class="${["green", "gold", "red", "red"][values[i] - 1]}" name="${prefix + i}" onchange="this.className=['green','gold','red','red'][this.value]">${opt(levels, values[i] - 1)}</select></label>`).join("")}</div>`;
  return `<form onsubmit="event.preventDefault();saveRisk(Object.fromEntries(new FormData(this)))">
 <div class="box pad"><div class="row between"><h2>${I("shield-check")}ระดับจากสัดส่วนเงินเดิมพัน</h2>${submit("บันทึกความเสี่ยง")}</div><div class="risk-scale">${["ไม่เกิน 1%", "เกิน 1% ถึง 2%", "เกิน 2% ถึง 3%", "มากกว่า 3%"].map((n, i) => `<div>${tag(levels[i], ["green", "gold", "red", "red"][i])}<b>${n}</b></div>`).join("")}</div>
 <p>คิดจากเงินอ้างอิงของแต่ละคู่ ใช้ระดับสูงสุดจากสัดส่วนเงิน กีฬา ขนาดลีก และผลการประเมิน การปรับเกณฑ์จะเปลี่ยนป้ายความเสี่ยงของรายการเดิมด้วย</p></div>
 <div class="risk-columns">${column("ความเสี่ยงตามกีฬา", "trophy", sports, "s", db.sr)}
 <div>${column("ความเสี่ยงตามขนาดลีก", "layers", tiers, "l", db.lr)}
 <div class="box pad"><h2>${I("info")}เกณฑ์การประเมิน</h2><p class="limit-desc">มั่นใจต่ำหรือต่ำมาก หรือโอกาสต่ำกว่า 50% จัดเป็นความเสี่ยงสูงขึ้นไป<br>มั่นใจกลาง หรือโอกาสต่ำกว่า 65% จัดเป็นความเสี่ยงกลางขึ้นไป</p><p>เกณฑ์เริ่มต้นเป็นตัวอย่าง ไม่ใช่สถิติของแต่ละลีก</p></div></div></div></form>`;
}
function saveRisk(v) {
  db.sr = sports.map((_, i) => +v["s" + i] + 1);
  db.lr = tiers.map((_, i) => +v["l" + i] + 1);
  finish();
}
