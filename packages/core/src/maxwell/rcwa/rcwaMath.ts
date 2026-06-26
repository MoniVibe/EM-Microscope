import {
  cabs,
  cabs2,
  cadd,
  cconj,
  cdiv,
  cmul,
  complex,
  cscale,
  csub,
  type Complex
} from "../complex";

export type ComplexMatrix = Complex[][];

export function zeroComplexMatrix(rows: number, cols: number): ComplexMatrix {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => complex(0)));
}

export function identityComplexMatrix(size: number): ComplexMatrix {
  const output = zeroComplexMatrix(size, size);
  for (let index = 0; index < size; index += 1) output[index]![index] = complex(1);
  return output;
}

export function complexMatrixFromReal(input: number[][]): ComplexMatrix {
  return input.map((row) => row.map((value) => complex(value)));
}

export function complexExpI(value: Complex): Complex {
  const attenuation = Math.exp(-value.im);
  return complex(attenuation * Math.cos(value.re), attenuation * Math.sin(value.re));
}

export function solveComplexLinearSystem(matrix: ComplexMatrix, rhs: Complex[]): Complex[] {
  const n = matrix.length;
  if (n === 0 || rhs.length !== n) throw new Error("complex linear solve requires a square matrix and matching RHS");
  const augmented = matrix.map((row, rowIndex) => {
    if (row.length !== n) throw new Error("complex linear solve requires a square matrix");
    return [...row.map((value) => complex(value.re, value.im)), complex(rhs[rowIndex]!.re, rhs[rowIndex]!.im)];
  });

  for (let pivot = 0; pivot < n; pivot += 1) {
    let pivotRow = pivot;
    let pivotMagnitude = cabs(augmented[pivot]![pivot]!);
    for (let row = pivot + 1; row < n; row += 1) {
      const magnitude = cabs(augmented[row]![pivot]!);
      if (magnitude > pivotMagnitude) {
        pivotMagnitude = magnitude;
        pivotRow = row;
      }
    }
    if (pivotMagnitude < 1e-14) throw new Error("complex linear solve encountered a singular or ill-conditioned pivot");
    if (pivotRow !== pivot) {
      const temp = augmented[pivot]!;
      augmented[pivot] = augmented[pivotRow]!;
      augmented[pivotRow] = temp;
    }

    const pivotValue = augmented[pivot]![pivot]!;
    for (let col = pivot; col <= n; col += 1) {
      augmented[pivot]![col] = cdiv(augmented[pivot]![col]!, pivotValue);
    }
    for (let row = 0; row < n; row += 1) {
      if (row === pivot) continue;
      const factor = augmented[row]![pivot]!;
      if (cabs(factor) === 0) continue;
      for (let col = pivot; col <= n; col += 1) {
        augmented[row]![col] = csub(augmented[row]![col]!, cmul(factor, augmented[pivot]![col]!));
      }
    }
  }

  return augmented.map((row) => row[n]!);
}

export type RealSymmetricEigenDecomposition = {
  eigenvalues: number[];
  eigenvectors: number[][];
  sweeps: number;
  maxOffDiagonal: number;
};

export type ComplexEigenDecomposition = {
  eigenvalues: Complex[];
  eigenvectors: ComplexMatrix;
  iterations: number;
  offDiagonalNorm: number;
  method: "complex-shifted-qr";
};

