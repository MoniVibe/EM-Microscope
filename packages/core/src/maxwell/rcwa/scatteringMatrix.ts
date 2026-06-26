import { cabs, cadd, cmul, complex, csub, type Complex } from "../complex";
import { identityComplexMatrix, solveComplexLinearSystem, zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";

export type RcwaScatteringMatrix = {
  size: number;
  s11: ComplexMatrix;
  s12: ComplexMatrix;
  s21: ComplexMatrix;
  s22: ComplexMatrix;
};

export type RedhefferDenominatorConditionDiagnostic = {
  leftDenominatorConditionNumber: number;
  rightDenominatorConditionNumber: number;
  maxDenominatorConditionNumber: number;
};

export type RcwaScatteringCascadeDiagnostic = {
  scattering: RcwaScatteringMatrix;
  stageCount: number;
  maxRedhefferDenominatorConditionNumber: number;
};

export function createZeroScatteringMatrix(size: number): RcwaScatteringMatrix {
  validatePositiveSize(size);
  return {
    size,
    s11: zeroComplexMatrix(size, size),
    s12: zeroComplexMatrix(size, size),
    s21: zeroComplexMatrix(size, size),
    s22: zeroComplexMatrix(size, size)
  };
}

export function createTransparentScatteringMatrix(size: number): RcwaScatteringMatrix {
  validatePositiveSize(size);
  return {
    size,
    s11: zeroComplexMatrix(size, size),
    s12: identityComplexMatrix(size),
    s21: identityComplexMatrix(size),
    s22: zeroComplexMatrix(size, size)
  };
}

export function createDiagonalScatteringMatrix(input: {
  size: number;
  s11?: readonly Complex[];
  s12?: readonly Complex[];
  s21?: readonly Complex[];
  s22?: readonly Complex[];
}): RcwaScatteringMatrix {
  const output = createZeroScatteringMatrix(input.size);
  setDiagonal(output.s11, input.s11, input.size, "s11");
  setDiagonal(output.s12, input.s12, input.size, "s12");
  setDiagonal(output.s21, input.s21, input.size, "s21");
  setDiagonal(output.s22, input.s22, input.size, "s22");
  return output;
}

export function redhefferStarProduct(left: RcwaScatteringMatrix, right: RcwaScatteringMatrix): RcwaScatteringMatrix {
  assertScatteringMatrix(left, "left");
  assertScatteringMatrix(right, "right");
  if (left.size !== right.size) throw new Error("Redheffer star product requires scattering matrices with matching sizes");

  const denominators = redhefferDenominatorMatrices(left, right);
  const d = invertComplexMatrix(denominators.left);
  const f = invertComplexMatrix(denominators.right);

  return {
    size: left.size,
    s11: addComplexMatrices(left.s11, multiplyComplexMatrices(multiplyComplexMatrices(multiplyComplexMatrices(left.s12, d), right.s11), left.s21)),
    s12: multiplyComplexMatrices(multiplyComplexMatrices(left.s12, d), right.s12),
    s21: multiplyComplexMatrices(multiplyComplexMatrices(right.s21, f), left.s21),
    s22: addComplexMatrices(right.s22, multiplyComplexMatrices(multiplyComplexMatrices(multiplyComplexMatrices(right.s21, f), left.s22), right.s12))
  };
}

export function redhefferDenominatorConditionDiagnostic(
  left: RcwaScatteringMatrix,
  right: RcwaScatteringMatrix
): RedhefferDenominatorConditionDiagnostic {
  assertScatteringMatrix(left, "left");
  assertScatteringMatrix(right, "right");
  if (left.size !== right.size) throw new Error("Redheffer denominator diagnostics require scattering matrices with matching sizes");
  const denominators = redhefferDenominatorMatrices(left, right);
  const leftDenominatorConditionNumber = conditionNumberOrInfinity(denominators.left);
  const rightDenominatorConditionNumber = conditionNumberOrInfinity(denominators.right);
  return {
    leftDenominatorConditionNumber,
    rightDenominatorConditionNumber,
    maxDenominatorConditionNumber: Math.max(leftDenominatorConditionNumber, rightDenominatorConditionNumber)
  };
}

export function cascadeScatteringMatrices(size: number, stages: readonly RcwaScatteringMatrix[]): RcwaScatteringMatrix {
  return cascadeScatteringMatricesWithDiagnostics(size, stages).scattering;
}

export function cascadeScatteringMatricesWithDiagnostics(
  size: number,
  stages: readonly RcwaScatteringMatrix[]
): RcwaScatteringCascadeDiagnostic {
  validatePositiveSize(size);
  let scattering = createTransparentScatteringMatrix(size);
  let maxRedhefferDenominatorConditionNumber = 1;
  for (const stage of stages) {
    const condition = redhefferDenominatorConditionDiagnostic(scattering, stage);
    maxRedhefferDenominatorConditionNumber = Math.max(
      maxRedhefferDenominatorConditionNumber,
      condition.maxDenominatorConditionNumber
    );
    scattering = redhefferStarProduct(scattering, stage);
  }
  return {
    scattering,
    stageCount: stages.length,
    maxRedhefferDenominatorConditionNumber
  };
}

export function cascadeScatteringMatricesRightAssociatedWithDiagnostics(
  size: number,
  stages: readonly RcwaScatteringMatrix[]
): RcwaScatteringCascadeDiagnostic {
  validatePositiveSize(size);
  let scattering = createTransparentScatteringMatrix(size);
  let maxRedhefferDenominatorConditionNumber = 1;
  for (let index = stages.length - 1; index >= 0; index -= 1) {
    const stage = stages[index]!;
    const condition = redhefferDenominatorConditionDiagnostic(stage, scattering);
    maxRedhefferDenominatorConditionNumber = Math.max(
      maxRedhefferDenominatorConditionNumber,
      condition.maxDenominatorConditionNumber
    );
    scattering = redhefferStarProduct(stage, scattering);
  }
  return {
    scattering,
    stageCount: stages.length,
    maxRedhefferDenominatorConditionNumber
  };
}

export function addComplexMatrices(a: ComplexMatrix, b: ComplexMatrix): ComplexMatrix {
  const { rows, cols } = assertSameShape(a, b);
  const output = zeroComplexMatrix(rows, cols);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      output[row]![col] = cadd(a[row]![col]!, b[row]![col]!);
    }
  }
  return output;
}

