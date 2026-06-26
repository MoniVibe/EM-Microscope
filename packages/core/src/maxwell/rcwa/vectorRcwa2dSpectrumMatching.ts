import { cabs, csub, type Complex } from "../complex";

export function maxOneToOneSpectrumResidual(actual: readonly Complex[], expected: readonly Complex[]): number {
  if (actual.length !== expected.length) return Number.POSITIVE_INFINITY;
  if (actual.length === 0) return 0;
  const distances = uniqueSortedDistances(actual, expected);
  let low = 0;
  let high = distances.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (hasPerfectMatchingWithin(actual, expected, distances[mid]!)) high = mid;
    else low = mid + 1;
  }
  return distances[low]!;
}

function uniqueSortedDistances(actual: readonly Complex[], expected: readonly Complex[]): number[] {
  const distances: number[] = [];
  for (const value of actual) {
    for (const candidate of expected) distances.push(cabs(csub(value, candidate)));
  }
  return [...new Set(distances)].sort((a, b) => a - b);
}

function hasPerfectMatchingWithin(actual: readonly Complex[], expected: readonly Complex[], threshold: number): boolean {
  const matchForExpected = Array.from({ length: expected.length }, () => -1);
  for (let actualIndex = 0; actualIndex < actual.length; actualIndex += 1) {
    const visited = Array.from({ length: expected.length }, () => false);
    if (!tryAssign(actualIndex, actual, expected, threshold, matchForExpected, visited)) return false;
  }
  return true;
}

function tryAssign(
  actualIndex: number,
  actual: readonly Complex[],
  expected: readonly Complex[],
  threshold: number,
  matchForExpected: number[],
  visited: boolean[]
): boolean {
  for (let expectedIndex = 0; expectedIndex < expected.length; expectedIndex += 1) {
    if (visited[expectedIndex]) continue;
    if (cabs(csub(actual[actualIndex]!, expected[expectedIndex]!)) > threshold) continue;
    visited[expectedIndex] = true;
    const currentMatch = matchForExpected[expectedIndex]!;
    if (
      currentMatch < 0
      || tryAssign(currentMatch, actual, expected, threshold, matchForExpected, visited)
    ) {
      matchForExpected[expectedIndex] = actualIndex;
      return true;
    }
  }
  return false;
}
