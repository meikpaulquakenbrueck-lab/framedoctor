import { $, on, say, fmt, chart, option, val, csv } from "./ui.js";
import { parse, analyze } from "./core.js";
let record, stats;
function clear() {
  stats = null;
  $("save").disabled = true;
  $("list").replaceChildren();
  for (const id of ["fps", "low", "p99", "late"]) $(id).textContent = "–";
  $("label").textContent = "Keine Messwerte";
  $("details").textContent = "";
  $("verdict").textContent =
    "Wähle eine gültige Aufnahme und einen Zeitbereich.";
  chart("trace", []);
}
function render() {
  if (!record) return;
  try {
    stats = analyze(
      record.groups[val("group")][1],
      val("goal"),
      val("from"),
      $("to").value === "" ? Infinity : val("to"),
    );
  } catch (e) {
    clear();
    say(e.message, true);
    return;
  }
  const { avg, low, p99, over, slow, count, budget, duration, graph, top } =
    stats;
  $("fps").textContent = fmt(avg);
  $("low").textContent = fmt(low);
  $("p99").textContent = fmt(p99, 2);
  $("late").textContent = fmt(over) + " %";
  $("budget").textContent = "Ziel " + fmt(budget, 2) + " ms";
  $("label").textContent = fmt(count, 0) + " Frames";
  chart("trace", graph, 0, budget);
  $("list").replaceChildren();
  for (const x of top) {
    const tr = document.createElement("tr");
    for (const v of [
      x.id,
      fmt(x.start, 3),
      fmt(x.d, 2) + " ms",
      fmt(x.d / budget, 2) + " ×",
    ]) {
      const td = document.createElement("td");
      td.textContent = v;
      tr.append(td);
    }
    $("list").append(tr);
  }
  $("verdict").textContent =
    slow +
    " Frames dauerten mindestens das Doppelte des Zielbudgets. " +
    (over > 20
      ? "Das Ziel wird oft verfehlt. Vergleiche dieselbe Szene mit niedrigeren Grafikdetails."
      : slow
        ? "Prüfe die Zeitpunkte in der Tabelle. Trenne Ladebildschirme vom eigentlichen Spiel."
        : "Die Aufnahme enthält keine Ausschläge über das doppelte Budget.");
  $("details").textContent =
    "1 % Low ergibt sich aus der mittleren Dauer des langsamsten Prozents. " +
    (count < 100 ? "Bei unter 100 Frames zählt nur das Maximum." : "");
  $("save").disabled = false;
  say(
    fmt(duration, 2) +
      " s ausgewertet · " +
      record.skipped +
      " ungültige Zeilen übersprungen. Die Kurve zeigt Spitzen je Framegruppe.",
  );
}
function reset() {
  $("from").value = 0;
  $("to").value = "";
  render();
}
function load(name, text) {
  record = parse(text);
  $("source").textContent = name;
  $("group").replaceChildren();
  record.groups.forEach(([n, a], i) =>
    option("group", String(i), n + " (" + a.length + ")"),
  );
  $("group").disabled = false;
  reset();
}
async function file(f) {
  if (!f) return;
  if (f.size > 64 * 1024 * 1024)
    throw Error("Maximal 64 MiB pro Messung. Kürze den CSV-Export.");
  load(f.name, await f.text());
}
on("file", (e) => file(e.target.files[0]), "change");
for (const id of ["goal", "from", "to"]) on(id, render, "change");
on("group", reset, "change");
on("reset", reset);
on("demo", () =>
  load(
    "Beispiel · synthetische Messung",
    "FrameTime\n" +
      Array.from({ length: 3600 }, (_, i) =>
        i % 713 === 0 ? 36 : 5.7 + Math.sin(i / 61) + 0.45 * Math.cos(i / 17),
      ).join("\n"),
  ),
);
on(
  "zone",
  (e) => {
    e.preventDefault();
    $("zone").classList.add("hover");
  },
  "dragover",
);
on("zone", () => $("zone").classList.remove("hover"), "dragleave");
on(
  "zone",
  (e) => {
    e.preventDefault();
    $("zone").classList.remove("hover");
    return file(e.dataTransfer.files[0]);
  },
  "drop",
);
on("save", () =>
  csv(
    [
      [
        "Quelle",
        "Prozess",
        "Ziel FPS",
        "Frames",
        "Ø FPS",
        "1% Low",
        "P99 ms",
        "Über Budget %",
        "Von s",
        "Bis s",
      ],
      [
        $("source").textContent,
        record.groups[val("group")][0],
        val("goal"),
        stats.count,
        stats.avg,
        stats.low,
        stats.p99,
        stats.over,
        val("from"),
        $("to").value,
      ],
      [],
      ["Frame", "Sekunde", "Dauer ms"],
      ...stats.top.map((x) => [x.id, x.start, x.d]),
    ],
    "FrameDoctor",
  ),
);
window.addEventListener("resize", () =>
  chart("trace", stats?.graph || [], 0, stats?.budget),
);
chart("trace", []);
say(
  "Dateien werden nur im Browser gelesen. Die Originaldatei bleibt unverändert.",
);