export function subtractComplexMatrices(a: ComplexMatrix, b: ComplexMatrix): ComplexMatrix {
  const { rows, cols } = assertSameShape(a, b);
  const output = zeroComplexMatrix(rows, cols);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      output[row]![col] = csub(a[row]![col]!, b[row]![col]!);
    }
  }
  return output;
}

export function multiplyComplexMatrices(a: ComplexMatrix, b: ComplexMatrix): ComplexMatrix {
  const rows = a.length;
  const inner = a[0]?.length ?? 0;
  const bRows = b.length;
  const cols = b[0]?.length ?? 0;
  if (rows === 0 || inner === 0 || bRows === 0 || cols === 0) throw new Error("complex matrix multiply requires non-empty matrices");
  assertMatrixShape(a, rows, inner, "left matrix");
  assertMatrixShape(b, bRows, cols, "right matrix");
  if (inner !== bRows) throw new Error(`complex matrix multiply dimension mismatch: ${rows}x${inner} times ${bRows}x${cols}`);

  const output = zeroComplexMatrix(rows, cols);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      let sum = complex(0);
      for (let k = 0; k < inner; k += 1) {
        sum = cadd(sum, cmul(a[row]![k]!, b[k]![col]!));
      }
      output[row]![col] = sum;
    }
  }
  return output;
}

