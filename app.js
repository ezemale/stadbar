import { formatMsShort, formatMsLong, uuid, todayYMD } from "./utils.js";
import { loadDB, saveDB, loadActive, saveActive } from "./storage.js";
import { rebuildMonth } from "./ui.js";
import { initVoice } from "./voice.js";

// ---------- Estado ----------
let db = loadDB();
let current = null; // {type:'hang'|'rest', startWallMs:number, startIso:string}
let rafId = null;
let viewDate = new Date();

// ---------- Elementos ----------
const els = {
  hangNow: document.getElementById("hangNow"),
  restNow: document.getElementById("restNow"),
  mainTime: document.getElementById("mainTime"),
  btnHang: document.getElementById("btnHang"),
  btnRest: document.getElementById("btnRest"),
  btnStop: document.getElementById("btnStop"),
  resumeNotice: document.getElementById("resumeNotice"),
  monthLabel: document.getElementById("monthLabel"),
  daysGrid: document.getElementById("daysGrid"),
  monthHang: document.getElementById("monthHang"),
  monthRest: document.getElementById("monthRest"),
  prevMonth: document.getElementById("prevMonth"),
  nextMonth: document.getElementById("nextMonth"),
  btnExport: document.getElementById("btnExport"),
  fileImport: document.getElementById("fileImport"),
  btnVoice: document.getElementById("btnVoice"),
  voiceStatus: document.getElementById("voiceStatus"),
};

// BEGIN totals-today
function getTotalsForDate(dateStr) {
  let hang = 0,
    rest = 0;
  for (const s of db.sessions) {
    if (s.date === dateStr) {
      if (s.type === "hang") hang += s.durationMs;
      else rest += s.durationMs;
    }
  }
  // Sumar la sesión en curso si es HOY
  if (current && dateStr === todayYMD()) {
    const ms = Date.now() - current.startWallMs;
    if (current.type === "hang") hang += ms;
    else rest += ms;
  }
  return { hang, rest };
}

function updateTodayTotals() {
  const { hang, rest } = getTotalsForDate(todayYMD());
  els.hangNow.textContent = formatMsLong(hang);
  els.restNow.textContent = formatMsLong(rest);
}
// END totals-today

// ---------- Controles de sesión ----------
function start(type) {
  if (current && current.type === type) {
    stop(); // toggle
    return;
  }
  if (current) stop(); // auto-stop el otro modo
  current = {
    type,
    startWallMs: Date.now(),
    startIso: new Date().toISOString(),
  };
  saveActive(current);
  tick();
  updateButtons();
}

function stop() {
  if (!current) return;
  const endWall = Date.now();
  const durationMs = Math.max(0, endWall - current.startWallMs);
  const session = {
    id: uuid(),
    date: current.startIso.slice(0, 10),
    start: current.startIso,
    end: new Date().toISOString(),
    durationMs,
    type: current.type,
  };
  db.sessions.push(session);
  saveDB(db);

  current = null;
  saveActive(null);
  cancelAnimationFrame(rafId);
  rafId = null;
  els.mainTime.textContent = "00:00.0";
  updateTodayTotals();
  rebuildMonth({ db, viewDate, els });
  updateButtons();
}

function tick() {
  if (!current) {
    cancelAnimationFrame(rafId);
    rafId = null;
    return;
  }
  const ms = Date.now() - current.startWallMs;
  els.mainTime.textContent = formatMsShort(ms);
  updateTodayTotals(); // mostrar totales de HOY en tiempo rea
  rafId = requestAnimationFrame(tick);
}

function updateButtons() {
  const running = !!current;
  els.btnStop.disabled = !running;
  if (current?.type === "hang") {
    els.btnHang.textContent = "Parar Colgado (␣)";
    els.btnHang.classList.add("danger");
    els.btnHang.classList.remove("primary");
    els.btnRest.textContent = "Start Descanso (D)";
  } else if (current?.type === "rest") {
    els.btnRest.textContent = "Parar Descanso (D)";
    els.btnHang.textContent = "Start Colgado (␣)";
    els.btnHang.classList.remove("danger");
    els.btnHang.classList.add("primary");
  } else {
    els.btnHang.textContent = "Start Colgado (␣)";
    els.btnHang.classList.add("primary");
    els.btnHang.classList.remove("danger");
    els.btnRest.textContent = "Start Descanso (D)";
  }
  // --- Voz ---
  const voice = initVoice({
    onCommand: (cmd) => {
      switch (cmd) {
        case "start-hang":
          start("hang");
          break;
        case "start-rest":
          start("rest");
          break;
        case "stop":
          stop();
          break;
        case "next-month":
          viewDate.setMonth(viewDate.getMonth() + 1);
          rebuildMonth({ db, viewDate, els });
          break;
        case "prev-month":
          viewDate.setMonth(viewDate.getMonth() - 1);
          rebuildMonth({ db, viewDate, els });
          break;
      }
    },
  });

  // Botón de mic
  if (els.btnVoice) {
    els.btnVoice.addEventListener("click", () => {
      if (!voice.supported) {
        alert(
          "Tu navegador no soporta reconocimiento de voz. Probá Chrome/Edge."
        );
        return;
      }
      if (voice.enabled) {
        voice.disable();
        els.voiceStatus.textContent = "OFF";
        els.btnVoice.textContent = "🎤 Activar Voz";
      } else {
        voice.enable();
        els.voiceStatus.textContent = "ON";
        els.btnVoice.textContent = "🎤 Desactivar Voz";
      }
    });
  }
}

