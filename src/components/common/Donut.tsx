import { cn } from "@/lib/utils";

export interface DonutSegment {
  label: string;
  value: number;
}

// Static class lists so the stylesheet keeps them.
const STROKES = ["stroke-chart-1", "stroke-chart-2", "stroke-chart-3", "stroke-chart-4", "stroke-chart-5", "stroke-chart-6", "stroke-chart-7"];
const FILLS = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5", "bg-chart-6", "bg-chart-7"];
const R = 15.915; // circumference of 100, so a segment's length equals its percentage

export function Donut({ segments, centerLabel }: { segments: DonutSegment[]; centerLabel: string }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  let offset = 25; // start at 12 o'clock
  const arcs = segments.map((segment, index) => {
    const share = total > 0 ? (segment.value / total) * 100 : 0;
    const arc = { ...segment, share, dashOffset: offset, index };
    offset -= share;
    return arc;
  });

  return (
    <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
      <div className="relative mx-auto h-36 w-36">
        <svg viewBox="0 0 42 42" className="h-full w-full" role="img" aria-label={`Distribuição de ${total} produtos por estágio`}>
          <circle cx="21" cy="21" r={R} fill="none" strokeWidth="5" className="stroke-muted" />
          {arcs.filter((arc) => arc.share > 0).map((arc) => (
            <circle key={arc.label} cx="21" cy="21" r={R} fill="none" strokeWidth="5" strokeDasharray={`${arc.share} ${100 - arc.share}`} strokeDashoffset={arc.dashOffset} className={STROKES[arc.index % STROKES.length]} />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tabular-nums">{total}</span>
          <span className="text-[11px] text-muted-foreground">{centerLabel}</span>
        </div>
      </div>
      <ul className="space-y-1.5 text-[13px]">
        {arcs.map((arc) => (
          <li key={arc.label} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
            <span className={cn("h-2.5 w-2.5 rounded-sm", FILLS[arc.index % FILLS.length])} aria-hidden="true" />
            <span className="truncate">{arc.label}</span>
            <span className="tabular-nums text-muted-foreground">{arc.value} · {Math.round(arc.share)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
