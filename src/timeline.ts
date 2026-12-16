import "./styles.css";
import { loadData } from "./lib/data.ts";
import { externalLink, h } from "./lib/dom.ts";
import { formatISODate } from "./lib/format.ts";
import { buildPoster, describeResolved, paintPoster } from "./lib/poster.ts";
import { resolveMonth } from "./lib/resolve.ts";
import type { Milestone, ScenarioName } from "./lib/types.ts";

const KIND_LABEL = {
  snapshot: "Snapshot",
  measurement: "Measurement",
  context: "Context",
} as const;

const data = loadData();
const list = document.querySelector("#timeline");
const note = document.querySelector("#timeline-error");

if (!data.ok) {
  note?.replaceChildren(h("p", {}, [data.errors.join(" ")]));
} else if (list) {
  const scenario: ScenarioName = "central";
  list.replaceChildren(
    ...data.milestones.map((point) => renderPoint(point, data, scenario)),
  );
}

function renderPoint(
  point: Milestone,
  loaded: Extract<ReturnType<typeof loadData>, { ok: true }>,
  scenario: ScenarioName,
): HTMLLIElement {
  const item = h("li", { class: `kind-${point.kind}` });
  const when = point.dateLabel ?? (point.date ? formatISODate(point.date) : "");
  const time = h("time", {}, [when]);
  if (point.date) time.setAttribute("datetime", point.date);
  const rail = h("div", { class: "rail", "aria-hidden": "true" }, [h("span", { class: "pip" })]);
  const body = h("div", { class: "event-body" });
  body.append(
    h("p", { class: "kind" }, [KIND_LABEL[point.kind]]),
    time,
    h("h2", {}, [point.title]),
    h("p", {}, [point.body]),
  );
  if (point.kind === "snapshot" && point.monthId) {
    const month = loaded.monthsFile.months.find((entry) => entry.id === point.monthId);
    if (month) {
      const resolved = resolveMonth(month, scenario, loaded.monthsFile.dotTotal);
      const poster = buildPoster(false);
      paintPoster(poster, resolved, loaded.monthsFile.categories, describeResolved(resolved, loaded.monthsFile.categories));
      poster.root.classList.add("poster-snapshot");
      body.append(poster.root);
    }
  }
  const sources = h("p", { class: "event-sources" });
  point.sourceIds.forEach((id, index) => {
    const source = loaded.sourcesById.get(id);
    if (!source) return;
    if (index > 0) sources.append(document.createTextNode(" · "));
    sources.append(externalLink(source.url, source.title));
  });
  body.append(sources);
  item.append(rail, body);
  return item;
}
