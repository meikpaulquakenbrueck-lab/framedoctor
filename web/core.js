function split(line, sep) {
  const a = [];
  let s = "",
    quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (quoted && line[i + 1] === '"') {
        s += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === sep && !quoted) {
      a.push(s.trim());
      s = "";
    } else s += c;
  }
  a.push(s.trim());
  return a;
}
const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const number = (s) => (s?.trim() ? Number(s.replace(",", ".")) : NaN);
export function parse(text) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/);
  let sep,
    head,
    ms,
    idx = 0;
  for (; idx < Math.min(50, lines.length); idx++) {
    for (const delim of [";", ",", "\t"]) {
      const h = split(lines[idx], delim).map(key);
      const i = [
        "msbetweenpresents",
        "frametimems",
        "frametime",
        "msbetweenframes",
        "msbetweendisplaychange",
        "frametimesms",
        "frametimes",
      ]
        .map((k) => h.indexOf(k))
        .find((n) => n >= 0);
      if (i !== undefined) {
        sep = delim;
        head = h;
        ms = i;
        break;
      }
    }
    if (head) break;
  }
  if (!head)
    throw Error(
      "Eine Spalte FrameTime (ms) oder MsBetweenPresents wurde nicht gefunden.",
    );
  const ids = ["application", "processid", "swapchainaddress"]
    .map((k) => head.indexOf(k))
    .filter((n) => n >= 0);
  let skipped = 0;
  const groups = new Map();
  for (const line of lines.slice(idx + 1)) {
    if (!line.trim()) continue;
    const a = split(line, sep),
      v = number(a[ms]);
    if (!Number.isFinite(v) || v <= 0 || v > 3600000) {
      skipped++;
      continue;
    }
    const name =
      ids
        .map((i) => a[i]?.slice(0, 100))
        .filter(Boolean)
        .join(" · ") || "Aufnahme";
    if (!groups.has(name)) {
      if (groups.size >= 256)
        throw Error("Zu viele Prozesse. Exportiere nur das gewünschte Spiel.");
      groups.set(name, []);
    }
    groups.get(name).push(v);
  }
  if (!groups.size)
    throw Error("Keine gültigen positiven Framezeiten gefunden.");
  return {
    groups: [...groups].sort((a, b) => b[1].length - a[1].length),
    skipped,
  };
}
export function analyze(ms, goal, from = 0, to = Infinity) {
  if (!(goal > 0 && from >= 0 && to > from))
    throw Error("Bitte prüfe den Zeitbereich.");
  const budget = 1000 / goal;
  let time = 0,
    count = 0,
    slow = 0,
    over = 0,
    sum = 0;
  const values = [],
    top = [];
  for (let i = 0; i < ms.length; i++) {
    const d = ms[i],
      start = time / 1000;
    time += d;
    if (start < from || start >= to) continue;
    sum += d;
    values.push(d);
    count++;
    if (d > budget) over++;
    if (d >= 2 * budget) slow++;
    if (top.length < 10 || d > top.at(-1).d) {
      top.push({ id: i + 1, start, d });
      top.sort((a, b) => b.d - a.d);
      if (top.length > 10) top.pop();
    }
  }
  if (!count) throw Error("Der Zeitbereich enthält keine Frames.");
  const graph = [];
  const group = Math.max(1, Math.ceil(count / 800));
  for (let i = 0; i < count; i += group)
    graph.push(Math.max(...values.slice(i, i + group)));
  values.sort((a, b) => a - b);
  const worst = values.slice(-Math.ceil(count / 100));
  return {
    count,
    avg: (count * 1000) / sum,
    low: (1000 * worst.length) / worst.reduce((a, b) => a + b, 0),
    p99: values[Math.ceil(0.99 * count) - 1],
    over: (100 * over) / count,
    budget,
    slow,
    graph,
    top,
    duration: sum / 1000,
  };
}
