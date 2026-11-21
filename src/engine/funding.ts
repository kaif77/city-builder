import budgetConfig from '../data/budget.json';

/**
 * Service funding (Phase 5, piece P-5.3): 0–100 % per service, from the budget.
 *
 * The rules are in `docs/specs/budget-taxes.md` §2 and `docs/specs/approval.md` §2, and every number
 * is in `src/data/budget.json → funding`. A level does three things:
 *
 * - **the daily charge** scales with it, so a service at 50 % costs half (this file offers the
 *   fraction; `budget.ts` applies it in `payUpkeep`),
 * - **the coverage** shrinks with it, so the utility solver's plants put out half as much,
 * - **the mood** reacts: below `grumbleBelow` residents grumble, and at 0 % the service's own
 *   `zeroPenalty` applies (police −2, fire −1, health −3, education −3, parks −2).
 *
 * The helpers take the funding record rather than the world, so both the money engine and the
 * utility solver can use them without importing each other.
 */

export interface FundingService {
  id: string;
  nameKey: string;
  /** Approval at 0 % (approval.md §2). Zero for a service whose spec sets no penalty. */
  zeroPenalty: number;
  /**
   * False while the service's own buildings do not exist yet (police and the rest arrive with
   * Phases 6–7). The panel greys such a row out and says "Not built yet"; the slider cannot move,
   * so the level stays at the default and its existing penalty can never fire by accident. The
   * rule itself is already here, which is why 0 % police is −2 approval today.
   */
  built: boolean;
}

export const FUNDING = budgetConfig.funding;
export const FUNDING_SERVICES = budgetConfig.funding.services as FundingService[];

export type FundingLevels = Record<string, number>;

export function fundingService(id: string): FundingService | undefined {
  return FUNDING_SERVICES.find((service) => service.id === id);
}

/** A new city funds everything fully: services already cost money through upkeep. */
export function defaultFunding(): FundingLevels {
  const levels: FundingLevels = {};
  for (const service of FUNDING_SERVICES) levels[service.id] = FUNDING.default;
  return levels;
}

/** One service's level, clamped into 0–100 and falling back to the default. */
export function fundingLevel(levels: FundingLevels | undefined, id: string): number {
  const raw = Number(levels?.[id]);
  const value = Number.isFinite(raw) ? raw : FUNDING.default;
  return Math.min(FUNDING.max, Math.max(FUNDING.min, Math.round(value)));
}

/** The same level as the 0–1 fraction the charge and the coverage are multiplied by. */
export function fundingShare(levels: FundingLevels | undefined, id: string): number {
  return fundingLevel(levels, id) / FUNDING.max;
}

/** Set one slider in place. Unknown services are ignored, junk values are clamped. */
export function setFundingLevel(levels: FundingLevels, id: string, value: unknown): number {
  if (!fundingService(id)) return FUNDING.default;
  const next = fundingLevel({ [id]: Number(value) }, id);
  levels[id] = next;
  return next;
}

/**
 * What one service's funding does to approval: nothing at or above the grumble line, then a
 * straight slide down to the service's 0 % penalty.
 */
export function fundingApprovalOf(levels: FundingLevels | undefined, id: string): number {
  const service = fundingService(id);
  if (!service || service.zeroPenalty === 0) return 0;
  const level = fundingLevel(levels, id);
  const line = FUNDING.grumbleBelow;
  if (level >= line) return 0;
  const share = (line - level) / line;
  return Math.round(service.zeroPenalty * share * 100) / 100;
}

/** Every built service's funding effect added up (P-5.4 folds this into the city's approval). */
export function fundingApproval(levels: FundingLevels | undefined): number {
  let total = 0;
  for (const service of FUNDING_SERVICES) total += fundingApprovalOf(levels, service.id);
  return Math.round(total * 100) / 100;
}

/** The services funded below the grumble line, in the order the panel lists them. */
export function grumbling(levels: FundingLevels | undefined): string[] {
  return FUNDING_SERVICES.filter(
    (service) => service.built && fundingLevel(levels, service.id) < FUNDING.grumbleBelow,
  ).map((service) => service.id);
}
