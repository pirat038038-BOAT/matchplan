// Match workflow. A review never mutates the saved row until the user commits.
function wfOpen(title, content, variant = "") {
  modal(title, `<div class="wf ${variant}">${content}</div>`);
  const dialog = $("dlg");
  dialog.scrollTop = 0;
  const heading = dialog.querySelector("h2");
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  dialog.querySelector("button")?.setAttribute("aria-label", "ปิดหน้าต่าง");
}
function wfIssue(message, field) {
  const box = $("wfIssue");
  box.textContent = message;
  if (!field) return box.focus();
  field.setCustomValidity(message);
  field.reportValidity();
  field.setCustomValidity("");
}
const wfError = '<div role="alert" tabindex="-1" id="wfIssue"></div>';
const wfColumn = (title, value, cls = "") =>
  `<div class="wf-col"><small>${title}</small><b class="${cls}">${value}</b></div>`;
const wfStat = (title, value, cls = "") =>
  `<div class="wf-stat"><span>${title}</span><b class="${cls}">${value}</b></div>`;
const wfMoney = (label, before, delta) =>
  wfStat(
    label,
    `${cash(before)} → ${cash(round(before + delta))}`,
    round(before + delta) < 0 ? "down" : "",
  );
const wfRisk = (r) =>
  tag("เสี่ยง" + levels[grade(r)], ["green", "gold", "red", "red"][grade(r)]);
const wfAlert = (text, cls = "") =>
  `<div class="wf-alert ${cls}">${text}</div>`;
const wfWhen = (t) => day(t) + " · " + hm(t);
const wfCta = (label, action, cls = "primary", icon = "check") =>
  btn(label, action, cls, icon);
const wfTimeNotice = (r) =>
  now() >= r.t
    ? wfAlert("เลยเวลาเริ่มแข่งแล้ว หากยืนยันตอนนี้จะไม่นับในสถิติก่อนแข่ง", "warn")
    : "";
