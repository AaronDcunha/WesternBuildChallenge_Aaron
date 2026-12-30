import { lazy, Suspense } from 'react';
import { Stack } from '@/components/layout/Stack';
import { FactGrid } from '@/components/ui/FactGrid';
import { PageIntro } from '@/components/ui/PageIntro';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';
import { formatUsd } from '@/lib/deal-display';
import { ThemePaletteEditor } from './ThemePaletteEditor';

const ComparisonChart = lazy(() =>
  import('@/features/deals/FinanceCharts').then(({ ComparisonChart }) => ({
    default: ComparisonChart,
  })),
);

export function ThemePreviewPage() {
  return (
    <Stack gap="section">
      <PageIntro
        title="Theme preview"
        description="Preview the shared palette on real components. Download the CSS to update the shared theme."
      />

      <ThemePaletteEditor />
      <Panel as="section" aria-labelledby="theme-samples" gap="roomy">
        <SectionHeading id="theme-samples">Theme samples</SectionHeading>

        <Text tone="muted">Secondary text</Text>
        <Text tone="positive">Positive result</Text>
        <Text tone="negative">Negative result</Text>
        <FactGrid
          variant="metrics"
          items={[
            { label: 'Project cost', value: '$185,000' },
            { label: 'Estimated profit', value: '$32,000' },
          ]}
        />
        <Suspense fallback={<Text>Loading chart preview…</Text>}>
          <ComparisonChart
            data={[{ label: 'Example', base: 32000, stress: 23000 }]}
            stressLabel="Downside"
            format={formatUsd}
          />
        </Suspense>
      </Panel>
    </Stack>
  );
}