export function jacobiRealSymmetricEigenDecomposition(input: number[][], tolerance = 1e-12, maxSweeps = 100): RealSymmetricEigenDecomposition {
  const n = input.length;
  if (n === 0) throw new Error("Jacobi eigensolver requires a non-empty matrix");
  const a = input.map((row) => {
    if (row.length !== n) throw new Error("Jacobi eigensolver requires a square matrix");
    return [...row];
  });
  for (let row = 0; row < n; row += 1) {
    for (let col = row + 1; col < n; col += 1) {
      if (Math.abs(a[row]![col]! - a[col]![row]!) > 1e-10) throw new Error("Jacobi eigensolver requires a real symmetric matrix");
    }
  }
  const v = identityRealMatrix(n);
  let sweeps = 0;
  let maxOffDiagonal = largestOffDiagonal(a).magnitude;
  while (maxOffDiagonal > tolerance && sweeps < maxSweeps) {
    const { row: p, col: q } = largestOffDiagonal(a);
    const app = a[p]![p]!;
    const aqq = a[q]![q]!;
    const apq = a[p]![q]!;
    const tau = (aqq - app) / (2 * apq);
    const t = Math.sign(tau || 1) / (Math.abs(tau) + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    for (let k = 0; k < n; k += 1) {
      if (k === p || k === q) continue;
      const akp = a[k]![p]!;
      const akq = a[k]![q]!;
      a[k]![p] = c * akp - s * akq;
      a[p]![k] = a[k]![p]!;
      a[k]![q] = s * akp + c * akq;
      a[q]![k] = a[k]![q]!;
    }
    a[p]![p] = c * c * app - 2 * s * c * apq + s * s * aqq;
    a[q]![q] = s * s * app + 2 * s * c * apq + c * c * aqq;
    a[p]![q] = 0;
    a[q]![p] = 0;

    for (let k = 0; k < n; k += 1) {
      const vkp = v[k]![p]!;
      const vkq = v[k]![q]!;
      v[k]![p] = c * vkp - s * vkq;
      v[k]![q] = s * vkp + c * vkq;
    }
    sweeps += 1;
    maxOffDiagonal = largestOffDiagonal(a).magnitude;
  }
  if (maxOffDiagonal > tolerance) throw new Error("Jacobi eigensolver did not converge");

  const eigenvalues = a.map((row, index) => row[index]!);
  const order = eigenvalues.map((value, index) => ({ value, index })).sort((left, right) => right.value - left.value);
  return {
    eigenvalues: order.map((item) => item.value),
    eigenvectors: v.map((row) => order.map((item) => row[item.index]!)),
    sweeps,
    maxOffDiagonal
  };
}

export function complexQrEigenDecomposition(input: ComplexMatrix, tolerance = 1e-10, maxIterations = 800): ComplexEigenDecomposition {
  const n = input.length;
  if (n === 0) throw new Error("complex QR eigensolver requires a non-empty matrix");
  let a = cloneComplexMatrix(input);
  if (a.some((row) => row.length !== n)) throw new Error("complex QR eigensolver requires a square matrix");
  if (offDiagonalNorm(a) <= tolerance) {
    return {
      eigenvalues: a.map((row, index) => row[index]!),
      eigenvectors: identityComplexMatrix(n),
      iterations: 0,
      offDiagonalNorm: offDiagonalNorm(a),
      method: "complex-shifted-qr"
    };
  }

  let iterations = 0;
  let residual = offDiagonalNorm(a);
  while (residual > tolerance && iterations < maxIterations) {
    const shift = a[n - 1]![n - 1]!;
    const shifted = subtractDiagonalShift(a, shift);
    const { q, r } = complexQrDecomposition(shifted);
    a = addDiagonalShift(multiplyComplexMatrices(r, q), shift);
    residual = offDiagonalNorm(a);
    iterations += 1;
  }

  const eigenvalues = a.map((row, index) => row[index]!);
  return {
    eigenvalues,
    eigenvectors: eigenvectorsByInverseIteration(input, eigenvalues),
    iterations,
    offDiagonalNorm: residual,
    method: "complex-shifted-qr"
  };
}

export function maxComplexAbs(values: Complex[]): number {
  return values.reduce((max, value) => Math.max(max, cabs(value)), 0);
}

export function complexReal(value: Complex, tolerance = 1e-12): number {
  if (Math.abs(value.im) > tolerance) throw new Error(`expected a real complex value, got ${value.re}+${value.im}i`);
  return value.re;
}

export function cexpPhase(scale: number, value: Complex): Complex {
  return complexExpI(cscale(value, scale));
}

export function addInto(target: ComplexMatrix, row: number, col: number, value: Complex): void {
  target[row]![col] = cadd(target[row]![col]!, value);
}

function identityRealMatrix(size: number): number[][] {
  return Array.from({ length: size }, (_, row) => Array.from({ length: size }, (__, col) => row === col ? 1 : 0));
}

function cloneComplexMatrix(input: ComplexMatrix): ComplexMatrix {
  return input.map((row) => row.map((value) => complex(value.re, value.im)));
}

function subtractDiagonalShift(input: ComplexMatrix, shift: Complex): ComplexMatrix {
  return input.map((row, rowIndex) => row.map((value, colIndex) => rowIndex === colIndex ? csub(value, shift) : value));
}

function addDiagonalShift(input: ComplexMatrix, shift: Complex): ComplexMatrix {
  return input.map((row, rowIndex) => row.map((value, colIndex) => rowIndex === colIndex ? cadd(value, shift) : value));
}

function multiplyComplexMatrices(a: ComplexMatrix, b: ComplexMatrix): ComplexMatrix {
  const rows = a.length;
  const cols = b[0]?.length ?? 0;
  const inner = b.length;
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

function complexQrDecomposition(input: ComplexMatrix): { q: ComplexMatrix; r: ComplexMatrix } {
  const n = input.length;
  const qColumns: Complex[][] = [];
  const r = zeroComplexMatrix(n, n);
  for (let col = 0; col < n; col += 1) {
    let vector = input.map((row) => row[col]!);
    for (let basis = 0; basis < col; basis += 1) {
      const qBasis = qColumns[basis]!;
      const projection = complexInnerProduct(qBasis, vector);
      r[basis]![col] = projection;
      vector = vector.map((value, index) => csub(value, cmul(projection, qBasis[index]!)));
    }
    const norm = Math.sqrt(vector.reduce((sum, value) => sum + cabs2(value), 0));
    if (norm < 1e-14) {
      const fallback = Array.from({ length: n }, (_, index) => complex(index === col ? 1 : 0));
      qColumns[col] = fallback;
      r[col]![col] = complex(0);
      continue;
    }
    r[col]![col] = complex(norm);
    qColumns[col] = vector.map((value) => cscale(value, 1 / norm));
  }
  const q = zeroComplexMatrix(n, n);
  for (let col = 0; col < n; col += 1) {
    for (let row = 0; row < n; row += 1) {
      q[row]![col] = qColumns[col]![row]!;
    }
  }
  return { q, r };
}

function complexInnerProduct(a: Complex[], b: Complex[]): Complex {
  return a.reduce((sum, value, index) => cadd(sum, cmul(cconj(value), b[index]!)), complex(0));
}

function offDiagonalNorm(input: ComplexMatrix): number {
  let sum = 0;
  for (let row = 0; row < input.length; row += 1) {
    for (let col = 0; col < input.length; col += 1) {
      if (row !== col) sum += cabs2(input[row]![col]!);
    }
  }
  return Math.sqrt(sum);
}

function eigenvectorsByInverseIteration(matrix: ComplexMatrix, eigenvalues: Complex[]): ComplexMatrix {
  const n = matrix.length;
  const columns = eigenvalues.map((eigenvalue, eigenIndex) => {
    let vector = Array.from({ length: n }, (_, index) => complex(index === eigenIndex ? 1 : 0));
    const shifted = matrix.map((row, rowIndex) => row.map((value, colIndex) => {
      if (rowIndex !== colIndex) return value;
      return csub(value, eigenvalue);
    }));
    for (let row = 0; row < n; row += 1) {
      shifted[row]![row] = cadd(shifted[row]![row]!, complex(1e-10, 1e-10));
    }
    for (let iteration = 0; iteration < 8; iteration += 1) {
      try {
        vector = normalizeComplexVector(solveComplexLinearSystem(shifted, vector));
      } catch {
        break;
      }
    }
    return normalizeComplexVector(vector);
  });
  const output = zeroComplexMatrix(n, n);
  for (let col = 0; col < n; col += 1) {
    for (let row = 0; row < n; row += 1) {
      output[row]![col] = columns[col]![row]!;
    }
  }
  return output;
}

function normalizeComplexVector(input: Complex[]): Complex[] {
  const norm = Math.sqrt(input.reduce((sum, value) => sum + cabs2(value), 0));
  if (norm <= 0 || !Number.isFinite(norm)) return input;
  return input.map((value) => cscale(value, 1 / norm));
}

function largestOffDiagonal(matrix: number[][]): { row: number; col: number; magnitude: number } {
  let row = 0;
  let col = Math.min(1, matrix.length - 1);
  let magnitude = 0;
  for (let r = 0; r < matrix.length; r += 1) {
    for (let c = r + 1; c < matrix.length; c += 1) {
      const candidate = Math.abs(matrix[r]![c]!);
      if (candidate > magnitude) {
        magnitude = candidate;
        row = r;
        col = c;
      }
    }
  }
  return { row, col, magnitude };
}