function wfCheck(r) {
  const [h, d, loss] = limits(r);
  const hour = round((db.fund * db.hour) / 100);
  const daily = round((db.fund * db.daily) / 100);
  const stop = round((db.fund * db.loss) / 100);
  const v = stake(r);
  const available = free();
  const errors = [];
  if (v > available) errors.push("เกินเงินที่ใช้ได้ " + cash(round(v - available)));
  if (round(h + v) > hour)
    errors.push("เกินวงเงินชั่วโมงนี้ " + cash(round(h + v - hour)));
  if (round(d + v) > daily)
    errors.push("เกินวงเงินวันแข่ง " + cash(round(d + v - daily)));
  if (loss >= stop) errors.push("ถึงจุดหยุดขาดทุนวันนี้แล้ว");
  const lines = [
    wfMoney("เงินใช้ได้", available, -v),
    wfStat(
      "ยอดรวม " + hm(r.t).slice(0, 2) + ":00–" + hm(r.t).slice(0, 2) + ":59",
      cash(round(h + v)) + " / " + cash(hour),
      round(h + v) > hour ? "down" : "",
    ),
    wfStat(
      "ยอดรวมวันแข่ง",
      cash(round(d + v)) + " / " + cash(daily),
      round(d + v) > daily ? "down" : "",
    ),
  ].join("");
  return { errors, lines };
}
function wfPreview(r) {
  const info = wfCheck(r);
  return (
    `<div class="wf-ledger">
     <div class="wf-stat"><b>ยอดตามแผน</b>${wfRisk(r)}</div>
     <strong>${cash(stake(r))}</strong>
     <small>${r.pct}% ของ ${cash(r.ref)}</small>
     <div class="wf-rule"></div>
     ${wfStat("ชนะเต็ม / เสียเต็ม", signed(round(stake(r) * (r.o - 1))) + " / " + signed(-stake(r)))}
     ${wfStat("จุดคุ้มทุนโดยประมาณ", num(round(100 / r.o)) + "%")}
     <div class="wf-rule"></div>
     <small>ผลต่อวงเงินหากยืนยัน</small>
     ${info.lines}
    </div>` +
    (info.errors.length
      ? wfAlert("ยังยืนยันไม่ได้ · " + info.errors.join(" • "), "warn")
      : "")
  );
}
function wfDraft(v) {
  const row = {
    id: +v.id,
    t: stamp(v.t),
    a: v.a.trim(),
    b: v.b.trim(),
    l: v.l.trim(),
    note: v.note.trim(),
  };
  for (const k of [
    "s",
    "k",
    "d",
    "m",
    "line",
    "o",
    "p",
    "c",
    "ref",
    "pct",
    "st",
  ])
    row[k] = +v[k];
  if (row.m < 3) row.line = 0;
  return row;
}
function edit(id, stage) {
  const existing = find(id);
  if (id && !existing) return;
  if (existing?.st >= 3) return detail(id);
  const when =
    day(now()) === date
      ? Math.min(stamp(date + "T23:59"), Math.ceil((now() + 30) / 15) * 15)
      : stamp(date + "T20:00");
  const r = existing || {
    a: "",
    b: "",
    l: "",
    s: 0,
    k: 0,
    t: when,
    d: 105,
    m: 0,
    line: 0,
    o: 1.9,
    p: 50,
    c: 2,
    pct: 1,
    ref: db.fund,
    st: page === 1 ? 0 : page === 2 ? 1 : 2,
    note: "",
  };
  const st = stage ?? r.st;
  const nameField = (l, key, placeholder) =>
    `<label>${l}<input name="${key}" maxlength="150" placeholder="${placeholder}" value="${esc(r[key])}" required></label>`;
  const numField = (label, k, min, max, step = 1) =>
    field(label, k, r[k], "number", `min="${min}" max="${max}" step="${step}"`);
  wfOpen(
    id ? (stage === 1 ? "บันทึกผลวิเคราะห์" : "แก้ไขคู่แข่งขัน") : "เพิ่มคู่แข่งขัน",
    `
    <form id="wfEdit" autocomplete="off">
      <input name="id" type="hidden" value="${id || 0}">
      <div class="wf-columns">
        <div>
          <h3>${I("calendar-days")}รายละเอียดการแข่งขัน</h3>
          <div class="wf-grid">
            ${nameField("เจ้าบ้าน / ฝ่าย A", "a", "ชื่อทีม หรือผู้แข่งขัน")}
            ${nameField("ทีมเยือน / ฝ่าย B", "b", "ชื่อทีม หรือผู้แข่งขัน")}
            ${select("กีฬา", "s", r.s, sports)}
            ${nameField("ลีก / รายการ", "l", "ระบุชื่อลีก")}
            ${select("ขนาดลีก", "k", r.k, tiers)}
            ${numField("ระยะเวลา (นาที)", "d", 1, 1440)}
            <label class="wide">เริ่มแข่งขัน (เวลาไทย)<input required name="t" type="datetime-local" min="1900-01-01T00:00" max="9998-12-31T23:59" value="${iso(r.t)}"></label>
          </div>
          <h3>${I("activity")}การวิเคราะห์</h3>
          <div class="wf-grid">
            ${select("ตลาด / ฝั่งที่เลือก", "m", r.m, markets)}
            ${numField("ราคา Decimal", "o", 1.01, 10000, 0.01)}
            <label id="wfLine" class="wide"><span></span><input required type="number" name="line" step="0.25" max="1000000" value="${r.line}"></label>
            ${numField("โอกาสที่ประเมิน (%)", "p", 0, 100)}
            ${select("ความมั่นใจ", "c", r.c, conf)}
            <label class="wide">เหตุผลหรือแหล่งข้อมูล (ถ้ามี)<textarea name="note" maxlength="2000" rows="2" placeholder="บันทึกสิ่งที่ใช้ประกอบการวิเคราะห์">${esc(r.note || "")}</textarea></label>
          </div>
        </div>
        <div>
          <h3>${I("clipboard-list")}แผนและวงเงิน</h3>
          <div class="wf-grid">
            <div class="wide">${select("บันทึกลง", "st", st, ["รายการที่สนใจ", "วิเคราะห์แล้ว", "แผนประจำวัน"])}</div>
            ${numField("ทุนอ้างอิง (฿)", "ref", 0.01, 1e9, 0.01)}
            ${numField("สัดส่วน (%)", "pct", 0.01, 100, 0.01)}
          </div>
          <div id="preview" aria-live="polite"></div>
          <p>การบันทึกแผนยังไม่กันเงิน ระบบจะตรวจวงเงินอีกครั้งเมื่อยืนยันยอด</p>
        </div>
      </div>
      ${wfError}
      <div class="wf-actions">
        ${btn("ยกเลิก", "dlg.close()")}
        ${submit("บันทึกรายการ")}
      </div>
    </form>`,
    "wf-editor",
  );
  const f = $("wfEdit");
  const refresh = () => {
    const m = +f.elements.m.value,
      line = f.elements.line;
    $("wfLine").hidden = m < 3;
    line.disabled = m < 3;
    line.min = m < 5 ? "0" : "-1000000";
    $("wfLine").querySelector("span").textContent =
      m < 5 ? "เส้นสูง / ต่ำ (ขั้นละ 0.25)" : "แต้มต่อฝั่งที่เลือก เช่น −0.5 หรือ +0.25";
    const draft = wfDraft(Object.fromEntries(new FormData(f)));
    $("wfIssue").textContent = "";
    $("preview").innerHTML =
      ["t", "ref", "pct", "p", "o"].every(
        (n) => f.elements[n].validity.valid,
      ) && stake(draft) > 0
        ? wfPreview(draft) + (draft.st === 2 ? wfTimeNotice(draft) : "")
        : wfAlert("ตรวจเวลา ราคา โอกาส ทุนอ้างอิง และสัดส่วนเพื่อดูยอด");
  };
  f.oninput = refresh;
  f.onsubmit = (e) => {
    e.preventDefault();
    if (id && find(id) !== existing)
      return wfIssue("รายการเปลี่ยนแปลงแล้ว กรุณาเปิดใหม่");
    saveRow(Object.fromEntries(new FormData(f)));
  };
  refresh();
  if (matchMedia("(min-width: 680px)").matches)
    f.elements[stage === 1 ? "m" : "a"].focus({ preventScroll: true });
}
function saveRow(v) {
  const r = wfDraft(v),
    f = $("wfEdit");
  for (const n of ["a", "b", "l"])
    if (!r[n]) return wfIssue("กรุณาใส่ชื่อทั้งสองฝ่ายและชื่อลีก", f.elements[n]);
  if (r.a.toLowerCase() === r.b.toLowerCase())
    return wfIssue("ชื่อทั้งสองฝ่ายต้องต่างกัน", f.elements.b);
  if (!stake(r))
    return wfIssue("ยอดตามแผนต้องไม่น้อยกว่า 0.01 บาท", f.elements.pct);
  if (r.id) {
    const row = find(r.id);
    if (!row || row.st >= 3) return wfIssue("รายการนี้แก้ไขไม่ได้แล้ว");
    Object.assign(row, r);
  } else {
    r.id = Date.now();
    while (find(r.id)) r.id++;
    db.rows.push({ ...r, x: 0, y: 0 });
  }
  date = day(r.t);
  page = [1, 2, 0][r.st];
  resetFilters();
  shift = 0;
  finish(
    ["เก็บในรายการที่สนใจแล้ว", "บันทึกผลวิเคราะห์แล้ว", "บันทึกแผนประจำวันแล้ว"][r.st],
  );
}
function wfMatch(r) {
  return `<div class="wf-match">
    <div class="wf-stat"><span>${sports[r.s]} · ${esc(r.l)}</span>${tag(stages[r.st], ["gray", "blue", "blue", "green", "green", "red"][r.st])}</div>
    <h3>${esc(r.a)} <small>พบ</small> ${esc(r.b)}</h3>
    <small>${dateText(day(r.t))} · ${hm(r.t)} น. · ${r.d} นาที · ${tiers[r.k]}</small>
    </div>`;
}
function wfTerms(r) {
  return (
    `<div class="wf-terms">
    ${wfColumn("ตัวเลือก", esc(pick(r)) + " @ " + r.o.toFixed(2))}
    ${wfColumn("ยอด (" + r.pct + "%)", cash(stake(r)))}
    ${wfColumn("โอกาส / มั่นใจ", r.p + "% · " + conf[r.c])}
    ${wfRisk(r)}
  </div>` +
    (r.note
      ? `<details><summary>บันทึกการวิเคราะห์</summary><p>${esc(r.note)}</p></details>`
      : "")
  );
}
function wfAudit(r, action, score = r, reason = "") {
  (r.audit ??= []).push({
    t: now(),
    action,
    prevX: r.x,
    prevY: r.y,
    x: score.x,
    y: score.y,
    reason,
  });
}
function wfHistory(r) {
  const labels = {
    confirm: "ยืนยันยอด",
    live: "อัปเดตสกอร์",
    settle: "ลงผล",
    correct: "แก้ผล",
    void: "ยกเลิก",
  };
  const logs = r.audit || [];
  if (!logs.length) return "";
  return (
    `<details class="wf-history"><summary>ประวัติรายการ (${logs.length})</summary>` +
    [...logs]
      .reverse()
      .map((e) => {
        const scores = ["live", "settle", "correct"].includes(e.action)
          ? " · " +
            (e.action === "correct" ? e.prevX + "–" + e.prevY + " → " : "") +
            e.x +
            "–" +
            e.y
          : "";
        return `<div><small>${wfWhen(e.t)}</small><b>${labels[e.action]}${scores}</b>${e.reason ? `<p>${esc(e.reason)}</p>` : ""}</div>`;
      })
      .join("") +
    "</details>"
  );
}
function wfBack(id) {
  return btn("กลับ", `detail(${id})`);
}
function advance(id) {
  const r = find(id);
  if (!r || r.st >= 3) return;
  if (r.st < 2) {
    wfOpen(
      "เพิ่มคู่เข้าแผน",
      wfMatch(r) +
        wfTerms(r) +
        wfPreview(r) +
        `<p>เพิ่มในแผนวันที่ ${dateText(day(r.t))} โดยยังไม่กันเงิน</p>
       <div class="wf-actions">${btn("ยกเลิก", "dlg.close()")}
         ${btn("เพิ่มแล้วอยู่หน้านี้", `wfAdd(${id},false)`)}
         ${wfCta("เพิ่มและเปิดแผน", `wfAdd(${id},true)`)}
       </div>`,
    );
    return;
  }
  const check = wfCheck(r);
  wfOpen(
    "ตรวจสอบก่อนยืนยัน",
    wfMatch(r) +
      wfTerms(r) +
      wfPreview(r) +
      wfTimeNotice(r) +
      `<p>เมื่อยืนยัน ระบบจะล็อกข้อมูลการวิเคราะห์และกันเงินไว้จนกว่าจะลงผลหรือยกเลิกคู่</p>
     ${wfError}
     <div class="wf-actions">
       ${btn("ยกเลิก", "dlg.close()")}${btn("แก้ไขแผน", `edit(${id})`)}
       <button type="button" class="primary" onclick="wfLock(${id})" ${check.errors.length ? "disabled" : ""}>${I("check")} ยืนยันกันเงิน ${cash(stake(r))}</button>
     </div>`,
  );
}
function wfAdd(id, open) {
  const r = find(id);
  if (!r || r.st >= 2) return;
  r.st = 2;
  if (open) {
    page = 0;
    date = day(r.t);
    shift = 0;
    resetFilters();
  }
  finish("เพิ่มในแผน " + dateText(day(r.t)));
}
function wfLock(id) {
  const r = find(id);
  if (r?.st !== 2) return;
  const { errors } = wfCheck(r);
  if (errors.length) return wfIssue(errors.join(" • "));
  wfAudit(r, "confirm");
  r.st = 3;
  r.lock = now();
  finish("กันเงิน " + cash(stake(r)) + " แล้ว");
}
function detail(id) {
  const r = find(id);
  if (!r) return;
  const context = wfMatch(r) + wfTerms(r);
  if (r.st < 3) {
    wfOpen(
      "รายละเอียดคู่แข่งขัน",
      context +
        wfPreview(r) +
        wfTimeNotice(r) +
        `<div class="wf-actions">
        ${btn("ลบ", `removeRow(${id})`, "down wf-left", "trash-2")}
        ${btn("แก้ไข", `edit(${id})`, "", "pencil")}
        ${r.st === 0 ? btn("วิเคราะห์", `edit(${id},1)`) : ""}
        ${wfCta(r.st === 2 ? "ตรวจและยืนยัน" : "เพิ่มเข้าแผน", `advance(${id})`)}
      </div>`,
    );
  } else if (r.st === 3 && now() >= r.t) {
    wfScore(id);
  } else {
    const open = r.st === 3;
    const info = open
      ? wfAlert("ยังไม่ถึงเวลาแข่ง เริ่มลงสกอร์ได้เมื่อถึงเวลาที่กำหนด")
      : r.st === 4
        ? `<div class="wf-ledger">
        ${wfStat("สกอร์สุดท้าย", r.x + " – " + r.y)}
        ${wfStat("ผลสุทธิ · " + result(r), signed(profit(r)), profit(r) < 0 ? "down" : "up")}
        ${wfStat("ลงบัญชีเมื่อ", wfWhen(r.end))}
        </div>`
        : wfAlert("ยกเลิกและคืนเงินที่กันไว้แล้ว · " + wfWhen(r.end));
    wfOpen(
      open ? "คู่ที่ยืนยันแล้ว" : "สรุปรายการ",
      context +
        info +
        wfHistory(r) +
        `<div class="wf-actions">
        ${open ? btn("ยกเลิกคู่", `voidRow(${id})`, "down wf-left") : ""}
        ${r.st === 4 ? btn("แก้ไขผล", `wfScore(${id})`, "", "pencil") : ""}
        ${btn("ปิด", "dlg.close()", "primary")}
      </div>`,
    );
  }
}
function wfEstimate(r, next) {
  const correcting = r.st === 4;
  const value = profit(next);
  const delta = round(value - (correcting ? profit(r) : 0));
  const change = round(delta + (correcting ? 0 : stake(r)));
  return (
    `<div class="wf-ledger">
      ${wfStat("ผลตามสกอร์ · " + result(next), signed(value), value < 0 ? "down" : "up")}
      ${correcting ? wfStat("ส่วนต่างจากผลเดิม", signed(delta)) : wfStat("ปลดเงินที่กันไว้", cash(stake(r)))}
      <div class="wf-rule"></div>
      ${wfMoney("คงเหลือ", balance(), delta)}
      ${wfMoney("เงินใช้ได้", free(), change)}
    </div>` +
    (round(free() + change) < 0
      ? wfAlert("การแก้ไขทำให้เงินใช้ได้ติดลบ กรุณาตรวจสอบสมุดบัญชี", "warn")
      : "")
  );
}
function wfScore(id, draft, note = "") {
  const r = find(id);
  if (!r || ![3, 4].includes(r.st) || now() < r.t) return;
  const correcting = r.st === 4;
  const score = draft || (hasScore(r) ? r : {x:"", y:""});
  const input = (name, key) =>
    field(
      esc(name),
      key,
      score[key],
      "number",
      'min="0" max="1000000" step="1" inputmode="numeric"',
    );
  wfOpen(
    correcting ? "แก้ไขผลที่ลงบัญชี" : "บันทึกสกอร์",
    wfMatch(r) +
      wfTerms(r) +
      (correcting
        ? wfAlert(
            "ผลเดิม " +
              r.x +
              " – " +
              r.y +
              " · " +
              result(r) +
              " " +
              signed(profit(r)) +
              " · ลงบัญชี " +
              wfWhen(r.end),
          )
        : "") +
      `<form id="score">
      <div class="wf-scores">${input(r.a, "x")}<b>–</b>${input(r.b, "y")}</div>
      ${correcting ? `<label>เหตุผลที่แก้ไข<input required name="reason" value="${esc(note)}" maxlength="400" placeholder="เช่น กรอกสกอร์สลับฝั่ง"></label>` : ""}
      <div id="estimate" aria-live="polite"></div>
      <p>${correcting ? "ระบบจะใช้วันที่ลงบัญชีเดิมและเก็บประวัติการแก้ไข" : "อัปเดตสกอร์ระหว่างแข่งได้ ยอดข้างต้นจะมีผลเมื่อยืนยันสกอร์สุดท้าย"}</p>
      ${wfHistory(r)}${wfError}
      <div class="wf-actions">
        ${correcting ? wfBack(id) : btn("ยกเลิกคู่", `voidRow(${id})`, "down wf-left") + '<button value="live">อัปเดตสกอร์</button>'}
        <button class="primary" value="end">${correcting ? "ตรวจผลแก้ไข" : "ตรวจผลสุดท้าย"} ${I("chevron-right")}</button>
      </div>
    </form>`,
  );
  const f = $("score");
  const read = () => ({ ...r, x: +f.elements.x.value, y: +f.elements.y.value });
  f.oninput = () => {
    $("wfIssue").textContent = "";
    $("estimate").innerHTML =
      f.elements.x.validity.valid && f.elements.y.validity.valid
        ? wfEstimate(r, read())
        : wfAlert("กรอกสกอร์เป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
  };
  f.oninput();
  f.onsubmit = (e) => {
    e.preventDefault();
    if (find(id) !== r || r.st !== (correcting ? 4 : 3) || now() < r.t)
      return wfIssue("สถานะเปลี่ยนแล้ว กรุณาเปิดใหม่");
    const next = read();
    if (!correcting && e.submitter?.value === "live") {
      wfAudit(r, "live", next);
      r.x = next.x;
      r.y = next.y;
      finish("อัปเดตสกอร์แล้ว");
      return;
    }
    const reason = f.elements.reason?.value.trim() || "";
    if (correcting && next.x === r.x && next.y === r.y)
      return wfIssue("สกอร์ยังเหมือนเดิม", f.elements.x);
    if (correcting && !reason)
      return wfIssue("กรุณาระบุเหตุผลที่แก้ไข", f.elements.reason);
    wfSettle(r, next, reason);
  };
}
function wfSettle(r, next, reason) {
  const correcting = r.st === 4;
  wfOpen(
    correcting ? "ยืนยันการแก้ไขผล" : "ยืนยันผลและลงบัญชี",
    wfMatch(r) +
      `<div class="wf-result">${correcting ? `${r.x} – ${r.y} → ` : ""}${next.x} – ${next.y}</div>
    ${wfTerms(r)}${wfEstimate(r, next)}
    ${correcting ? wfAlert("เหตุผลที่แก้ไข · " + esc(reason)) : now() < r.t + r.d ? wfAlert("ยังไม่ถึงเวลาจบโดยประมาณ โปรดยืนยันว่าเป็นสกอร์สุดท้าย", "warn") : ""}
    ${wfError}
    <div class="wf-actions">
      <button id="wfChange">กลับไปแก้ไข</button>
      <button class="primary" id="wfCommit">${I("check")}${correcting ? "ยืนยันแก้ไขผล" : "ยืนยันลงบัญชี"}</button>
    </div>`,
  );
  $("wfChange").onclick = () => wfScore(r.id, next, reason);
  $("wfCommit").onclick = () => {
    if (find(r.id) !== r || now() < r.t || r.st !== next.st || !$("wfCommit"))
      return;
    $("wfCommit").disabled = true;
    wfAudit(r, correcting ? "correct" : "settle", next, reason);
    Object.assign(r, {
      x: next.x,
      y: next.y,
      st: 4,
      end: correcting ? r.end : now(),
    });
    finish(
      correcting ? "แก้ไขผลและคำนวณยอดใหม่แล้ว" : "ลงบัญชี " + signed(profit(r)),
    );
  };
}
function removeRow(id) {
  const r = find(id);
  if (!r || r.st >= 3) return;
  wfOpen(
    "ลบคู่แข่งขัน",
    wfMatch(r) +
      wfAlert("คู่นี้ยังไม่ได้กันเงิน เมื่อลบจะกู้คืนจากรายการไม่ได้", "warn") +
      `<div class="wf-actions">${wfBack(id)}<button id="wfRemove" class="wf-danger">${I("trash-2")}ยืนยันลบ</button></div>`,
  );
  $("wfRemove").onclick = () => {
    if (find(id) !== r || r.st >= 3) return;
    db.rows = db.rows.filter((q) => q !== r);
    finish("ลบรายการแล้ว");
  };
}
function voidRow(id) {
  const r = find(id);
  if (r?.st !== 3) return;
  wfOpen(
    "ยกเลิกคู่ที่ยืนยัน",
    wfMatch(r) +
      `<div class="wf-ledger">${wfStat("คืนเงินที่กันไว้", cash(stake(r)))}${wfMoney("เงินใช้ได้", free(), stake(r))}</div>
    <p>ระบบจะเก็บประวัติการยกเลิกและไม่นับผลกำไรขาดทุนของคู่นี้</p>
    <form id="wfVoid">
      <label>เหตุผลที่ยกเลิก (ถ้ามี)<input name="reason" maxlength="400"></label>
      <div class="wf-actions">${wfBack(id)}<button class="wf-danger">ยืนยันยกเลิกคู่</button></div>
    </form>`,
  );
  $("wfVoid").onsubmit = (e) => {
    e.preventDefault();
    if (find(id) !== r || r.st !== 3) return;
    wfAudit(r, "void", r, e.target.elements.reason.value.trim());
    r.end = now();
    r.st = 5;
    finish("ยกเลิกและคืนเงินที่กันไว้แล้ว");
  };
}
