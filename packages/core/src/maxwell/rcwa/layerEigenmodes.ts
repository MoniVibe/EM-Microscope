import { cadd, cmul, complex, csqrt, csub, type Complex } from "../complex";
import type { ComplexMatrix } from "./rcwaMath";
import {
  complexMatrixFromReal,
  complexQrEigenDecomposition,
  complexReal,
  identityComplexMatrix,
  jacobiRealSymmetricEigenDecomposition,
  solveComplexLinearSystem,
  zeroComplexMatrix
} from "./rcwaMath";

export type RcwaLayerEigenmodes = {
  eigenvalues: Complex[];
  q: Complex[];
  electricEigenvectors: ComplexMatrix;
  method: "real-symmetric-jacobi" | "generalized-real-symmetric-jacobi" | "complex-shifted-qr";
  sweeps: number;
  maxOffDiagonal: number;
};

export function solveTeLayerEigenmodes(input: {
  epsilonConvolution: ComplexMatrix;
  normalizedKx: readonly number[];
  tolerance?: number;
}): RcwaLayerEigenmodes {
  const size = input.normalizedKx.length;
  if (input.epsilonConvolution.length !== size) throw new Error("epsilon convolution matrix size must match harmonics");
  if (matrixHasImaginaryPart(input.epsilonConvolution, input.tolerance ?? 1e-11)) {
    return solveComplexTeLayerEigenmodes(input);
  }
  const realMatrix: number[][] = [];
  for (let row = 0; row < size; row += 1) {
    const matrixRow = input.epsilonConvolution[row];
    if (!matrixRow || matrixRow.length !== size) throw new Error("epsilon convolution matrix must be square");
    realMatrix[row] = [];
    for (let col = 0; col < size; col += 1) {
      const diagonalCorrection = row === col ? input.normalizedKx[row]! * input.normalizedKx[row]! : 0;
      realMatrix[row]![col] = complexReal(matrixRow[col]!, input.tolerance ?? 1e-11) - diagonalCorrection;
    }
  }
  const decomposition = jacobiRealSymmetricEigenDecomposition(realMatrix, input.tolerance ?? 1e-12, 200);
  const eigenvalues = decomposition.eigenvalues.map((value) => complex(value));
  return {
    eigenvalues,
    q: eigenvalues.map((value) => csqrt(value)),
    electricEigenvectors: complexMatrixFromReal(decomposition.eigenvectors),
    method: "real-symmetric-jacobi",
    sweeps: decomposition.sweeps,
    maxOffDiagonal: decomposition.maxOffDiagonal
  };
}

function solveComplexTeLayerEigenmodes(input: {
  epsilonConvolution: ComplexMatrix;
  normalizedKx: readonly number[];
  tolerance?: number;
}): RcwaLayerEigenmodes {
  const size = input.normalizedKx.length;
  const operator = zeroComplexMatrix(size, size);
  for (let row = 0; row < size; row += 1) {
    const matrixRow = input.epsilonConvolution[row];
    if (!matrixRow || matrixRow.length !== size) throw new Error("epsilon convolution matrix must be square");
    for (let col = 0; col < size; col += 1) {
      const diagonalCorrection = row === col ? input.normalizedKx[row]! * input.normalizedKx[row]! : 0;
      operator[row]![col] = {
        re: matrixRow[col]!.re - diagonalCorrection,
        im: matrixRow[col]!.im
      };
    }
  }
  const decomposition = complexQrEigenDecomposition(operator, input.tolerance ?? 1e-10, 1000);
  return {
    eigenvalues: decomposition.eigenvalues,
    q: decomposition.eigenvalues.map((value) => csqrt(value)),
    electricEigenvectors: decomposition.eigenvectors,
    method: "complex-shifted-qr",
    sweeps: decomposition.iterations,
    maxOffDiagonal: decomposition.offDiagonalNorm
  };
}