export function invertComplexMatrix(input: ComplexMatrix): ComplexMatrix {
  const size = input.length;
  if (size === 0) throw new Error("complex matrix inverse requires a non-empty square matrix");
  assertMatrixShape(input, size, size, "matrix to invert");
  const inverse = zeroComplexMatrix(size, size);
  const identity = identityComplexMatrix(size);
  for (let col = 0; col < size; col += 1) {
    const rhs = identity.map((row) => row[col]!);
    const solution = solveComplexLinearSystem(input, rhs);
    for (let row = 0; row < size; row += 1) inverse[row]![col] = solution[row]!;
  }
  return inverse;
}

export function maxComplexMatrixAbs(input: ComplexMatrix): number {
  assertRectangularMatrix(input, "matrix");
  let max = 0;
  for (const row of input) {
    for (const value of row) max = Math.max(max, cabs(value));
  }
  return max;
}

function redhefferDenominatorMatrices(
  left: RcwaScatteringMatrix,
  right: RcwaScatteringMatrix
): { left: ComplexMatrix; right: ComplexMatrix } {
  const identity = identityComplexMatrix(left.size);
  return {
    left: subtractComplexMatrices(identity, multiplyComplexMatrices(right.s11, left.s22)),
    right: subtractComplexMatrices(identity, multiplyComplexMatrices(left.s22, right.s11))
  };
}

function conditionNumberOrInfinity(matrix: ComplexMatrix): number {
  try {
    const norm = matrixInfinityNorm(matrix);
    const inverseNorm = matrixInfinityNorm(invertComplexMatrix(matrix));
    const condition = norm * inverseNorm;
    return Number.isFinite(condition) ? condition : Number.POSITIVE_INFINITY;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

function matrixInfinityNorm(matrix: ComplexMatrix): number {
  assertRectangularMatrix(matrix, "matrix");
  let max = 0;
  for (const row of matrix) {
    let rowSum = 0;
    for (const value of row) rowSum += cabs(value);
    max = Math.max(max, rowSum);
  }
  return max;
}

function setDiagonal(matrix: ComplexMatrix, values: readonly Complex[] | undefined, size: number, label: string): void {
  if (!values) return;
  if (values.length !== size) throw new Error(`diagonal scattering block ${label} length ${values.length} does not match size ${size}`);
  for (let index = 0; index < size; index += 1) matrix[index]![index] = values[index]!;
}

function assertScatteringMatrix(matrix: RcwaScatteringMatrix, label: string): void {
  validatePositiveSize(matrix.size);
  assertMatrixShape(matrix.s11, matrix.size, matrix.size, `${label}.s11`);
  assertMatrixShape(matrix.s12, matrix.size, matrix.size, `${label}.s12`);
  assertMatrixShape(matrix.s21, matrix.size, matrix.size, `${label}.s21`);
  assertMatrixShape(matrix.s22, matrix.size, matrix.size, `${label}.s22`);
}

function assertSameShape(a: ComplexMatrix, b: ComplexMatrix): { rows: number; cols: number } {
  const rows = a.length;
  const cols = a[0]?.length ?? 0;
  if (rows === 0 || cols === 0) throw new Error("complex matrix operation requires non-empty matrices");
  assertMatrixShape(a, rows, cols, "left matrix");
  assertMatrixShape(b, rows, cols, "right matrix");
  return { rows, cols };
}

function assertRectangularMatrix(matrix: ComplexMatrix, label: string): void {
  const cols = matrix[0]?.length ?? 0;
  if (matrix.length === 0 || cols === 0) throw new Error(`${label} must be non-empty`);
  assertMatrixShape(matrix, matrix.length, cols, label);
}

function assertMatrixShape(matrix: ComplexMatrix, rows: number, cols: number, label: string): void {
  if (matrix.length !== rows) throw new Error(`${label} row count ${matrix.length} does not match ${rows}`);
  for (let row = 0; row < rows; row += 1) {
    if (matrix[row]?.length !== cols) throw new Error(`${label} row ${row} has length ${matrix[row]?.length ?? 0}, expected ${cols}`);
  }
}

function validatePositiveSize(size: number): void {
  if (!Number.isInteger(size) || size < 1) throw new Error("scattering matrix size must be a positive integer");
}
