import { complex, csqrt, type Complex } from "../complex";

export type RcwaHarmonicSet = {
  requestedCount: number;
  count: number;
  truncationOrder: number;
  orders: number[];
};

export function createOddHarmonicSet(requestedCount: number): RcwaHarmonicSet {
  if (!Number.isFinite(requestedCount) || requestedCount < 1) throw new Error("RCWA harmonic count must be positive");
  let count = Math.max(1, Math.round(requestedCount));
  if (count % 2 === 0) count += 1;
  const truncationOrder = Math.floor(count / 2);
  const orders = Array.from({ length: count }, (_, index) => index - truncationOrder);
  return { requestedCount, count, truncationOrder, orders };
}

export function normalizedKxForOrders(input: {
  orders: readonly number[];
  wavelengthM: number;
  periodM: number;
  incidentIndex: number;
  angleRad: number;
}): number[] {
  if (input.wavelengthM <= 0 || input.periodM <= 0) throw new Error("wavelengthM and periodM must be positive");
  const alpha0 = input.incidentIndex * Math.sin(input.angleRad);
  return input.orders.map((order) => alpha0 + order * (input.wavelengthM / input.periodM));
}

export function normalizedKz(indexN: number, normalizedKx: number): Complex {
  const value = csqrt(complex(indexN * indexN - normalizedKx * normalizedKx));
  if (value.re < 0 || (Math.abs(value.re) < 1e-14 && value.im < 0)) return complex(-value.re, -value.im);
  return value;
}

export function isPropagatingKz(q: Complex): boolean {
  return Math.abs(q.im) < Math.max(1e-12, Math.abs(q.re) * 1e-10) && q.re > 0;
}
