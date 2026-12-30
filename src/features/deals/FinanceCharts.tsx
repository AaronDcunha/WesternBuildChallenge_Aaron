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
          <CartesianGrid vertical={false} />
          <XAxis
            type="number"
            dataKey="valueUsd"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(value: number) => compactUsd.format(value)}
            minTickGap={24}
          />
          <YAxis
            width={64}
            domain={includeZero}
            tickFormatter={
              format === formatUsd
                ? (value: number) => compactUsd.format(value)
                : format
            }
          />
          <Tooltip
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
