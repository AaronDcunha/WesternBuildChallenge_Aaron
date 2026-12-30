import { Stack } from '@/components/layout/Stack';
import { SectionHeading, Text } from '@/components/ui/Text';
import type { FinanceAssumptions } from '@/domain/finance/assumptions';
import { financeConfig } from '@/domain/marketplace-config';
import { scenarioLabels } from '@/features/assumptions/scenarios';
import type { evaluateDeal } from '@/domain/finance/evaluate-deal';
import type { Metric } from '@/domain/finance/metrics';
import { formatMetric, formatPercent, formatUsd } from '@/lib/deal-display';

type Evaluation = ReturnType<typeof evaluateDeal>;
type BreakdownLine = [
  label: string,
  value: Metric,
  format?: (value: number) => string,
];

/** Shows the components of the modeled cost and return for the selected strategy. */
export function DealBreakdown({
  evaluation,
  assumptions,
}: {
  evaluation: Evaluation;
  assumptions: FinanceAssumptions;
}) {
  const flip = evaluation.strategy === 'flip';
  const acquisition: BreakdownLine[] = [
    ['Asking price', evaluation.purchasePriceUsd],
    ['Buyer closing costs', evaluation.buyerClosingCostUsd],
    ['Initial repairs', evaluation.initialRepairsUsd],
  ];

  const lines: BreakdownLine[] = flip
    ? [
        ...acquisition,
        ['Carrying costs', { value: evaluation.carryingCostUsd, issue: null }],
        ['Project cost', evaluation.projectCostUsd],
        ['Resale estimate', evaluation.resalePriceUsd],
        ['Renovation spread', evaluation.renovationSpreadUsd],
        ['Seller transaction costs', evaluation.sellerTransactionCostUsd],
        ['Net sale proceeds', evaluation.netSaleProceedsUsd],
        ['Estimated flip profit', evaluation.profitUsd],
        ['Break-even resale price', evaluation.breakEvenResalePriceUsd],
      ]
    : [
        ...acquisition,
        ['Initial investment', evaluation.initialInvestmentUsd],
        ['Monthly rent estimate', evaluation.monthlyRentUsd],
        ['Annual scheduled rent', evaluation.annualScheduledRentUsd],
        ['Annual collected rent', evaluation.annualCollectedRentUsd],
        ['Annual operating expenses', evaluation.annualOperatingExpensesUsd],
        ['Annual net operating income', evaluation.annualNoiUsd],
        [
          'Gross yield on asking price',
          evaluation.grossYieldOnAskingPricePct,
          formatPercent,
        ],
      ];

  return (
    <Stack as="section" aria-labelledby="deal-breakdown" gap="compact">
      <SectionHeading id="deal-breakdown">
        {scenarioLabels[evaluation.scenario]} breakdown
      </SectionHeading>
      <dl className="deal-breakdown">
        {lines.map(([label, value, format]) => (
          <div className="deal-breakdown-line" key={label}>
            <dt>{label}</dt>
            <dd>{formatMetric(value, format)}</dd>
          </div>
        ))}
      </dl>
      <DealAssumptions evaluation={evaluation} assumptions={assumptions} />
    </Stack>
  );
}

/** Displays the assumptions and scenario the evaluation actually used. */
function DealAssumptions({
  evaluation,
  assumptions,
}: {
  evaluation: Evaluation;
  assumptions: FinanceAssumptions;
}) {
  const isFlip = evaluation.strategy === 'flip';
  const multipliers = financeConfig.scenarioMultipliers[evaluation.scenario];
  const percent = (rate: number) => formatPercent(100 * rate);

  return (
    <Stack gap="tight">
      <Text size="small" tone="muted">
        Purchase price uses the asking price. Buyer closing costs are{' '}
        {percent(assumptions.buyerClosingRate)}.
      </Text>
      {isFlip ? (
        <Text size="small" tone="muted">
          Seller costs are {percent(assumptions.sellerTransactionRate)} of
          resale. Carrying costs are{' '}
          {formatUsd(assumptions.monthlyCarryingCostUsd)}/month for{' '}
          {assumptions.flipDurationMonths} months.
        </Text>
      ) : (
        <Text size="small" tone="muted">
          Vacancy is {percent(assumptions.vacancyRate)} of scheduled rent.
          Operating expenses are {percent(assumptions.operatingExpenseRate)} of
          base scheduled rent. Repairs use the listing estimate as a proxy for
          rental-ready work.
        </Text>
      )}
      {evaluation.scenario !== 'base' && (
        <Text size="small" tone="muted">
          Repairs are {percent(multipliers.repairs)} of the listing estimate.{' '}
          {isFlip ? 'Resale price' : 'Monthly rent'} is{' '}
          {percent(isFlip ? multipliers.resale : multipliers.rent)} of the
          listing estimate.
        </Text>
      )}
      <Text size="small" tone="muted">
        Estimates exclude financing and income taxes.
      </Text>
    </Stack>
  );
}
