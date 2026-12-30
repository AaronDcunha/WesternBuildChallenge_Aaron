import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatUsd } from '@/lib/deal-display';

const initialDimension = { width: 320, height: 240 };
const decisionTick = { fontSize: 12, fill: 'var(--muted-foreground)' };
const tooltipSurface = {
  background: 'var(--card)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius)',
  color: 'var(--foreground)',
};
const compactUsd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

const includeZero: [(min: number) => number, (max: number) => number] = [
  (min) => Math.min(0, min),
  (max) => Math.max(0, max),
];

interface LineSample {
  valueUsd: number;
  outcome: number | null;
}

/** Draws the sampled outcome against one baseline USD input. */
export function SensitivityChart({
  points,
  anchor,
  reference,
  inputLabel,
  outcomeLabel,
  format,
}: {
  points: readonly LineSample[];
  anchor: number;
  reference: number | null;
  inputLabel: string;
  outcomeLabel: string;
  format: (value: number) => string;
}) {
  return (
    <div className="finance-chart" role="group" aria-label="Sensitivity chart">
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={initialDimension}
      >
        <LineChart data={points}>
          <CartesianGrid
            vertical={false}
            stroke="var(--border)"
            strokeDasharray="3 4"
          />
          <XAxis
            type="number"
            dataKey="valueUsd"
            domain={['dataMin', 'dataMax']}
            tick={decisionTick}
            tickFormatter={(value: number) => compactUsd.format(value)}
            minTickGap={24}
          />
          <YAxis
            width={56}
            domain={includeZero}
            tick={decisionTick}
            tickFormatter={
              format === formatUsd
                ? (value: number) => compactUsd.format(value)
                : format
            }
          />
          <Tooltip
            contentStyle={tooltipSurface}
            labelFormatter={(value) =>
              `${inputLabel}: ${formatUsd(Number(value))}`
            }
            formatter={(value) => format(Number(value))}
          />
          <ReferenceLine y={0} stroke="var(--chart-guide)" />
          <ReferenceLine
            x={anchor}
            stroke="var(--chart-guide)"
            strokeDasharray="4 4"
          />
          {reference !== null && reference !== anchor && (
            <ReferenceLine
              x={reference}
              stroke="var(--chart-stress)"
              strokeDasharray="4 4"
            />
          )}
          <Line
            dataKey="outcome"
            name={outcomeLabel}
            type="linear"
            stroke="var(--chart-base)"
            strokeWidth={2}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Compares one metric across the same three evaluated scenarios on a zero-based bar scale. */
export function ScenarioChart({
  data,
  metric,
  format,
}: {
  data: readonly { label: string; value: number | null }[];
  metric: string;
  format: (value: number) => string;
}) {
  return (
    <div
      className="finance-chart"
      role="group"
      aria-label="Scenario comparison chart"
    >
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={initialDimension}
      >
        <BarChart data={data}>
          <CartesianGrid
            vertical={false}
            stroke="var(--border)"
            strokeDasharray="3 4"
          />
          <XAxis dataKey="label" tick={decisionTick} tickLine={false} />
          <YAxis
            width={56}
            domain={includeZero}
            tick={decisionTick}
            tickFormatter={
              format === formatUsd
                ? (value: number) => compactUsd.format(value)
                : format
            }
          />
          <Tooltip
            contentStyle={tooltipSurface}
            formatter={(value) => format(Number(value))}
          />
          <ReferenceLine y={0} stroke="var(--chart-guide)" />
          <Bar
            dataKey="value"
            name={metric}
            fill="var(--chart-base)"
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Draws Base and stress on a common axis, leaving unavailable outcomes unplotted. */
export function ComparisonChart({
  data,
  stressLabel,
  format,
}: {
  data: readonly {
    label: string;
    base: number | null;
    stress: number | null;
  }[];
  stressLabel: string;
  format: (value: number) => string;
}) {
  return (
    <div className="finance-chart" role="group" aria-label="Comparison chart">
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={initialDimension}
      >
        <BarChart layout="vertical" data={data}>
          <CartesianGrid horizontal={false} />
          <XAxis
            type="number"
            domain={includeZero}
            tickFormatter={
              format === formatUsd
                ? (value: number) => compactUsd.format(value)
                : format
            }
            minTickGap={24}
          />
          <YAxis type="category" dataKey="label" width={62} />
          <Tooltip formatter={(value) => format(Number(value))} />
          <Legend />
          <ReferenceLine x={0} stroke="var(--chart-guide)" />
          <Bar
            dataKey="base"
            name="Base"
            fill="var(--chart-base)"
            isAnimationActive={false}
          />
          <Bar
            dataKey="stress"
            name={stressLabel}
            fill="var(--chart-stress)"
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
