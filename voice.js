// voice.js — Web Speech API (es-AR). Seguro y sin romper el resto.
export function initVoice({ onCommand }) {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const supported = !!SpeechRec;

  let rec = null;
  let enabled = false;

  function parseCommand(text) {
    const t = text.toLowerCase().trim();

    // Navegación de meses
    if (
      t.includes("mes") &&
      (t.includes("siguiente") || t.includes("adelante"))
    )
      return "next-month";
    if (
      t.includes("mes") &&
      (t.includes("anterior") || t.includes("atrás") || t.includes("atras"))
    )
      return "prev-month";

    // Modos
    if (t.includes("descanso") || t.includes("rest")) return "start-rest";

    // Stop/guardar
    if (
      t.includes("parar") ||
      t.includes("pausar") ||
      t.includes("detener") ||
      t.includes("stop") ||
      t.includes("guardar")
    )
      return "stop";

    // Start colgado
    if (
      t.includes("iniciar") ||
      t.includes("empezar") ||
      t.includes("colgado") ||
      t.includes("start")
    )
      return "start-hang";

    return null;
  }

  function startRec() {
    if (!supported || enabled) return;
    rec = new SpeechRec();
    rec.lang = "es-AR"; // Cambiá a 'es-ES' si preferís
    rec.continuous = true;
    rec.interimResults = false;

    rec.onresult = (e) => {
      const idx = e.resultIndex;
      const transcript = e.results[idx][0].transcript;
      const cmd = parseCommand(transcript);
      if (cmd) onCommand(cmd);
    };

    rec.onend = () => {
      // Si sigue habilitado, reintenta para escucha continua
      if (enabled) {
        try {
          rec.start();
        } catch {}
      }
    };

    try {
      rec.start();
      enabled = true;
    } catch {}
  }

  function stopRec() {
    if (!supported || !enabled) return;
    try {
      rec.stop();
    } catch {}
    enabled = false;
  }

  return {
    supported,
    enable: startRec,
    disable: stopRec,
    get enabled() {
      return enabled;
    },
  };
}
