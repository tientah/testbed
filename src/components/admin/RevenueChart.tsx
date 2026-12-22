/** Biểu đồ cột doanh thu (SVG thuần, render ở server). */
import { formatVND } from "@/lib/format";

type Point = { key: string; label: string; revenue: number; orders: number };

const compact = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tỷ` : n >= 1e6 ? `${(n / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr` : n.toLocaleString("vi-VN");

export function RevenueChart({ data }: { data: Point[] }) {
  const W = 800;
  const H = 240;
  const pad = { l: 56, r: 8, t: 12, b: 28 };
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const nice = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / nice) * nice;
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const bw = iw / Math.max(1, data.length);
  const labelEvery = Math.ceil(data.length / 12);
  const total = data.reduce((s, d) => s + d.revenue, 0);
  const orders = data.reduce((s, d) => s + d.orders, 0);

  return (
    <figure>
      <figcaption className="mb-2 text-sm text-muted-foreground">
        Tổng: <strong className="text-foreground">{formatVND(total)}</strong> · {orders} đơn hoàn thành
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Biểu đồ doanh thu, tổng ${formatVND(total)}`}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const y = pad.t + ih * (1 - f);
          return (
            <g key={f}>
              <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} className="stroke-border" strokeDasharray={f ? "3 3" : undefined} />
              <text x={pad.l - 6} y={y + 4} textAnchor="end" className="fill-muted-foreground text-[11px]">{compact(top * f)}</text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = (Math.max(0, d.revenue) / top) * ih;
          const x = pad.l + i * bw;
          return (
            <g key={d.key}>
              <rect x={x + bw * 0.15} y={pad.t + ih - h} width={Math.max(1, bw * 0.7)} height={h} rx={2} className="fill-primary">
                <title>{`${d.label}: ${formatVND(d.revenue)} · ${d.orders} đơn`}</title>
              </rect>
              {i % labelEvery === 0 && (
                <text x={x + bw / 2} y={H - 8} textAnchor="middle" className="fill-muted-foreground text-[11px]">{d.label}</text>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
