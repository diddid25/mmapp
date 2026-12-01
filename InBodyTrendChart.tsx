import { useMemo, useState } from 'react';
import { ThemeMode } from '../types/app';
import { InBodyRecord } from '../types/member';

type MetricKey = 'weight' | 'muscleMass' | 'bodyFat';

interface InBodyTrendChartProps {
  records: InBodyRecord[]; // Sorted newest first
  theme: ThemeMode;
}

interface MetricConfig {
  key: MetricKey;
  label: string;
  tabLabel: string;
  unit: string;
  favorableDirection: 'up' | 'down';
  strokeLight: string;
  strokeDark: string;
  fillLight: string;
  fillDark: string;
}

const METRIC_CONFIGS: MetricConfig[] = [
  {
    key: 'weight',
    label: '체중',
    tabLabel: '체중 (kg)',
    unit: 'kg',
    favorableDirection: 'down',
    strokeLight: '#65A30D',
    strokeDark: '#B8FF2A',
    fillLight: '#84CC16',
    fillDark: '#B8FF2A',
  },
  {
    key: 'muscleMass',
    label: '골격근량',
    tabLabel: '골격근량 (kg)',
    unit: 'kg',
    favorableDirection: 'up',
    strokeLight: '#059669',
    strokeDark: '#34D399',
    fillLight: '#10B981',
    fillDark: '#34D399',
  },
  {
    key: 'bodyFat',
    label: '체지방률',
    tabLabel: '체지방률 (%)',
    unit: '%',
    favorableDirection: 'down',
    strokeLight: '#0284C7',
    strokeDark: '#38BDF8',
    fillLight: '#0EA5E9',
    fillDark: '#38BDF8',
  },
];

function formatShortAxisDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[1]}/${parts[2]}`;
}

export function InBodyTrendChart({ records, theme }: InBodyTrendChartProps) {
  const [activeMetric, setActiveMetric] = useState<MetricKey>('weight');
  const [focusedRecordId, setFocusedRecordId] = useState<string | null>(null);

  // Order chronologically: oldest (left) -> newest (right)
  const chronologicalRecords = useMemo(() => [...records].reverse(), [records]);

  const config =
    METRIC_CONFIGS.find((item) => item.key === activeMetric) ?? METRIC_CONFIGS[0];

  const strokeColor = theme === 'dark' ? config.strokeDark : config.strokeLight;
  const fillColor = theme === 'dark' ? config.fillDark : config.fillLight;
  const gridColor = theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(24,24,27,0.08)';
  const axisLabelColor = theme === 'dark' ? '#A1A1AA' : '#71717A';
  const pointTextColor = theme === 'dark' ? '#F4F4F5' : '#18181B';
  const pointCenterBg = theme === 'dark' ? '#141518' : '#FFFFFF';

  const latestRecord = chronologicalRecords[chronologicalRecords.length - 1] ?? null;
  const previousRecord =
    chronologicalRecords.length >= 2
      ? chronologicalRecords[chronologicalRecords.length - 2]
      : null;
  const firstRecord = chronologicalRecords[0] ?? null;

  const deltaSummary = useMemo(() => {
    if (!latestRecord || !previousRecord) {
      return {
        text: '첫 측정 기록',
        tone: 'neutral' as const,
      };
    }
    const diff = Number(
      (latestRecord[activeMetric] - previousRecord[activeMetric]).toFixed(1),
    );
    if (diff === 0) {
      return {
        text: '지난 측정 대비 변동 없음',
        tone: 'neutral' as const,
      };
    }

    const isPositiveDelta = diff > 0;
    const arrow = isPositiveDelta ? '▲' : '▼';
    const sign = isPositiveDelta ? '+' : '';
    const isFavorable =
      (config.favorableDirection === 'down' && diff < 0) ||
      (config.favorableDirection === 'up' && diff > 0);

    return {
      text: `지난 측정 대비 ${sign}${diff}${config.unit} ${arrow}`,
      tone: isFavorable ? ('positive' as const) : ('caution' as const),
    };
  }, [latestRecord, previousRecord, activeMetric, config]);

  const firstVsLatestText = useMemo(() => {
    if (!latestRecord || !firstRecord || chronologicalRecords.length < 3) {
      return null;
    }
    const totalDiff = Number(
      (latestRecord[activeMetric] - firstRecord[activeMetric]).toFixed(1),
    );
    if (totalDiff === 0) return '첫 측정 대비 변동 없음';
    const sign = totalDiff > 0 ? '+' : '';
    return `첫 측정(${formatShortAxisDate(firstRecord.date)}) 대비 ${sign}${totalDiff}${config.unit}`;
  }, [
    latestRecord,
    firstRecord,
    chronologicalRecords.length,
    activeMetric,
    config.unit,
  ]);

  // SVG layout dimensions
  const count = chronologicalRecords.length;
  const chartWidth = Math.max(520, count > 6 ? count * 84 : 520);
  const chartHeight = 224;
  const padLeft = 46;
  const padRight = 32;
  const padTop = 38;
  const padBottom = 34;
  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;

  const { yMin, yMax, yTicks, points } = useMemo(() => {
    if (count === 0) {
      return { yMin: 0, yMax: 100, yTicks: [0, 50, 100], points: [] };
    }

    const values = chronologicalRecords.map((r) => r[activeMetric]);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const span = rawMax - rawMin;

    let minVal: number;
    let maxVal: number;
    if (span < 0.2) {
      minVal = Number((rawMin - 2).toFixed(1));
      maxVal = Number((rawMax + 2).toFixed(1));
    } else {
      const padding = span * 0.28;
      minVal = Number((rawMin - padding).toFixed(1));
      maxVal = Number((rawMax + padding).toFixed(1));
    }

    const safeRange = Math.max(0.5, maxVal - minVal);
    const ticks = [0, 1, 2, 3].map((step) =>
      Number((minVal + (safeRange * step) / 3).toFixed(1)),
    );

    const computedPoints = chronologicalRecords.map((rec, idx) => {
      const val = rec[activeMetric];
      const x =
        count === 1
          ? padLeft + plotWidth / 2
          : padLeft + (idx / (count - 1)) * plotWidth;
      const normalizedY = (val - minVal) / safeRange;
      const y = padTop + plotHeight - normalizedY * plotHeight;
      return {
        record: rec,
        value: val,
        x,
        y,
        shortDate: formatShortAxisDate(rec.date),
        isLatest: idx === count - 1,
      };
    });

    return { yMin: minVal, yMax: maxVal, yTicks: ticks, points: computedPoints };
  }, [chronologicalRecords, activeMetric, count, plotWidth, plotHeight]);

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath = useMemo(() => {
    if (points.length < 2) return '';
    const baselineY = padTop + plotHeight;
    const first = points[0];
    const last = points[points.length - 1];
    const lineSegments = points.map((p) => `L ${p.x} ${p.y}`).join(' ');
    return `M ${first.x} ${baselineY} ${lineSegments} L ${last.x} ${baselineY} Z`;
  }, [points, plotHeight]);

  const activePoint =
    points.find((p) => p.record.id === focusedRecordId) ??
    points[points.length - 1] ??
    null;

  const gradientId = `inbody-area-${activeMetric}-${theme}`;

  if (count === 0) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#141518] p-4 sm:p-5 space-y-4">
      {/* Top Row: Pill Metric Filter Tabs + Delta Summary Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="인바디 지표 선택"
          className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-zinc-200/75 dark:bg-[#1E2025] border border-zinc-200 dark:border-zinc-800 self-start"
        >
          {METRIC_CONFIGS.map((tab) => {
            const isActive = tab.key === activeMetric;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveMetric(tab.key)}
                className={`min-h-[34px] px-3 sm:px-3.5 py-1 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16] ${
                  isActive
                    ? 'bg-zinc-900 dark:bg-[#B8FF2A] text-white dark:text-[#111315] shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {tab.tabLabel}
              </button>
            );
          })}
        </div>

        {/* Delta Badge */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold tabular-nums border ${
              deltaSummary.tone === 'positive'
                ? 'bg-[#ECFCCB] dark:bg-[#1E2B14] text-[#3F6212] dark:text-[#B8FF2A] border-[#BEF264] dark:border-[#4D7C0F]'
                : deltaSummary.tone === 'caution'
                  ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/70'
                  : 'bg-white dark:bg-[#1B1D22] text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
            }`}
          >
            {deltaSummary.text}
          </span>
        </div>
      </div>

      {/* Line Chart Area */}
      <div className="overflow-x-auto pb-1 -mx-1 px-1">
        <div style={{ minWidth: count > 6 ? `${chartWidth}px` : '100%' }}>
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-auto overflow-visible select-none"
            role="img"
            aria-label={`${config.label} 변화 추이 꺾은선 그래프`}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={fillColor} stopOpacity="0.22" />
                <stop offset="100%" stopColor={fillColor} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines & Y-Axis Labels */}
            {yTicks.map((tick) => {
              const safeRange = Math.max(0.5, yMax - yMin);
              const normalized = (tick - yMin) / safeRange;
              const y = padTop + plotHeight - normalized * plotHeight;
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={chartWidth - padRight}
                    y2={y}
                    stroke={gridColor}
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fill={axisLabelColor}
                    fontSize="10.5"
                    className="font-mono tabular-nums"
                  >
                    {tick.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* Area Fill under Line */}
            {points.length >= 2 && (
              <path
                d={areaPath}
                fill={`url(#${gradientId})`}
                className="transition-opacity duration-300"
              />
            )}

            {/* Connecting Trend Line */}
            {points.length >= 2 && (
              <polyline
                fill="none"
                stroke={strokeColor}
                strokeWidth="2.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polylinePoints}
                className="transition-all duration-300"
              />
            )}

            {/* Data Points, Exact Value Labels & X-Axis Dates */}
            {points.map((pt) => {
              const isFocused = activePoint?.record.id === pt.record.id;
              return (
                <g
                  key={pt.record.id}
                  onMouseEnter={() => setFocusedRecordId(pt.record.id)}
                  onMouseLeave={() => setFocusedRecordId(null)}
                  onClick={() =>
                    setFocusedRecordId((prev) =>
                      prev === pt.record.id ? null : pt.record.id,
                    )
                  }
                  className="cursor-pointer group"
                >
                  {/* Vertical guide line when focused */}
                  {isFocused && (
                    <line
                      x1={pt.x}
                      y1={padTop}
                      x2={pt.x}
                      y2={padTop + plotHeight}
                      stroke={strokeColor}
                      strokeOpacity="0.28"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                    />
                  )}

                  {/* Outer highlight halo */}
                  {(pt.isLatest || isFocused) && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isFocused ? 10 : 8.5}
                      fill={strokeColor}
                      fillOpacity={isFocused ? 0.2 : 0.14}
                      style={{
                        transition: 'cx 280ms ease, cy 280ms ease, r 180ms ease',
                      }}
                    />
                  )}

                  {/* Invisible generous touch target */}
                  <circle cx={pt.x} cy={pt.y} r={18} fill="transparent" />

                  {/* Visible Data Point Dot */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isFocused ? 5.5 : pt.isLatest ? 5 : 4.25}
                    fill={pointCenterBg}
                    stroke={strokeColor}
                    strokeWidth={isFocused || pt.isLatest ? 3 : 2.5}
                    style={{
                      transition: 'cx 280ms ease, cy 280ms ease, r 180ms ease',
                    }}
                  />

                  {/* Value Pill / Label directly above point */}
                  <text
                    x={pt.x}
                    y={pt.y - 12}
                    textAnchor="middle"
                    fill={isFocused || pt.isLatest ? strokeColor : pointTextColor}
                    fontSize={isFocused || pt.isLatest ? '12' : '11'}
                    fontWeight={isFocused || pt.isLatest ? '700' : '600'}
                    className="font-mono tabular-nums"
                    style={{
                      transition: 'x 280ms ease, y 280ms ease',
                    }}
                  >
                    {pt.value}
                    {config.unit}
                  </text>

                  {/* X-Axis Date Label */}
                  <text
                    x={pt.x}
                    y={chartHeight - 10}
                    textAnchor="middle"
                    fill={isFocused || pt.isLatest ? pointTextColor : axisLabelColor}
                    fontSize="11"
                    fontWeight={isFocused || pt.isLatest ? '700' : '500'}
                    className="font-mono tabular-nums"
                  >
                    {pt.shortDate}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Selected / Latest Point Inspection Strip */}
      {activePoint && (
        <div className="pt-2.5 border-t border-zinc-200/80 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-zinc-600 dark:text-zinc-300 tabular-nums">
            <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">
              {activePoint.record.date}
            </span>
            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
              |
            </span>
            <span>
              체중 <strong className="text-zinc-900 dark:text-white">{activePoint.record.weight}kg</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              골격근량{' '}
              <strong className="text-[#4D7C0F] dark:text-[#B8FF2A]">
                {activePoint.record.muscleMass}kg
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              체지방률{' '}
              <strong className="text-zinc-900 dark:text-white">
                {activePoint.record.bodyFat}%
              </strong>
            </span>
          </div>

          {firstVsLatestText && (
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
              {firstVsLatestText}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
