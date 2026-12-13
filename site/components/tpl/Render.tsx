import type { Template } from "@/lib/tpl";
import { Widget, type Ctx } from "./Widgets";

export function TemplateView({ t, ctx }: { t: Template; ctx: Ctx }) {
  return (
    <div className={`x-tpl x-th-${t.theme}`} data-tpl={t.id}>
      {t.rows.map((row, ri) => (
        <div key={ri} className="x-row" style={{ ["--cols" as string]: row.cols.map((c) => c.span + "fr").join(" ") }}>
          {row.cols.map((c, ci) => <div key={ci} className="x-col">{c.items.map((it, ii) => <Widget key={ii} i={it} ctx={ctx} />)}</div>)}
        </div>
      ))}
    </div>
  );
}
