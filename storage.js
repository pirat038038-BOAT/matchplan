// Storage has no network dependency. Keep the v1 keys and raw database shape.
const storageState = {
  original: null,
  damaged: false,
  temporary: false,
  temporaryCopies: {},
  candidate: null,
};
function initialDemo() {
  try {
    return localStorage.getItem("mode") !== "real";
  } catch {
    storageState.temporary = true;
    return true;
  }
}
const workspaceMode = () => (demo ? "demo" : "real");
const workspaceLabel = () => (demo ? "ข้อมูลตัวอย่าง" : "ข้อมูลของฉัน");
const snapshotKey = () => key() + "-previous";
const storageStamp = (value) =>
  new Date(value).toLocaleString("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  });

class BackupError extends Error {}
function checkStorage(ok, message) {
  if (!ok) throw new BackupError(message);
}

// Validate fields before they reach inline handlers, dates or balance calculations.
// Old v1 exports contain no version envelope, and may omit lock/end before confirmation.
function validateWorkspace(d) {
  const record = (v) =>
    v !== null && typeof v === "object" && !Array.isArray(v);
  const string = (v) => typeof v === "string";
  const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
  const integer = (v, lo = 0, hi = Number.MAX_SAFE_INTEGER) =>
    Number.isSafeInteger(v) && within(v, lo, hi);
  const money = (v, lo = 0.01) =>
    within(v, lo, Number.MAX_SAFE_INTEGER / 100) && round(v) === v;
  const rate = (v) => money(v) && v <= 100;
  const earliest = stamp("1900-01-01T00:00"),
    latest = stamp("9998-12-31T23:59");
  const minute = (v) => integer(v, earliest, latest);
  const score = (v) => integer(v, 0, 1e9);
  const scale = (v, n) =>
    Array.isArray(v) &&
    v.length === n &&
    v.every((i) => integer(i, 1, levels.length));
  checkStorage(
    record(d) && Array.isArray(d.rows) && Array.isArray(d.moves),
    "ไม่พบชุดข้อมูล MatchPlan ในไฟล์นี้",
  );
  checkStorage(
    money(d.fund, 1) &&
      rate(d.hour) &&
      rate(d.daily) &&
      rate(d.loss) &&
      d.hour <= d.daily,
    "ตรวจสอบทุนตั้งต้นและเพดานการใช้เงินในไฟล์",
  );
  checkStorage(
    scale(d.sr, sports.length) && scale(d.lr, tiers.length),
    "ระดับความเสี่ยงกีฬาและลีกในไฟล์ไม่ครบหรือไม่ถูกต้อง",
  );
  checkStorage(
    integer(d.start, 0, Date.UTC(9998, 11, 31)) &&
      string(d.date) &&
      /^\d{4}-\d\d-\d\d$/.test(d.date) &&
      minute(stamp(d.date + "T00:00")) &&
      day(stamp(d.date + "T00:00")) === d.date &&
      minute(
        stamp(d.date + "T19:40") + Math.floor((Date.now() - d.start) / 60000),
      ),
    "วันที่ของชุดข้อมูลไม่ถูกต้อง",
  );
  const ids = new Set();
  let exposure = d.fund;
  d.rows.forEach((r, i) => {
    const problem = "คู่ที่ " + (i + 1) + " ";
    checkStorage(
      record(r) && integer(r.id, 1) && !ids.has(r.id),
      problem + "ไม่มีรหัส หรือรหัสซ้ำกับคู่อื่น",
    );
    ids.add(r.id);
    checkStorage(
      [r.a, r.b, r.l].every((v) => string(v) && v.trim()) && string(r.note),
      problem + "ชื่อทีม ลีก หรือบันทึกไม่ถูกต้อง",
    );
    checkStorage(
      integer(r.s, 0, sports.length - 1) &&
        integer(r.k, 0, tiers.length - 1) &&
        integer(r.st, 0, stages.length - 1) &&
        integer(r.m, 0, markets.length - 1) &&
        integer(r.c, 0, conf.length - 1) &&
        integer(r.p, 0, 100),
      problem + "ประเภทหรือระดับการประเมินไม่ถูกต้อง",
    );
    checkStorage(
      minute(r.t) &&
        integer(r.d, 1, 1440) &&
        (r.st >= 3 ? minute(r.lock) : r.lock == null) &&
        (r.st >= 4 ? minute(r.end) && r.end >= r.lock : r.end == null) &&
        (r.st !== 4 || r.end >= r.t),
      problem + "เวลาแข่งขันหรือช่วงบันทึกผลไม่ถูกต้อง",
    );
    checkStorage(
      score(r.x) &&
        score(r.y) &&
        Number.isFinite(r.line) &&
        integer(r.line * 4, [3, 4].includes(r.m) ? 0 : -4e9, 4e9) &&
        money(r.o, 1.01) &&
        money(r.ref) &&
        rate(r.pct) &&
        money(stake(r)),
      problem + "สกอร์ ราคา หรือยอดเงินไม่ถูกต้อง",
    );
    checkStorage(
      r.audit === undefined ||
        (Array.isArray(r.audit) &&
          r.audit.every(
            (a) =>
              record(a) &&
              minute(a.t) &&
              ["confirm", "live", "settle", "correct", "void"].includes(
                a.action,
              ) &&
              [a.x, a.y, a.prevX, a.prevY].every(score) &&
              string(a.reason) &&
              a.reason.length <= 400,
          )),
      problem + "ประวัติแก้ไขไม่ถูกต้อง",
    );
    exposure += stake(r) * Math.max(1, r.o - 1);
  });
  d.moves.forEach((m, i) => {
    checkStorage(
      record(m) &&
        minute(m.t) &&
        Number.isFinite(m.v) &&
        money(Math.abs(m.v)) &&
        m.n === (m.v > 0 ? "ฝาก" : "ถอน") &&
        (m.note === undefined || string(m.note)),
      "รายการฝากถอนที่ " + (i + 1) + " ไม่ถูกต้อง",
    );
    exposure += Math.abs(m.v);
  });
  checkStorage(
    exposure <= Number.MAX_SAFE_INTEGER / 100,
    "ยอดในไฟล์สูงเกินขอบเขตที่คำนวณได้ถึงสตางค์",
  );
  return d;
}
function parseStorage(raw) {
  try {
    return JSON.parse(raw, (k, v) => {
      checkStorage(
        !["__proto__", "constructor", "prototype"].includes(k),
        "ไฟล์มีชื่อฟิลด์ที่ไม่รองรับ",
      );
      return v;
    });
  } catch (err) {
    if (err instanceof BackupError) throw err;
    throw new BackupError("อ่าน JSON ไม่ได้ โปรดตรวจสอบว่าไฟล์ครบถ้วน");
  }
}
function readStorage(k) {
  return storageState.temporary
    ? (storageState.temporaryCopies[k] ?? null)
    : localStorage.getItem(k);
}
function writeStorage(k, v) {
  if (storageState.temporary) storageState.temporaryCopies[k] = v;
  else localStorage.setItem(k, v);
}
function load() {
  storageState.candidate = null;
  storageState.damaged = false;
  let raw;
  try {
    raw = readStorage(key());
  } catch {
    storageState.temporary = true;
    raw = readStorage(key());
  }
  storageState.original = raw;
  try {
    db = raw === null ? seed(demo) : validateWorkspace(parseStorage(raw));
  } catch {
    // Never replace a damaged local database with a blank one on startup.
    storageState.damaged = true;
    db = seed(false);
  }
  date = day(now());
  if (raw === null) save();
  if (storageState.temporary || storageState.damaged) {
    setTimeout(
      () =>
        modal(
          "ตรวจสอบพื้นที่จัดเก็บ",
          storageWarning() + btn("เปิดการตั้งค่า", "dlg.close();go(8)", "primary"),
        ),
      0,
    );
  }
}
function storageWarning() {
  if (storageState.damaged)
    return `<div role="alert" class="hint">อ่านข้อมูลเดิมไม่สำเร็จ ระบบแสดงพื้นที่ว่างและระงับการบันทึกเพื่อป้องกันการเขียนทับ ดาวน์โหลดไฟล์เดิมเพื่อตรวจสอบก่อนนำเข้าไฟล์สำรองที่ถูกต้อง</div>`;
  if (storageState.temporary)
    return `<div role="alert" class="hint">เบราว์เซอร์ไม่อนุญาตให้บันทึกบนอุปกรณ์ ข้อมูลจะหายเมื่อโหลดหน้าใหม่หรือปิดแท็บ โปรดสำรอง JSON ก่อนออก</div>`;
  return "";
}
function save({ restore = false } = {}) {
  const s = storageState;
  try {
    if (readStorage(key()) !== s.original) {
      load();
      render();
      modal(
        "พบข้อมูลใหม่จากแท็บอื่น",
        `<div class="hint">ระบบโหลดข้อมูลล่าสุดแล้ว การเปลี่ยนแปลงในแท็บนี้ยังไม่ได้บันทึก โปรดตรวจสอบข้อมูลก่อนทำรายการอีกครั้ง</div>${btn("รับทราบ", "dlg.close()", "primary")}`,
      );
      return false;
    }
    checkStorage(
      !s.damaged || restore,
      "ไม่สามารถเขียนทับชุดข้อมูลที่อ่านไม่ได้ กรุณาตรวจสอบในหน้าตั้งค่าและข้อมูล",
    );
    const next = JSON.stringify(validateWorkspace(db));
    if (restore && s.original !== null && !s.damaged && next !== s.original) {
      const prior = readStorage(snapshotKey());
      writeStorage(snapshotKey(), s.original);
      try {
        writeStorage(key(), next);
      } catch (err) {
        if (prior !== null) writeStorage(snapshotKey(), prior);
        else if (!s.temporary) localStorage.removeItem(snapshotKey());
        throw err;
      }
    } else writeStorage(key(), next);
    s.original = next;
    s.damaged = false;
    return true;
  } catch (err) {
    db =
      s.original !== null && !s.damaged
        ? parseStorage(s.original)
        : seed(s.damaged ? false : demo);
    const message =
      err instanceof BackupError
        ? err.message
        : "เขียนข้อมูลไม่ได้ โปรดสำรองข้อมูล ตรวจสอบสิทธิ์และพื้นที่ว่างของเบราว์เซอร์";
    render();
    modal(
      "ยังไม่ได้บันทึก",
      `<div class="hint">${esc(message)}</div>${btn("เปิดการตั้งค่า", "dlg.close();go(8)", "primary")}`,
    );
    return false;
  }
}

function storageSummary(data) {
  const total = round(
    data.fund +
      sum(data.moves, (m) => m.v) +
      sum(
        data.rows.filter((r) => r.st === 4),
        profit,
      ),
  );
  return [
    cash(total),
    num(data.rows.length),
    num(data.rows.filter((r) => r.st === 4).length),
    num(data.moves.length),
  ];
}
const storageLabels = ["เงินคงเหลือ", "คู่แข่งขันทั้งหมด", "คู่ที่สรุปผล", "รายการฝากถอน"];
const fundLocked = () => db.rows.some((r) => r.st >= 3) || db.moves.length > 0;
function settings() {
  let previous = false;
  try {
    previous = readStorage(snapshotKey()) !== null;
  } catch {}
  const item = (icon, title, note, action) =>
    `<div class="mp-item"><span>${I(icon)}</span><div><b>${title}</b><p>${note}</p></div>${action}</div>`;
  const filePicker = `<input type="file" id="backupInput" accept=".json,application/json" hidden onchange="importWorkspace(this.files[0]);this.value=''">`;
  return `<div class="mp-settings">
    ${storageWarning()}
    <div class="box pad">
      <div class="row between"><h2>${I("database")}${workspaceLabel()} ${tag(demo ? "เวลาจำลอง" : "เวลาไทย", demo ? "gold" : "green")}</h2>
       ${btn(demo ? "ใช้ข้อมูลของฉัน" : "เปิดตัวอย่าง", "toggleMode()", "primary", "arrow-left-right")}</div>
      <p>ข้อมูลส่วนตัวกับข้อมูลตัวอย่างแยกกัน สลับไปมาได้โดยเก็บรายการทั้งสองชุดไว้</p>
      ${
        !storageState.damaged
          ? `<dl>${storageSummary(db)
              .map(
                (v, i) =>
                  `<div><dt>${storageLabels[i]}</dt><dd>${v}</dd></div>`,
              )
              .join("")}</dl>`
          : ""
      }
    </div>
    <div class="mp-panes">
      <div class="box pad">
        <h2>${I("archive")}สำรองและกู้คืน</h2>
        ${item("file-down", "ไฟล์สำรอง JSON", "รวมรายการ ประวัติการเงิน และการตั้งค่าของชุดนี้", btn(storageState.damaged ? "ไฟล์เดิม" : "สำรอง JSON", "backup()", "", "download"))}
        ${item("file-input", "กู้คืนจากไฟล์", "ตรวจสอบยอดและจำนวนรายการก่อนแทนที่ข้อมูล", btn("เลือกไฟล์", "$('backupInput').click()") + filePicker)}
        ${previous ? item("history", "ชุดก่อนกู้คืน", "เรียกข้อมูลกลับได้หนึ่งชุดในเบราว์เซอร์นี้", btn("ตรวจสอบ", "previewPrevious()", "", "undo-2")) : ""}
        ${demo ? item("refresh-cw", "สร้างชุดตัวอย่างใหม่", "เริ่มที่ 19:40 น. และสร้างประวัติจำลอง 14 วัน", btn("ตรวจสอบ", "newSample()")) : ""}
        ${item("file-text", "ตารางคู่แข่งขัน CSV", "เปิดใน Excel หรือ Sheets เพื่อวิเคราะห์ต่อ", btn("ส่งออก CSV", "csv()", "", "download"))}
      </div>
      <div class="mp-funds">
        <div class="box pad">
          <h2>${I("wallet")}ทุนตั้งต้น</h2>
          ${
            fundLocked()
              ? `<strong>${cash(db.fund)}</strong><p>เมื่อมีรายการบัญชีแล้ว ให้ปรับยอดด้วยการบันทึกฝากหรือถอน</p>${btn("บัญชีเงินทุน", "go(4)", "", "arrow-up-right")}`
              : `<form onsubmit="event.preventDefault();setFund({fund:this.fund.value})">
            ${field("เงินอ้างอิงเริ่มต้น (บาท)", "fund", db.fund, "number", 'min="1" step=".01"')}
            <p>ใช้เป็นค่าเริ่มต้นสำหรับคู่ใหม่ เปลี่ยนได้ก่อนยืนยันคู่แรกหรือฝากถอน</p>
            ${submit("บันทึกทุนตั้งต้น")}
          </form>`
          }
        </div>
        <div class="box pad">
          <h2>${I("hard-drive")}${storageState.temporary ? "เก็บชั่วคราวในแท็บนี้" : "บันทึกในเบราว์เซอร์"}</h2>
          <p>ข้อมูลไม่ได้เข้ารหัสและไม่ซิงก์ข้ามอุปกรณ์ เก็บไฟล์ JSON ในที่ปลอดภัยก่อนย้ายเครื่อง ล้างข้อมูล หรือเปลี่ยนที่อยู่เว็บ</p>
        </div>
      </div>
    </div>
  </div>`;
}
function setFund(v) {
  if (fundLocked()) return;
  db.fund = +v.fund;
  finish("บันทึกทุนตั้งต้นแล้ว");
}
function toggleMode() {
  try {
    writeStorage("mode", demo ? "real" : "demo");
  } catch {
    modal("สลับชุดข้อมูลไม่ได้", "<p>ตรวจสอบสิทธิ์และพื้นที่ว่างของเบราว์เซอร์</p>");
    return;
  }
  demo = !demo;
  load();
  go(0);
}
function downloadWorkspace(content, suffix, type) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = `MatchPlan-${workspaceMode()}-${real().replace("T", "-").replace(":", "")}.${suffix}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}
function backup() {
  const bundle = {
    app: "MatchPlan",
    version: 2,
    mode: workspaceMode(),
    exportedAt: new Date().toISOString(),
    data: db,
  };
  downloadWorkspace(
    storageState.damaged ? storageState.original : JSON.stringify(bundle),
    "json",
    "application/json",
  );
}

function csv() {
  let data = [
    [
      "วันที่",
      "เริ่ม",
      "กีฬา",
      "ลีก",
      "ระดับลีก",
      "A",
      "B",
      "ตลาด",
      "เลือก",
      "ราคา",
      "โอกาส %",
      "ความมั่นใจ",
      "ความเสี่ยง",
      "เงินอ้างอิง",
      "สัดส่วน %",
      "ยอด",
      "สถานะ",
      "ยืนยัน",
      "สกอร์ A",
      "สกอร์ B",
      "สรุปเมื่อ",
      "ผล",
      "กำไรสุทธิ",
      "หมายเหตุ",
    ],
  ];
  for (let r of db.rows)
    data.push([
      day(r.t),
      hm(r.t),
      sports[r.s],
      r.l,
      tiers[r.k],
      r.a,
      r.b,
      markets[r.m],
      pick(r),
      r.o,
      r.p,
      conf[r.c],
      levels[grade(r)],
      r.ref,
      r.pct,
      stake(r),
      stages[r.st],
      r.lock != null ? iso(r.lock) : "",
      hasScore(r) ? r.x : "",
      hasScore(r) ? r.y : "",
      r.end != null ? iso(r.end) : "",
      r.st === 4 ? result(r) : "",
      r.st === 4 ? profit(r) : "",
      r.note,
    ]);
  let file = data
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
  downloadWorkspace("\ufeff" + file, "csv", "text/csv;charset=utf-8");
}

function readBackup(raw, name) {
  const obj = parseStorage(raw);
  const legacy = obj?.app === undefined && obj?.version === undefined;
  if (!legacy)
    checkStorage(
      obj?.app === "MatchPlan" &&
        obj.version === 2 &&
        ["demo", "real"].includes(obj.mode) &&
        typeof obj.exportedAt === "string" &&
        Number.isFinite(Date.parse(obj.exportedAt)),
      "ไฟล์สำรองนี้เป็นรุ่นที่ระบบยังไม่รองรับ",
    );
  const mode = legacy
    ? /^mp-(demo|real)-1\b/i.exec(name)?.[1]?.toLowerCase()
    : obj.mode;
  checkStorage(
    !mode || mode === workspaceMode(),
    `ไฟล์นี้เป็น${mode === "demo" ? "ข้อมูลตัวอย่าง" : "ข้อมูลส่วนตัว"} โปรดสลับชุดข้อมูลให้ตรงกับไฟล์ก่อนกู้คืน`,
  );
  const data = validateWorkspace(legacy ? obj : obj.data);
  checkStorage(
    !legacy || demo || !data.rows.some((r) => r.id <= 14),
    "พบคู่จากชุดตัวอย่างในไฟล์รุ่นแรก กรุณาเปิดโหมดตัวอย่างก่อนกู้คืน",
  );
  return {
    data,
    source: legacy
      ? "ไฟล์รุ่นแรก โปรดตรวจสอบว่าเป็นข้อมูลชุดที่ต้องการ"
      : `สำรองเมื่อ ${storageStamp(obj.exportedAt)} น.`,
    name,
  };
}
function displayBackupError(err) {
  storageState.candidate = null;
  modal(
    "กู้คืนไม่ได้",
    `<div class="hint">${esc(err instanceof BackupError ? err.message : "ไม่สามารถอ่านไฟล์สำรองได้")}</div><p>ข้อมูลปัจจุบันยังคงเดิม</p>`,
  );
}
async function importWorkspace(file) {
  if (!file) return;
  const active = key();
  try {
    checkStorage(file.size <= 20 * 1024 * 1024, "ไฟล์ใหญ่เกิน 20 MB");
    const raw = await file.text();
    if (active !== key()) return;
    previewWorkspace(readBackup(raw, file.name));
  } catch (err) {
    displayBackupError(err);
  }
}
function previewPrevious() {
  try {
    const data = validateWorkspace(parseStorage(readStorage(snapshotKey())));
    previewWorkspace({
      data,
      source: "สำเนาที่เก็บไว้ในเบราว์เซอร์นี้",
      name: "ชุดก่อนกู้คืน",
    });
  } catch (err) {
    displayBackupError(err);
  }
}
function previewWorkspace(candidate) {
  storageState.candidate = candidate;
  const old = storageSummary(db),
    next = storageSummary(candidate.data);
  modal(
    "ตรวจสอบก่อนกู้คืน",
    `
    <div class="mp-restore">
      <b>${esc(candidate.name)}</b><p>${esc(candidate.source)}</p>
      ${table("รายการ|ปัจจุบัน|หลังนำเข้า", storageLabels.map((label, i) => `<tr><td>${label}</td><td>${storageState.damaged ? "—" : old[i]}</td><td>${next[i]}</td></tr>`).join(""))}
      <div class="hint">จะแทนที่${workspaceLabel()}ทั้งหมด รวมถึงทุนตั้งต้นและการตั้งค่า ${storageState.damaged ? "โปรดสำรองไฟล์เดิมด้วยตนเองก่อนกู้คืน" : "หากข้อมูลเปลี่ยนไป ระบบจะเก็บชุดปัจจุบันไว้แทนสำเนาก่อนกู้คืนครั้งที่แล้ว"}</div>
      <form onsubmit="event.preventDefault();confirmWorkspace()">
        <label><input type="checkbox" required> ตรวจสอบแล้วว่าต้องการแทนที่${workspaceLabel()}</label>
        <div class="row">${btn("ยกเลิก", "dlg.close()")}${submit("ยืนยันกู้คืน")}</div>
      </form>
    </div>`,
  );
}
function confirmWorkspace() {
  if (!storageState.candidate) return;
  db = storageState.candidate.data;
  storageState.candidate = null;
  if (!save({ restore: true })) return;
  $("dlg").close();
  date = day(now());
  go(8);
  modal(
    "กู้คืนข้อมูลแล้ว",
    `<div class="hint">${workspaceLabel()}มี ${num(db.rows.length)} คู่ ยอดคงเหลือ ${cash(balance())}</div>${btn("ดูแผนประจำวัน", "dlg.close();go(0)", "primary")}`,
  );
}

function newSample() {
  if (!demo) return;
  const sample = seed(true);
  // If a tab has remained open overnight, start the sample on today's date.
  const dateNow = real().slice(0, 10);
  const diff = stamp(dateNow + "T00:00") - base;
  sample.date = dateNow;
  for (const row of sample.rows)
    for (const k of ["t", "lock", "end"]) if (row[k] != null) row[k] += diff;
  previewWorkspace({
    data: sample,
    name: "เริ่มต้นข้อมูลตัวอย่างใหม่",
    source: "สร้างข้อมูลจำลองสำหรับ " + dateText(dateNow),
  });
}
