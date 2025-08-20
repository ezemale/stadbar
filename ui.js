import { pad2, formatMsLong } from "./utils.js";

function sessionsForMonth(db, year, month) {
  // 0-11
  const ymStr = `${year}-${pad2(month + 1)}`;
  return db.sessions.filter((s) => s.date.startsWith(ymStr));
}

function sumByDay(sessions) {
  const m = new Map();
  for (const s of sessions) {
    if (!m.has(s.date)) m.set(s.date, { hang: 0, rest: 0 });
    const acc = m.get(s.date);
    if (s.type === "hang") acc.hang += s.durationMs;
    else acc.rest += s.durationMs;
  }
  return m;
}

export function rebuildMonth({ db, viewDate, els }) {
  const { monthLabel, daysGrid, monthHang, monthRest } = els;

  const y = viewDate.getFullYear();
  const m = viewDate.getMonth();
  monthLabel.textContent = viewDate.toLocaleString("es-AR", {
    month: "long",
    year: "numeric",
  });
  daysGrid.innerHTML = "";

  const first = new Date(y, m, 1);
  const startWeekday = (first.getDay() + 6) % 7; // lunes=0
  const daysInMonth = new Date(y, m + 1, 0).getDate();

  const all = sessionsForMonth(db, y, m);
  const byDay = sumByDay(all);

  let totH = 0,
    totR = 0;
  for (const s of all) {
    if (s.type === "hang") totH += s.durationMs;
    else totR += s.durationMs;
  }
  monthHang.textContent = formatMsLong(totH);
  monthRest.textContent = formatMsLong(totR);

  const maxHang = Math.max(1, ...Array.from(byDay.values()).map((v) => v.hang));

  // leading blanks
  for (let i = 0; i < startWeekday; i++) {
    const d = document.createElement("div");
    d.dataset.date = dateStr;
    d.addEventListener("click", () =>
      window.dispatchEvent(
        new CustomEvent("day:open", { detail: { date: dateStr } })
      )
    );

    d.className = "day disabled";
    daysGrid.appendChild(d);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const d = document.createElement("div");
    d.className = "day";
    const dateStr = `${y}-${pad2(m + 1)}-${pad2(day)}`;
    const sums = byDay.get(dateStr) || { hang: 0, rest: 0 };

    const n = document.createElement("div");
    n.className = "n";
    n.textContent = day;
    const tHang = document.createElement("div");
    tHang.className = "t";
    tHang.textContent = "C " + formatMsLong(sums.hang);
    const tRest = document.createElement("div");
    tRest.className = "t";
    tRest.textContent = "R " + formatMsLong(sums.rest);
    const meter = document.createElement("div");
    meter.className = "meter";
    const fill = document.createElement("div");
    fill.style.width = `${Math.min(100, (sums.hang / maxHang) * 100)}%`;
    meter.appendChild(fill);

    d.title = `Colgado: ${formatMsLong(sums.hang)}\nDescanso: ${formatMsLong(
      sums.rest
    )}`;
    d.appendChild(n);
    d.appendChild(tHang);
    d.appendChild(tRest);
    d.appendChild(meter);
    daysGrid.appendChild(d);
  }
}