export function solveTmLayerEigenmodes(input: {
  inverseEpsilonConvolution: ComplexMatrix;
  normalizedKx: readonly number[];
  tolerance?: number;
}): RcwaLayerEigenmodes {
  const size = input.normalizedKx.length;
  if (input.inverseEpsilonConvolution.length !== size) throw new Error("inverse-epsilon convolution matrix size must match harmonics");
  if (matrixHasImaginaryPart(input.inverseEpsilonConvolution, input.tolerance ?? 1e-11)) {
    return solveComplexTmLayerEigenmodes(input);
  }
  const epsInv = complexMatrixToReal(input.inverseEpsilonConvolution, size, input.tolerance ?? 1e-11);
  const b = identityRealMatrix(size);
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const targetRow = b[row];
      if (!targetRow) throw new Error("internal TM operator row missing");
      targetRow[col] = targetRow[col]! - input.normalizedKx[row]! * epsInv[row]![col]! * input.normalizedKx[col]!;
    }
  }

  // EpsInv * d2H/dz2 + (I - Kx EpsInv Kx)H = 0 gives
  // (I - Kx EpsInv Kx)H = q^2 EpsInv H.
  // EpsInv is symmetric positive definite for lossless isotropic media, so
  // Cholesky reduces this to a symmetric standard eigenproblem.
  const cholesky = choleskyLower(epsInv);
  const transformed = solveLowerMatrix(cholesky, multiplyRightByInverseLowerTranspose(b, cholesky));
  symmetrizeInPlace(transformed);
  const decomposition = jacobiRealSymmetricEigenDecomposition(transformed, input.tolerance ?? 1e-12, 240);
  const eigenvectors = backSubstituteUpperMatrix(transpose(cholesky), decomposition.eigenvectors);
  normalizeColumnsInPlace(eigenvectors);
  const eigenvalues = decomposition.eigenvalues.map((value) => complex(value));
  return {
    eigenvalues,
    q: eigenvalues.map((value) => csqrt(value)),
    electricEigenvectors: complexMatrixFromReal(eigenvectors),
    method: "generalized-real-symmetric-jacobi",
    sweeps: decomposition.sweeps,
    maxOffDiagonal: decomposition.maxOffDiagonal
  };
}

function solveComplexTmLayerEigenmodes(input: {
  inverseEpsilonConvolution: ComplexMatrix;
  normalizedKx: readonly number[];
  tolerance?: number;
}): RcwaLayerEigenmodes {
  const size = input.normalizedKx.length;
  const epsInv = cloneSquareComplexMatrix(input.inverseEpsilonConvolution, size, "inverse-epsilon convolution matrix");
  const b = identityComplexMatrix(size);
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const kxProduct = input.normalizedKx[row]! * input.normalizedKx[col]!;
      b[row]![col] = csub(b[row]![col]!, {
        re: epsInv[row]![col]!.re * kxProduct,
        im: epsInv[row]![col]!.im * kxProduct
      });
    }
  }

  // Complex TM uses the same generalized equation as the lossless path:
  // (I - Kx EpsInv Kx)H = q^2 EpsInv H. EpsInv is no longer Hermitian
  // positive definite, so Cholesky is not valid; invert EpsInv directly and
  // solve the standard complex operator EpsInv^{-1}(I - Kx EpsInv Kx).
  const operator = multiplyComplexMatrices(invertComplexMatrix(epsInv), b);
  const decomposition = complexQrEigenDecomposition(operator, input.tolerance ?? 1e-10, 1200);
  return {
    eigenvalues: decomposition.eigenvalues,
    q: decomposition.eigenvalues.map((value) => csqrt(value)),
    electricEigenvectors: decomposition.eigenvectors,
    method: "complex-shifted-qr",
    sweeps: decomposition.iterations,
    maxOffDiagonal: decomposition.offDiagonalNorm
  };
}

function complexMatrixToReal(matrix: ComplexMatrix, size: number, tolerance: number): number[][] {
  if (matrix.length !== size) throw new Error("matrix size must match harmonics");
  return matrix.map((row) => {
    if (row.length !== size) throw new Error("matrix must be square");
    return row.map((value) => complexReal(value, tolerance));
  });
}

function matrixHasImaginaryPart(matrix: ComplexMatrix, tolerance: number): boolean {
  return matrix.some((row) => row.some((value) => Math.abs(value.im) > tolerance));
}

function cloneSquareComplexMatrix(matrix: ComplexMatrix, size: number, label: string): ComplexMatrix {
  if (matrix.length !== size) throw new Error(`${label} size must match harmonics`);
  return matrix.map((row) => {
    if (row.length !== size) throw new Error(`${label} must be square`);
    return row.map((value) => complex(value.re, value.im));
  });
}

function multiplyComplexMatrices(a: ComplexMatrix, b: ComplexMatrix): ComplexMatrix {
  const rows = a.length;
  const inner = a[0]?.length ?? 0;
  const cols = b[0]?.length ?? 0;
  if (rows === 0 || inner === 0 || b.length !== inner || cols === 0) throw new Error("complex matrix multiply dimension mismatch");
  const output = zeroComplexMatrix(rows, cols);
  for (let row = 0; row < rows; row += 1) {
    if (a[row]?.length !== inner) throw new Error("left complex matrix must be rectangular");
    for (let col = 0; col < cols; col += 1) {
      let sum = complex(0);
      for (let k = 0; k < inner; k += 1) {
        if (b[k]?.length !== cols) throw new Error("right complex matrix must be rectangular");
        sum = cadd(sum, cmul(a[row]![k]!, b[k]![col]!));
      }
      output[row]![col] = sum;
    }
  }
  return output;
}

