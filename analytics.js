// This view owns only transient report controls. All financial totals come from stats().
const MatchReports = (() => {
  const periods = ["นาที", "ชั่วโมง", "วัน", "เดือน", "ไตรมาส", "ปี"];
  const metrics = [
    "กำไรสุทธิ",
    "ยอดเดิมพัน",
    "โอกาสก่อนแข่ง",
    "ความแม่นยำ",
    "ความมั่นใจ",
    "ROI",
  ];
  const groups = ["ความมั่นใจ", "กีฬา", "ลีก", "ช่วงเวลา"];
  const months = [
    "ม.ค.",
    "ก.พ.",
    "มี.ค.",
    "เม.ย.",
    "พ.ค.",
    "มิ.ย.",
    "ก.ค.",
    "ส.ค.",
    "ก.ย.",
    "ต.ค.",
    "พ.ย.",
    "ธ.ค.",
  ];
  let mode, sportId, league, grouping, until, selection, detailPage, context;
  function reset() {
    mode = demo;
    sportId = -1;
    league = "";
    grouping = 0;
    period = 2;
    metric = 0;
    until = "";
    selection = null;
    detailPage = 0;
    context = "";
  }

  function change(field, value) {
    switch (field) {
      case "period":
        period = +value;
        until = "";
        break;
      case "minute":
        until = value;
        break;
      case "sport":
        sportId = +value;
        league = "";
        break;
      case "league":
        league = value;
        break;
      case "clear":
        sportId = -1;
        league = "";
        break;
      case "group":
        grouping = +value;
        break;
      case "metric":
        metric = +value;
        break;
      case "latest":
        const latest = closed().reduce((t, r) => Math.max(r.end, t), -Infinity);
        if (!Number.isFinite(latest)) return;
        date = day(latest);
        until = hm(latest);
        sportId = -1;
        league = "";
        break;
    }
    selection = null;
    render();
  }
  function show(key, index = 0) {
    selection = key;
    detailPage = index;
    render();
    if (key) $("an-focus")?.scrollIntoView({ block: "nearest" });
  }
  function labelAt(t) {
    const [y, m, d] = day(t).split("-").map(Number);
    const year = y + 543;
    return [
      hm(t),
      hm(t),
      d + " " + months[m - 1],
      months[m - 1] + " " + String(year).slice(-2),
      "Q" + Math.ceil(m / 3) + " " + String(year).slice(-2),
      String(year),
    ][period];
  }
  // Buckets are half-open and defined by the time the result entered the ledger.
  function buckets(rows) {
    const [y, m] = date.split("-").map(Number);
    const start = stamp(date + "T00:00");
    const minute = until
      ? stamp(date + "T" + until)
      : date === day(now())
        ? now()
        : start + 1439;
    const span = [60, 24, 14, 12, 8, 5][period];
    const boundary = (i) => {
      const k = i - span + 1;
      if (period === 0) return minute + k;
      if (period === 1) return start + i * 60;
      if (period === 2) return start + k * 1440;
      const month =
        period === 3 ? m - 1 : period === 4 ? Math.floor((m - 1) / 3) * 3 : 0;
      return Date.UTC(y, month + k * [0, 0, 0, 1, 3, 12][period], 1) / 60000;
    };
    const series = Array.from({ length: span }, (_, i) => ({
      key: "t" + i,
      lo: boundary(i),
      hi: boundary(i + 1),
      label: labelAt(boundary(i)),
      rows: [],
    }));
    for (const row of rows) {
      if (row.end < series[0].lo || row.end >= series.at(-1).hi) continue;
      const bin = series.find((b) => row.end < b.hi);
      if (bin) bin.rows.push(row);
    }
    for (const b of series) b.v = stats(b.rows);
    return series;
  }
  function groupBy(rows, bins) {
    if (grouping === 3) return [...bins].reverse();
    const map = new Map();
    if (!grouping) conf.forEach((label, k) => map.set(k, { label, rows: [] }));
    for (const r of rows) {
      const key = [r.c, r.s, JSON.stringify([r.s, r.l])][grouping];
      if (!map.has(key))
        map.set(key, {
          label: grouping === 1 ? sports[r.s] : r.l,
          sub: grouping === 2 ? sports[r.s] : "",
          rows: [],
        });
      map.get(key).rows.push(r);
    }
    const result = [...map.values()];
    if (grouping)
      result.sort(
        (a, b) =>
          b.rows.length - a.rows.length || a.label.localeCompare(b.label, "th"),
      );
    return result.map((g, i) => ({ ...g, key: "g" + i, v: stats(g.rows) }));
  }
  const tone = (z) => (z < 0 ? "down" : z > 0 ? "up" : "");
  const delta = (values) => (values[6] ? round(values[3] - values[2]) : null);
  const diffText = (d) => (d == null ? "—" : (d > 0 ? "+" : "") + num(d));
  const switcher = (labels, value, field) =>
    `<div class="an-switch">${labels.map((label, i) => `<button type="button" aria-pressed="${i === value}" onclick="MatchReports.change('${field}',${i})">${label}</button>`).join("")}</div>`;
  function rangeText(first, last) {
    const label = (t) => dateText(day(t)) + (period < 2 ? " " + hm(t) : "");
    return period === 1
      ? dateText(day(first))
      : label(first) + " – " + label(last);
  }
  function controls(leagues, range) {
    return `<div class="an-control row between">
      <div class="row">${switcher(periods, period, "period")}${period === 0 ? `<label class="row">สิ้นสุด <input aria-label="เวลาสิ้นสุด" type="time" value="${until || (date === day(now()) ? hm(now()) : "23:59")}" onchange="MatchReports.change('minute',this.value)"></label>` : ""}</div>
      <div class="row">
      <select aria-label="กรองตามกีฬา" onchange="MatchReports.change('sport',this.value)"><option value="-1">ทุกกีฬา</option>${opt(sports, sportId)}</select>
      <select aria-label="กรองตามลีก" onchange="MatchReports.change('league',this.value)"><option value="">ทุกลีก</option>${leagues.map((l) => `<option value="${esc(l)}" ${l === league ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
      ${sportId >= 0 || league ? btn("ล้าง", "MatchReports.change('clear')", "mini plain", "x") : ""}
      </div></div><div class="an-range">ตามเวลาลงบัญชี · ${range}</div>`;
  }
  function summaries(values, n) {
    const p = values[0];
    return `<div class="grid an-summary">${[
      [
        "กำไรสุทธิ",
        `<span class="${tone(p)}">${signed(p)}</span>`,
        "ยอดเดิมพัน " + cash(values[1]),
        "wallet",
        "#087e70",
      ],
      [
        "ผลตอบแทน (ROI)",
        fmt(values[5], 5),
        "ลงผลแล้ว " + num(n) + " คู่",
        "chart-no-axes-combined",
        "#4163bd",
      ],
      [
        "ความแม่นยำ",
        fmt(values[3], 3),
        "คาดไว้ " + fmt(values[2], 2),
        "target",
        "#087e70",
      ],
      [
        "ความมั่นใจเฉลี่ย",
        fmt(values[4], 4),
        "วัดผลได้ " + num(values[6]) + " คู่",
        "shield-check",
        "#6552aa",
      ],
    ]
      .map((args) => card(...args))
      .join("")}</div>`;
  }
  function scale(values) {
    if (metric === 2 || metric === 3) return [0, 25, 50, 75, 100];
    if (metric === 4) return [0, 1, 2, 3, 4, 5];
    const min = Math.min(0, ...values),
      max = Math.max(0, ...values);
    if (min === 0 && max === 0) return [0, 0.25, 0.5, 0.75, 1];
    const distance = Math.max(0.01, (max - min) / 4);
    const exponent = 10 ** Math.floor(Math.log10(distance));
    const step =
      [1, 2, 2.5, 5, 10].find((n) => n * exponent >= distance) * exponent;
    const top = Math.ceil(max / step),
      bottom = Math.floor(min / step);
    return Array.from({ length: top - bottom + 1 }, (_, i) =>
      round((i + bottom) * step),
    );
  }
  function chart(series) {
    const active = series.filter((b) => b.rows.length && b.v[metric] != null);
    const ticks = scale(active.map((b) => b.v[metric]));
    const y = (value) =>
      ((value - ticks[0]) * 100) / (ticks.at(-1) - ticks[0] || 1);
    const axis = ticks
      .map(
        (t) =>
          `<div class="an-line ${t === 0 ? "an-zero" : ""}" style="bottom:${y(t)}%"><span>${Math.abs(t) >= 10000 ? num(t / 1000) + "k" : num(t)}</span></div>`,
      )
      .join("");
    const unit = ["บาท", "บาท", "%", "%", "คะแนน", "%"][metric];
    const bars = series
      .map((b, i) => {
        const v = b.rows.length ? b.v[metric] : null;
        const large = i % [5, 2, 2, 2, 1, 1][period] === 0;
        const small = i % [12, 4, 3, 3, 2, 1][period] === 0;
        const title = `${b.label} · ${fmt(v, metric)} · ${b.rows.length} คู่`;
        const info =
          v == null
            ? ""
            : `<span class="an-bar ${v < 0 ? "an-loss" : v === 0 ? "an-flat" : ""}" style="bottom:${Math.min(y(v), y(0))}%;height:${Math.abs(y(v) - y(0))}%"></span>`;
        return `<button type="button" aria-label="${title}" class="an-column ${selection === b.key ? "chosen" : ""}" ${b.rows.length ? `onclick="MatchReports.show('${b.key}')"` : "disabled"}>${info}<span class="an-tick ${large ? "an-large" : ""} ${small ? "an-small" : ""}">${b.label}</span><span class="an-tip ${i >= series.length / 2 ? "an-tip-end" : ""}">${title}</span></button>`;
      })
      .join("");
    return `<div class="box an-chart">
      <div class="pad row between"><h2>${I("activity")}แนวโน้มราย${periods[period]}</h2>
      <select aria-label="ตัวชี้วัด" onchange="MatchReports.change('metric',this.value)">${opt(metrics, metric)}</select></div>
      ${
        active.length
          ? `<div class="an-unit">${unit}</div><div class="an-scroll"><div class="an-plot">${axis}${bars}</div></div>
      <div class="an-caption"><span><i class="dot"></i> ${metric === 0 || metric === 5 ? "บวก" : "มีข้อมูล"}</span>${metric === 0 || metric === 5 ? '<span><i class="dot down"></i> ลบ</span>' : ""}<span>เลือกแท่งเพื่อดูคู่ที่ลงบัญชี</span></div>`
          : '<div class="empty">ไม่มีคู่ที่วัดผลได้สำหรับตัวชี้วัดนี้</div>'
      }</div>`;
  }
  function comparison(values, n) {
    const diff = delta(values);
    return `<div class="box pad an-compare"><h2>${I("target")}คาดการณ์เทียบผลจริง</h2>
    ${[2, 3].map((i) => `<div class="an-readout"><div class="row between"><span>${i === 2 ? "โอกาสก่อนแข่ง" : "ความแม่นยำจริง"}</span><b>${fmt(values[i], i)}</b></div><div class="an-progress"><div style="width:${values[i] || 0}%;background:${i === 2 ? "#748ac9" : "var(--g)"}"></div></div></div>`).join("")}
    <div class="an-delta"><b>${diffText(diff)}</b> จุดเปอร์เซ็นต์ <small>ผลจริง − คาดการณ์</small></div>
    <p>วัดผลได้ ${values[6]} จาก ${n} คู่${values[6] < n ? " · ตัดคู่คืนทุนและคู่ที่ไม่ได้ยืนยันก่อนแข่งออก" : ""}</p>
    </div>`;
  }
  function groupedTable(sets) {
    const rows = sets
      .map((b) => {
        const v = b.v;
        return `<tr class="${selection === b.key ? "an-chosen" : ""}"><td>${b.rows.length ? btn(esc(b.label) + " " + I("chevron-right"), `MatchReports.show('${b.key}')`, "plain an-link") : esc(b.label)}${b.sub ? `<small>${esc(b.sub)}</small>` : ""}</td>
      <td>${v[6]} / ${b.rows.length}</td><td>${fmt(v[2], 2)}</td><td>${fmt(v[3], 3)}</td><td>${diffText(delta(v))}</td><td>${fmt(v[4], 4)}</td><td>${fmt(v[1], 1)}</td><td class="${tone(v[0])}">${signed(v[0])}</td><td>${fmt(v[5], 5)}</td></tr>`;
      })
      .join("");
    return `<div class="box"><div class="pad row between"><h2>${I("layers")}สรุปแยกตาม${groups[grouping]}</h2>${switcher(groups, grouping, "group")}</div>
    ${table(groups[grouping] + "|วัดผล / ทั้งหมด|คาดไว้|ผลจริง|ต่าง (จุด %)|มั่นใจ|ยอดเดิมพัน|กำไรสุทธิ|ROI", rows)}</div>`;
  }
  function drilldown(b) {
    if (!b || !b.rows.length) return "";
    const groupStats = `<div class="an-subtotals row"><span>ยอด ${cash(b.v[1])}</span><span>สุทธิ <b class="${tone(b.v[0])}">${signed(b.v[0])}</b></span><span>ROI ${fmt(b.v[5], 5)}</span><span>โอกาส ${fmt(b.v[2], 2)}</span><span>แม่นยำ ${fmt(b.v[3], 3)}</span><span>มั่นใจ ${fmt(b.v[4], 4)}</span></div>`;
    const count = Math.ceil(b.rows.length / 10);
    detailPage = Math.min(detailPage, count - 1);
    const offset = detailPage * 10;
    const rows = [...b.rows]
      .sort((a, b) => b.end - a.end)
      .slice(offset, offset + 10)
      .map((r) => {
        const valid =
          outcome(r) !== 0 && Number.isFinite(r.lock) && r.lock < r.t;
        return `<tr><td>${btn(esc(r.a + " vs " + r.b) + " " + I("chevron-right"), "detail(" + r.id + ")", "plain an-link")}<small>${esc(r.l)} · ${day(r.end)} ${hm(r.end)}</small></td>
      <td>${esc(pick(r))} @ ${r.o.toFixed(2)}</td><td>${r.p}% · ${conf[r.c]}</td><td>${r.x} : ${r.y}</td><td>${result(r)}<small>${valid ? "นับความแม่นยำ" : "ไม่นับความแม่นยำ"}</small></td><td>${cash(stake(r))}</td><td class="${tone(profit(r))}">${signed(profit(r))}</td></tr>`;
      })
      .join("");
    return `<div class="box" id="an-focus"><div class="pad row between"><h2>รายละเอียด · ${esc(b.label)} ${tag(b.rows.length + " คู่")}</h2>${btn("ปิด", "MatchReports.show(null)", "plain mini", "x")}</div>
    ${groupStats}
    ${table("คู่แข่งขัน / ลงบัญชี|ตัวเลือก|โอกาส / มั่นใจ|สกอร์|ผล|ยอด|สุทธิ", rows)}
    ${count > 1 ? `<div class="row between pad">${detailPage ? btn("ก่อนหน้า", `MatchReports.show('${b.key}',${detailPage - 1})`, "mini") : ""} หน้า ${detailPage + 1} / ${count} ${detailPage < count - 1 ? btn("ถัดไป", `MatchReports.show('${b.key}',${detailPage + 1})`, "mini") : ""}</div>` : ""}</div>`;
  }
  function view() {
    if (mode !== demo) reset();
    const eligible = closed().filter((r) => sportId === -1 || r.s === sportId);
    const leagues = [...new Set(eligible.map((r) => r.l))].sort((a, b) =>
      a.localeCompare(b, "th"),
    );
    if (!leagues.includes(league)) league = "";
    const series = buckets(eligible.filter((r) => !league || r.l === league));
    const low = series[0].lo,
      high = series.at(-1).hi;
    if (context !== String(low)) selection = null;
    context = String(low);
    const rows = series.flatMap((b) => b.rows);
    const head = controls(leagues, rangeText(low, high - 1));
    if (!rows.length) {
      return `<div class="an-area">${head}<div class="box an-empty"><h2>${I("chart-no-axes-combined")}ยังไม่มีผลในช่วงที่เลือก</h2>
        ${closed().length ? `<p>เปลี่ยนวันที่หรือเลือกดูช่วงที่มีผลล่าสุดจากทุกลีก</p>${btn("ดูผลล่าสุด", "MatchReports.change('latest')", "mini")}` : `<p>เมื่อบันทึกผลสุดท้ายในแผน รายงานจะคำนวณจากคู่ที่ลงบัญชีแล้ว</p>${btn("เปิดแผนประจำวัน", "go(0)", "mini")}`}</div></div>`;
    }
    const values = stats(rows),
      sets = groupBy(rows, series);
    return `<div class="an-area">${head}${summaries(values, rows.length)}
      <div class="an-charts">${chart(series)}${comparison(values, rows.length)}</div>
      ${drilldown(series.find((b) => b.key === selection))}
      ${groupedTable(sets)}
      ${drilldown(selection?.startsWith("g") ? sets.find((b) => b.key === selection) : null)}
      <details><summary>หลักการคำนวณ</summary><p>รายงานใช้เวลาที่ลงบัญชีครั้งแรก ความแม่นยำคือสัดส่วนคู่ที่ชนะหรือได้ครึ่งจากคู่ที่ยืนยันก่อนแข่งและไม่คืนทุน โอกาสและความมั่นใจเฉลี่ยใช้คู่ชุดเดียวกัน ความมั่นใจให้คะแนน 1 ถึง 5 จากต่ำมากถึงสูงมาก ยอดเดิมพันและผลสุทธิรวมทุกคู่ที่ลงบัญชีแล้ว ROI คำนวณจากผลสุทธิหารด้วยยอดเดิมพันเป็นเปอร์เซ็นต์</p></details>
    </div>`;
  }
  return { view, change, show, reset };
})();
function reports() {
  return MatchReports.view();
}
function resetAnalytics() {
  MatchReports.reset();
}
