import { PageIntro } from '@/components/ui/PageIntro';

export function ThemePreviewPage() {
  return (
    <div className="space-y-6">
      <PageIntro
        title="Theme preview"
        description="Shared UI reads its styles from src/styles/theme.css."
      />

      <section
        aria-labelledby="theme-samples"
        className="space-y-4 rounded-control border border-border bg-card p-4"
      >
        <h2 id="theme-samples" className="font-semibold">
          Theme samples
        </h2>

        <p className="text-muted-foreground">Secondary text</p>
        <p className="font-medium text-positive">Positive result</p>
        <p className="font-medium text-negative">Negative result</p>
      </section>
    </div>
  );
}