// ---------- Export / Import ----------
els.btnExport.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(db, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hangtimer-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
});

els.fileImport.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.sessions)) throw new Error("formato inválido");
    db = { version: 1, sessions: data.sessions, settings: data.settings || {} };
    saveDB(db);
    rebuildMonth({ db, viewDate, els });
    updateTodayTotals();
    alert("Importación OK");
  } catch (err) {
    alert("No se pudo importar: " + err.message);
  } finally {
    e.target.value = "";
  }
});

// ---------- Eventos UI ----------
els.btnHang.addEventListener("click", () => start("hang"));
els.btnRest.addEventListener("click", () => start("rest"));
els.btnStop.addEventListener("click", stop);

document.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    start("hang");
  }
  if (e.key?.toLowerCase() === "d") {
    e.preventDefault();
    start("rest");
  }
  if (e.key === "Escape") {
    e.preventDefault();
    stop();
  }
});

els.prevMonth.addEventListener("click", () => {
  viewDate.setMonth(viewDate.getMonth() - 1);
  rebuildMonth({ db, viewDate, els });
});
els.nextMonth.addEventListener("click", () => {
  viewDate.setMonth(viewDate.getMonth() + 1);
  rebuildMonth({ db, viewDate, els });
});

// ---------- Recuperar sesión activa ----------
const active = loadActive();
if (active) {
  els.resumeNotice.style.display = "";
  current = {
    type: active.type,
    startWallMs:
      Date.now() -
      Math.max(0, Date.now() - new Date(active.startIso).getTime()),
    startIso: active.startIso,
  };
  tick();
}

// ---------- Inicializar ----------
rebuildMonth({ db, viewDate, els });
updateButtons();
updateTodayTotals();

// ---------- Voz (stub, sin activar aún) ----------
const voice = initVoice({
  onCommand: (cmd) => {
    // En fase 2: mapear comandos a start/stop/mes siguiente, etc.
  },
});
// ===== Day Detail modal =====
function sessionsOnDate(dateStr) {
  return db.sessions
    .filter((s) => s.date === dateStr)
    .sort((a, b) => a.start.localeCompare(b.start));
}

function openDayModal(dateStr) {
  const modal = document.getElementById("dayModal");
  const title = document.getElementById("dayTitle");
  const list = document.getElementById("dayList");
  const btnDelLast = document.getElementById("btnDeleteLast");
  const btnExportDay = document.getElementById("btnExportDay");
  const btnClose = document.getElementById("dayClose");
  const backdrop = document.getElementById("dayBackdrop");

  title.textContent = new Date(dateStr + "T00:00:00").toLocaleDateString(
    "es-AR",
    {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    }
  );

  function renderList() {
    const items = sessionsOnDate(dateStr);
    if (!items.length) {
      list.innerHTML =
        '<div class="notice">Sin sesiones registradas en este día.</div>';
      btnDelLast.disabled = true;
      btnExportDay.disabled = true;
      return;
    }
    btnDelLast.disabled = false;
    btnExportDay.disabled = false;
    list.innerHTML = items
      .map(
        (s) => `
      <div class="row">
        <div class="tag ${s.type === "hang" ? "tag-hang" : "tag-rest"}">${
          s.type === "hang" ? "Colgado" : "Descanso"
        }</div>
        <div class="time">${new Date(
          s.start
        ).toLocaleTimeString()} — ${new Date(s.end).toLocaleTimeString()}</div>
        <div class="dur">${formatMsLong(s.durationMs)}</div>
        <button class="mini danger" data-id="${s.id}">Borrar</button>
      </div>
    `
      )
      .join("");

    list.querySelectorAll("button[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        db.sessions = db.sessions.filter((x) => x.id !== id);
        saveDB(db);
        rebuildMonth({ db, viewDate, els });
        if (typeof updateTodayTotals === "function") updateTodayTotals();
        renderList();
      });
    });
  }

  btnDelLast.onclick = () => {
    const items = sessionsOnDate(dateStr);
    if (!items.length) return;
    const last = items[items.length - 1];
    db.sessions = db.sessions.filter((x) => x.id !== last.id);
    saveDB(db);
    rebuildMonth({ db, viewDate, els });
    if (typeof updateTodayTotals === "function") updateTodayTotals();
    renderList();
  };

  btnExportDay.onclick = () => {
    const items = sessionsOnDate(dateStr);
    const blob = new Blob([JSON.stringify(items, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hangtimer-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 400);
  };

  function close() {
    modal.classList.add("hidden");
    btnDelLast.onclick = null;
    btnExportDay.onclick = null;
    btnClose.onclick = null;
    backdrop.onclick = null;
  }

  btnClose.onclick = close;
  backdrop.onclick = close;
  modal.classList.remove("hidden");

  renderList();
}

window.addEventListener("day:open", (e) => openDayModal(e.detail.date));
