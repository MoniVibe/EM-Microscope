import type { RcwaExternalReferenceOrder } from "./rigorousRcwaExternalReference";
import { createOddHarmonicSet } from "./harmonics";

export function parseRcwaExternalReferenceOrders(value: unknown, label = "reference.orders"): RcwaExternalReferenceOrder[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  const seen = new Set<number>();
  return value.map((item, index) => {
    const record = objectRecord(item, `${label}[${index}]`);
    const order = integer(record.order, `${label}[${index}].order`);
    if (seen.has(order)) throw new Error(`${label} order ${order} is duplicated`);
    seen.add(order);
    return {
      order,
      reflectedPower: record.reflectedPower === undefined ? undefined : fraction(record.reflectedPower, `${label}[${index}].reflectedPower`),
      transmittedPower: record.transmittedPower === undefined ? undefined : fraction(record.transmittedPower, `${label}[${index}].transmittedPower`)
    };
  });
}

export function validateRcwaExternalReferenceOrdersWithinHarmonics(
  orders: readonly RcwaExternalReferenceOrder[] | undefined,
  harmonicCount: number,
  label = "external RCWA reference orders"
): void {
  if (orders === undefined) return;
  const harmonics = createOddHarmonicSet(harmonicCount);
  const allowed = new Set(harmonics.orders);
  for (const order of orders) {
    if (!allowed.has(order.order)) {
      throw new Error(`${label} order ${order.order} is outside harmonic truncation [${-harmonics.truncationOrder}, ${harmonics.truncationOrder}]`);
    }
  }
}

export function validateRcwaExternalReferenceOrderPowerTotals(
  orders: readonly { reflectedPower?: number; transmittedPower?: number }[] | undefined,
  observables: { reflectance: number; transmittance: number; absorbance?: number },
  tolerance: number,
  label = "external RCWA reference"
): void {
  const allowedResidual = Math.max(tolerance, 1e-12);
  if (observables.absorbance !== undefined) {
    const closureResidual = Math.abs(observables.reflectance + observables.transmittance + observables.absorbance - 1);
    if (closureResidual > allowedResidual) {
      throw new Error(`${label} R/T/A observables are not power-normalized`);
    }
  }
  if (orders === undefined) return;
  const reflectedOrders = orders.filter((order) => order.reflectedPower !== undefined);
  if (reflectedOrders.length > 0) {
    const reflectedSum = reflectedOrders.reduce((sum, order) => sum + order.reflectedPower!, 0);
    if (Math.abs(reflectedSum - observables.reflectance) > allowedResidual) {
      throw new Error(`${label} reflected order powers do not sum to reflectance`);
    }
  }
  const transmittedOrders = orders.filter((order) => order.transmittedPower !== undefined);
  if (transmittedOrders.length > 0) {
    const transmittedSum = transmittedOrders.reduce((sum, order) => sum + order.transmittedPower!, 0);
    if (Math.abs(transmittedSum - observables.transmittance) > allowedResidual) {
      throw new Error(`${label} transmitted order powers do not sum to transmittance`);
    }
  }
}

function objectRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} must be an object`);
  return value as Record<string, unknown>;
}

function finiteNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${label} must be a finite number`);
  return value;
}

function fraction(value: unknown, label: string): number {
  const parsed = finiteNumber(value, label);
  if (parsed < 0 || parsed > 1) throw new Error(`${label} must be between 0 and 1`);
  return parsed;
}

function integer(value: unknown, label: string): number {
  const parsed = finiteNumber(value, label);
  if (!Number.isInteger(parsed)) throw new Error(`${label} must be an integer`);
  return parsed;
}
