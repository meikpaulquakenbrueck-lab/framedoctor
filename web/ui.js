export const $ = (id) => document.getElementById(id);
export function say(text, problem = false) {
  const bar = $("feedback");
  bar.textContent = text;
  bar.classList.toggle("error", problem);
}
export function on(id, fn, ev = "click") {
  $(id).addEventListener(ev, async (e) => {
    try {
      await fn(e);
    } catch (error) {
      say(error.message || String(error), true);
    }
  });
}
export async function api(route, body = {}) {
  const r = await fetch("api/" + route, {
    method: "POST",
    headers: { "X-Local-Client": "1", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const val = await r
    .json()
    .catch(() => ({ error: "Die lokale App ist nicht mehr erreichbar." }));
  if (!r.ok || val?.error) throw Error(val.error || "Anfrage fehlgeschlagen.");
  return val;
}
export function val(id) {
  return Number($(id).value);
}
export function fmt(v, places = 1) {
  return Number.isFinite(v)
    ? v.toLocaleString("de-DE", {
        minimumFractionDigits: places,
        maximumFractionDigits: places,
      })
    : "–";
}
export function download(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export function csv(rows, name) {
  const quote = (v) => {
    let s = String(v ?? "");
    if (typeof v === "string" && /^[\s]*[=@+\-]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  download(
    new Blob(
      ["\uFEFF" + rows.map((row) => row.map(quote).join(";")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    ),
    name + ".csv",
  );
}
export function option(target, value, label) {
  const el = document.createElement("option");
  el.value = value;
  el.textContent = label;
  $(target).append(el);
}
export function slider(id, tick) {
  const input = $(id);
  function update() {
    const pct =
      ((Number(input.value) - Number(input.min)) /
        (Number(input.max) - Number(input.min))) *
      100;
    input.style.setProperty("--pos", pct + "%");
    $(id + "Out").textContent =
      fmt(+input.value, Number(input.step) % 1 === 0 ? 0 : 1) +
      (input.dataset.unit || "");
    if (tick) tick();
  }
  input.addEventListener("input", update);
  update();
  return update;
}
export const color = getComputedStyle(document.documentElement)
  .getPropertyValue("--accent")
  .trim();
export function surface(id) {
  const c = $(id);
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const w = c.clientWidth,
    h = c.clientHeight;
  if (!w || !h) return null;
  if (c.width !== Math.round(w * ratio) || c.height !== Math.round(h * ratio)) {
    c.width = Math.round(w * ratio);
    c.height = Math.round(h * ratio);
  }
  const g = c.getContext("2d");
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}
export function chart(id, values, max = 0, threshold = 0) {
  const s = surface(id);
  if (!s) return;
  const { g, w, h } = s;
  const top = 17,
    base = h - 21,
    full = base - top;
  let peak = 0;
  for (const x of values) if (Number.isFinite(x)) peak = Math.max(peak, x);
  const cap = max || Math.max(1, Math.ceil(Math.max(peak, threshold) * 1.12));
  g.lineWidth = 1;
  g.font = "11px Consolas, monospace";
  g.textBaseline = "middle";
  for (let i = 0; i < 5; i++) {
    const y = top + (full * i) / 4;
    g.fillStyle = "#92a2b3";
    g.fillText(fmt(cap * (1 - i / 4), cap < 8 ? 1 : 0), 2, y);
    g.strokeStyle = "#25313e";
    g.beginPath();
    g.moveTo(44, y);
    g.lineTo(w - 4, y);
    g.stroke();
  }
  if (threshold > 0) {
    g.setLineDash([5, 4]);
    g.strokeStyle = "#f9b176";
    g.beginPath();
    g.moveTo(44, base - (full * threshold) / cap);
    g.lineTo(w - 4, base - (full * threshold) / cap);
    g.stroke();
    g.setLineDash([]);
  }
  if (!values.length) {
    g.fillStyle = "#92a2b3";
    g.textAlign = "center";
    g.fillText("Warte auf Messwerte", w / 2 + 18, h / 2 - 13);
    g.textAlign = "start";
    return;
  }
  const gradient = g.createLinearGradient(0, 0, 0, base);
  gradient.addColorStop(0, color + "64");
  gradient.addColorStop(1, color + "04");
  const step = (w - 50) / Math.max(values.length - 1, 1);
  let begin = -1,
    last = 0;
  const end = () => {
    if (begin < 0) return;
    g.strokeStyle = color;
    g.lineWidth = 1.7;
    g.stroke();
    g.lineTo(last, base);
    g.lineTo(begin, base);
    g.closePath();
    g.fillStyle = gradient;
    g.fill();
    begin = -1;
  };
  values.forEach((v, i) => {
    const x = 44 + step * i;
    if (!Number.isFinite(v)) {
      end();
      g.fillStyle = "#ff9475";
      g.fillRect(x - 1, base - 3, 3, 6);
      return;
    }
    const y = base - (full * v) / cap;
    if (begin < 0) {
      begin = x;
      g.beginPath();
      g.moveTo(x, y);
    } else g.lineTo(x, y);
    last = x;
    if (values.length < 65) {
      g.fillStyle = color;
      g.fillRect(x - 1.6, y - 1.6, 3.2, 3.2);
    }
  });
  end();
}
const keep = setInterval(
  () =>
    api("alive").catch(() => {
      clearInterval(keep);
      $("state").textContent = "Getrennt";
      say(
        "App beendet oder Verbindung unterbrochen. Starte die EXE erneut.",
        true,
      );
    }),
  20000,
);
on("quit", async () => {
  if (!confirm("Diese App beenden?")) return;
  clearInterval(keep);
  window.dispatchEvent(new Event("cleanup"));
  await api("quit");
  document.body.replaceChildren();
  const info = document.createElement("h2");
  info.textContent = "App beendet. Du kannst diesen Tab schließen.";
  info.style.margin = "10vh 8vw";
  document.body.append(info);
});
