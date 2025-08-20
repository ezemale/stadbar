export const pad2 = (n) => String(n).padStart(2, "0");

export const formatMsShort = (ms) => {
  const sign = ms < 0 ? "-" : "";
  ms = Math.abs(ms);
  const tenths = Math.floor((ms % 1000) / 100);
  const s = Math.floor(ms / 1000) % 60;
  const m = Math.floor(ms / 60000);
  return `${sign}${pad2(m)}:${pad2(s)}.${tenths}`;
};

export const formatMsLong = (ms) => {
  const sign = ms < 0 ? "-" : "";
  ms = Math.abs(ms);
  const s = Math.floor(ms / 1000) % 60;
  const m = Math.floor(ms / 60000) % 60;
  const h = Math.floor(ms / 3600000);
  return `${sign}${pad2(h)}:${pad2(m)}:${pad2(s)}`;
};

export const todayYMD = () => new Date().toISOString().slice(0, 10);
export const ymd = (d) => d.toISOString().slice(0, 10);
export const ym = (d) => d.toISOString().slice(0, 7);

export const uuid = () =>
  crypto.randomUUID
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0,
          v = c == "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
