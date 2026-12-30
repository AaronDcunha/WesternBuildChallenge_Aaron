import { Stack } from '@/components/layout/Stack';
import { PageIntro } from '@/components/ui/PageIntro';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';

export function ThemePreviewPage() {
  return (
    <Stack gap="section">
      <PageIntro
        title="Theme preview"
        description="Shared UI reads its styles from src/styles/theme.css."
      />

      <Panel as="section" aria-labelledby="theme-samples" gap="roomy">
        <SectionHeading id="theme-samples">Theme samples</SectionHeading>

        <Text tone="muted">Secondary text</Text>
        <Text tone="positive">Positive result</Text>
        <Text tone="negative">Negative result</Text>
      </Panel>
    </Stack>
  );
}