function invertComplexMatrix(input: ComplexMatrix): ComplexMatrix {
  const size = input.length;
  if (size === 0) throw new Error("complex matrix inverse requires a non-empty square matrix");
  const matrix = cloneSquareComplexMatrix(input, size, "matrix to invert");
  const identity = identityComplexMatrix(size);
  const inverse = zeroComplexMatrix(size, size);
  for (let col = 0; col < size; col += 1) {
    const solution = solveComplexLinearSystem(matrix, identity.map((row) => row[col]!));
    for (let row = 0; row < size; row += 1) inverse[row]![col] = solution[row]!;
  }
  return inverse;
}

function identityRealMatrix(size: number): number[][] {
  return Array.from({ length: size }, (_, row) => Array.from({ length: size }, (__, col) => row === col ? 1 : 0));
}

function choleskyLower(matrix: number[][]): number[][] {
  const n = matrix.length;
  const output = Array.from({ length: n }, () => Array.from({ length: n }, () => 0));
  for (let row = 0; row < n; row += 1) {
    for (let col = 0; col <= row; col += 1) {
      let sum = matrix[row]![col]!;
      for (let k = 0; k < col; k += 1) sum -= output[row]![k]! * output[col]![k]!;
      if (row === col) {
        if (sum <= 0 || !Number.isFinite(sum)) throw new Error("inverse-epsilon convolution is not positive definite");
        output[row]![col] = Math.sqrt(sum);
      } else {
        output[row]![col] = sum / output[col]![col]!;
      }
    }
  }
  return output;
}

function solveLowerMatrix(lower: number[][], rhs: number[][]): number[][] {
  return rhs.map((__, col) => solveLowerVector(lower, rhs.map((row) => row[col]!))).reduce((columns, vector) => {
    for (let row = 0; row < vector.length; row += 1) {
      (columns[row] ??= []).push(vector[row]!);
    }
    return columns;
  }, [] as number[][]);
}

function multiplyRightByInverseLowerTranspose(matrix: number[][], lower: number[][]): number[][] {
  const upper = transpose(lower);
  const output = Array.from({ length: matrix.length }, () => Array.from({ length: matrix.length }, () => 0));
  for (let row = 0; row < matrix.length; row += 1) {
    const solved = solveUpperVector(upper, matrix[row]!);
    output[row] = solved;
  }
  return output;
}

function backSubstituteUpperMatrix(upper: number[][], rhs: number[][]): number[][] {
  return rhs.map((__, col) => solveUpperVector(upper, rhs.map((row) => row[col]!))).reduce((columns, vector) => {
    for (let row = 0; row < vector.length; row += 1) {
      (columns[row] ??= []).push(vector[row]!);
    }
    return columns;
  }, [] as number[][]);
}

function solveLowerVector(lower: number[][], rhs: number[]): number[] {
  const output = Array.from({ length: rhs.length }, () => 0);
  for (let row = 0; row < rhs.length; row += 1) {
    let sum = rhs[row]!;
    for (let col = 0; col < row; col += 1) sum -= lower[row]![col]! * output[col]!;
    output[row] = sum / lower[row]![row]!;
  }
  return output;
}

function solveUpperVector(upper: number[][], rhs: number[]): number[] {
  const output = Array.from({ length: rhs.length }, () => 0);
  for (let row = rhs.length - 1; row >= 0; row -= 1) {
    let sum = rhs[row]!;
    for (let col = row + 1; col < rhs.length; col += 1) sum -= upper[row]![col]! * output[col]!;
    output[row] = sum / upper[row]![row]!;
  }
  return output;
}

function transpose(matrix: number[][]): number[][] {
  return matrix[0]!.map((__, col) => matrix.map((row) => row[col]!));
}

function symmetrizeInPlace(matrix: number[][]): void {
  for (let row = 0; row < matrix.length; row += 1) {
    for (let col = row + 1; col < matrix.length; col += 1) {
      const value = 0.5 * (matrix[row]![col]! + matrix[col]![row]!);
      matrix[row]![col] = value;
      matrix[col]![row] = value;
    }
  }
}

function normalizeColumnsInPlace(matrix: number[][]): void {
  const columnCount = matrix[0]?.length ?? 0;
  for (let col = 0; col < columnCount; col += 1) {
    const norm = Math.hypot(...matrix.map((row) => row[col]!));
    if (norm <= 0) continue;
    for (const row of matrix) row[col] = row[col]! / norm;
  }
}
