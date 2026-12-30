import { financeConfig } from '../marketplace-config';
import type { Listing } from '../properties/listing';
import type { FinanceAssumptions } from './assumptions';
import {
  combineMetrics,
  mapMetric,
  percentOf,
  readAmount,
  type Metric,
} from './metrics';

export type Strategy = 'flip' | 'hold';

const { scenarioMultipliers } = financeConfig;

export type Scenario = keyof typeof scenarioMultipliers;
export type SensitivityInput = 'repairs' | 'resale' | 'rent';
type SensitivityOverride = { input: SensitivityInput; valueUsd: number };

interface DealEvaluation {
  readonly scenario: Scenario;
  readonly purchasePriceUsd: Metric;
  readonly buyerClosingCostUsd: Metric;
  readonly initialRepairsUsd: Metric;
}

/** Replaces a valid source metric with a modeled amount, which can exceed source catalog bounds. */
function modeledAmount(
  source: Metric,
  multiplier: number,
  valueUsd?: number,
): Metric {
  return mapMetric(source, (value) => valueUsd ?? value * multiplier);
}

export interface FlipEvaluation extends DealEvaluation {
  readonly strategy: 'flip';
  readonly resalePriceUsd: Metric;
  readonly renovationSpreadUsd: Metric;
  readonly carryingCostUsd: number;
  readonly projectCostUsd: Metric;
  readonly sellerTransactionCostUsd: Metric;
  readonly netSaleProceedsUsd: Metric;
  readonly profitUsd: Metric;
  readonly returnOnCostPct: Metric;
  readonly breakEvenResalePriceUsd: Metric;
}

export interface HoldEvaluation extends DealEvaluation {
  readonly strategy: 'hold';
  readonly monthlyRentUsd: Metric;
  readonly annualScheduledRentUsd: Metric;
  readonly annualCollectedRentUsd: Metric;
  readonly annualOperatingExpensesUsd: Metric;
  readonly annualNoiUsd: Metric;
  readonly initialInvestmentUsd: Metric;
  readonly annualNetYieldOnCostPct: Metric;
  readonly grossYieldOnAskingPricePct: Metric;
}

/** Builds acquisition inputs from the normalized listing and the scenario's repair multiplier. */
function acquisitionInputs(
  listing: Listing,
  assumptions: FinanceAssumptions,
  scenario: Scenario,
  override?: SensitivityOverride,
): DealEvaluation {
  const purchasePriceUsd = readAmount(listing.askingPriceUsd, 'askingPriceUsd');

  const buyerClosingCostUsd = mapMetric(
    purchasePriceUsd,
    (price) => price * assumptions.buyerClosingRate,
  );

  const initialRepairsUsd = modeledAmount(
    readAmount(listing.repairEstimateUsd, 'repairEstimateUsd'),
    scenarioMultipliers[scenario].repairs,
    override?.input === 'repairs' ? override.valueUsd : undefined,
  );

  return { scenario, purchasePriceUsd, buyerClosingCostUsd, initialRepairsUsd };
}

/** Evaluates unlevered per-project Flip metrics in USD and percent. */
function evaluateFlip(
  listing: Listing,
  assumptions: FinanceAssumptions,
  scenario: Scenario,
  override?: SensitivityOverride,
): FlipEvaluation {
  const acquisition = acquisitionInputs(
    listing,
    assumptions,
    scenario,
    override,
  );
  const { purchasePriceUsd, buyerClosingCostUsd, initialRepairsUsd } =
    acquisition;

  const resalePriceUsd = modeledAmount(
    readAmount(listing.arvEstimateUsd, 'arvEstimateUsd'),
    scenarioMultipliers[scenario].resale,
    override?.input === 'resale' ? override.valueUsd : undefined,
  );

  const purchaseAndRepairsUsd = combineMetrics(
    purchasePriceUsd,
    initialRepairsUsd,
    (price, repairs) => price + repairs,
  );
  const renovationSpreadUsd = combineMetrics(
    resalePriceUsd,
    purchaseAndRepairsUsd,
    (resale, purchaseAndRepairs) => resale - purchaseAndRepairs,
  );

  const carryingCostUsd =
    assumptions.monthlyCarryingCostUsd * assumptions.flipDurationMonths;
  const projectCostUsd = combineMetrics(
    purchaseAndRepairsUsd,
    buyerClosingCostUsd,
    (cost, closing) => cost + closing + carryingCostUsd,
  );

  const sellerTransactionCostUsd = mapMetric(
    resalePriceUsd,
    (resale) => resale * assumptions.sellerTransactionRate,
  );
  const netSaleProceedsUsd = mapMetric(
    resalePriceUsd,
    (resale) => resale * (1 - assumptions.sellerTransactionRate),
  );

  const profitUsd = combineMetrics(
    netSaleProceedsUsd,
    projectCostUsd,
    (proceeds, cost) => proceeds - cost,
  );
  const breakEvenResalePriceUsd = mapMetric(
    projectCostUsd,
    (cost) => cost / (1 - assumptions.sellerTransactionRate),
  );

  return {
    ...acquisition,
    strategy: 'flip',
    resalePriceUsd,
    renovationSpreadUsd,
    carryingCostUsd,
    projectCostUsd,
    sellerTransactionCostUsd,
    netSaleProceedsUsd,
    profitUsd,
    returnOnCostPct: percentOf(profitUsd, projectCostUsd),
    breakEvenResalePriceUsd,
  };
}

/** Evaluates stabilized annual Hold metrics; expense dollars always use base monthly rent. */
function evaluateHold(
  listing: Listing,
  assumptions: FinanceAssumptions,
  scenario: Scenario,
  override?: SensitivityOverride,
): HoldEvaluation {
  const acquisition = acquisitionInputs(
    listing,
    assumptions,
    scenario,
    override,
  );
  const { purchasePriceUsd, buyerClosingCostUsd, initialRepairsUsd } =
    acquisition;

  const baseMonthlyRentUsd = readAmount(
    listing.monthlyRentEstimateUsd,
    'monthlyRentEstimateUsd',
  );
  const monthlyRentUsd = modeledAmount(
    baseMonthlyRentUsd,
    scenarioMultipliers[scenario].rent,
    override?.input === 'rent' ? override.valueUsd : undefined,
  );

  const annualScheduledRentUsd = mapMetric(monthlyRentUsd, (rent) => 12 * rent);
  const annualCollectedRentUsd = mapMetric(
    annualScheduledRentUsd,
    (rent) => rent * (1 - assumptions.vacancyRate),
  );

  const annualOperatingExpensesUsd = mapMetric(
    baseMonthlyRentUsd,
    (rent) => 12 * rent * assumptions.operatingExpenseRate,
  );
  const annualNoiUsd = combineMetrics(
    annualCollectedRentUsd,
    annualOperatingExpensesUsd,
    (rent, expenses) => rent - expenses,
  );

  const purchaseWithClosingUsd = combineMetrics(
    purchasePriceUsd,
    buyerClosingCostUsd,
    (price, closing) => price + closing,
  );
  const initialInvestmentUsd = combineMetrics(
    purchaseWithClosingUsd,
    initialRepairsUsd,
    (purchase, repairs) => purchase + repairs,
  );

  return {
    ...acquisition,
    strategy: 'hold',
    monthlyRentUsd,
    annualScheduledRentUsd,
    annualCollectedRentUsd,
    annualOperatingExpensesUsd,
    annualNoiUsd,
    initialInvestmentUsd,
    annualNetYieldOnCostPct: percentOf(annualNoiUsd, initialInvestmentUsd),
    grossYieldOnAskingPricePct: percentOf(
      annualScheduledRentUsd,
      purchasePriceUsd,
    ),
  };
}

/**
 * Evaluates a normalized listing with validated assumptions. Each scenario
 * starts from the original estimates. Unavailable inputs affect only dependent metrics.
 * A sensitivity override replaces one modeled USD amount and leaves other inputs fixed.
 */
export function evaluateDeal(
  listing: Listing,
  strategy: 'flip',
  assumptions: FinanceAssumptions,
  scenario: Scenario,
  override?: SensitivityOverride,
): FlipEvaluation;
export function evaluateDeal(
  listing: Listing,
  strategy: 'hold',
  assumptions: FinanceAssumptions,
  scenario: Scenario,
  override?: SensitivityOverride,
): HoldEvaluation;
export function evaluateDeal(
  listing: Listing,
  strategy: Strategy,
  assumptions: FinanceAssumptions,
  scenario: Scenario,
  override?: SensitivityOverride,
): FlipEvaluation | HoldEvaluation;
export function evaluateDeal(
  listing: Listing,
  strategy: Strategy,
  assumptions: FinanceAssumptions,
  scenario: Scenario,
  override?: SensitivityOverride,
): FlipEvaluation | HoldEvaluation {
  return strategy === 'flip'
    ? evaluateFlip(listing, assumptions, scenario, override)
    : evaluateHold(listing, assumptions, scenario, override);
}

/** Projects the financial metrics used for screening, comparison, and presentation. */
export function dealSummary(evaluation: ReturnType<typeof evaluateDeal>) {
  return evaluation.strategy === 'flip'
    ? {
        cost: evaluation.projectCostUsd,
        returnRate: evaluation.returnOnCostPct,
        income: evaluation.profitUsd,
      }
    : {
        cost: evaluation.initialInvestmentUsd,
        returnRate: evaluation.annualNetYieldOnCostPct,
        income: evaluation.annualNoiUsd,
      };
}
