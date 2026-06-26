import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cneg, complex, cround, csub, type Complex } from "../complex";
import { relativePermittivityFromIndex } from "../materials";
import {
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices
} from "./scatteringMatrix";
import { identityComplexMatrix, zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  analyzeVectorRcwa2dFactorization,
  type VectorRcwa2dFactorizationDiagnostic
} from "./vectorRcwa2dFactorization";
import { buildVectorRcwa2dFoundation, type VectorRcwa2dFoundation, type VectorRcwa2dFoundationSpec } from "./vectorRcwa2dFoundation";
import {
  analyzeRectangularNormalVector2D,
  type VectorRcwa2dNormalVectorDiagnostic
} from "./vectorRcwa2dNormalVector";

export type VectorRcwa2dOperatorAssemblySpec = VectorRcwa2dFoundationSpec & {
  tolerance?: number;
};

export type VectorRcwa2dOperatorHomogeneousLimit = {
  kind: "homogeneous";
  materialId: string;
  maxEigenvalueResidual: number;
  expectedEigenvalues: Complex[];
} | {
  kind: "patterned-or-truncated";
  reason: string;
  maxEigenvalueResidual: null;
  expectedEigenvalues: [];
};

export type VectorRcwa2dOperatorAssembly = {
  schema: "emmicro.maxwell.rcwa.vector2dOperatorAssembly.v1";
  id: string;
  label: string;
  status: "operator-assembled";
  solverVersion: "emmicro.rcwa-2d.vector-operator-assembly.v0";
  operatorKind: "nonmagnetic-isotropic-fourier-modal-pq";
  foundationHash: string;
  factorizationDiagnosticHash: string;
  normalVectorDiagnosticHash: string;
  scalarMatrixSize: number;
  vectorBlockSize: number;
  tolerance: number;
  matrices: {
    p: ComplexMatrix;
    q: ComplexMatrix;
    negativePqEigenOperator: ComplexMatrix;
    negativeQpEigenOperator: ComplexMatrix;
  };
  residuals: {
    pqQpCommutatorResidual: number;
    homogeneousEigenvalueResidual: number | null;
    factorizationProductResidual: number;
    normalVectorClosedBoundaryResidual: number;
    normalVectorConjugateSymmetryResidual: number;
  };
  homogeneousLimit: VectorRcwa2dOperatorHomogeneousLimit;
  warnings: string[];
  blockedUntil: Array<"RCWA-200-vector-eigensystem" | "RCWA-210-li-factorization-validation" | "RCWA-220-2d-layer-smatrix" | "RCWA-230-2d-stack-validation">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dOperatorAssemblyLimitations = [
  "This assembles the nonmagnetic isotropic 2D Fourier-modal P/Q block operators from Kx, Ky, epsilon, and inverse-epsilon convolution matrices.",
  "It validates the homogeneous limit where -P*Q must reduce to the per-order kz^2 eigenvalue operator.",
  "It does not yet diagonalize patterned 2D layers, sort vector eigenmodes, construct a patterned layer S-matrix, or emit patterned diffraction-order fields."
] as const;

export function assembleVectorRcwa2dOperator(spec: VectorRcwa2dOperatorAssemblySpec): VectorRcwa2dOperatorAssembly {
  const foundation = buildVectorRcwa2dFoundation(spec);
  const factorization = analyzeVectorRcwa2dFactorization(spec);
  const normalVector = analyzeRectangularNormalVector2D({
    id: `${spec.id}-normal-vector`,
    label: `${spec.label} normal-vector geometry`,
    fillFactorX: spec.fillFactorX,
    fillFactorY: spec.fillFactorY,
    harmonicCountX: spec.harmonicCountX,
    harmonicCountY: spec.harmonicCountY,
    tolerance: spec.tolerance
  });
  const tolerance = spec.tolerance ?? 1e-10;
  const p = assemblePMatrix(foundation);
  const q = assembleQMatrix(foundation);
  const negativePqEigenOperator = negateComplexMatrix(multiplyComplexMatrices(p, q));
  const negativeQpEigenOperator = negateComplexMatrix(multiplyComplexMatrices(q, p));
  const homogeneousLimit = homogeneousLimitFor(spec, foundation, negativePqEigenOperator);
  const pqQpCommutatorResidual = maxComplexMatrixAbs(subtractComplexMatrices(negativePqEigenOperator, negativeQpEigenOperator));
  const residuals = {
    pqQpCommutatorResidual,
    homogeneousEigenvalueResidual: homogeneousLimit.maxEigenvalueResidual,
    factorizationProductResidual: Math.max(
      factorization.residuals.epsilonTimesInverseResidual,
      factorization.residuals.inverseTimesEpsilonResidual
    ),
    normalVectorClosedBoundaryResidual: normalVector.residuals.closedBoundaryNormalResidual,
    normalVectorConjugateSymmetryResidual: normalVector.residuals.conjugateSymmetryResidual
  };
  const warnings = warningsFor(factorization, normalVector, homogeneousLimit, pqQpCommutatorResidual, tolerance);
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dOperatorAssembly.v1" as const,
    id: spec.id,
    label: spec.label,
    status: "operator-assembled" as const,
    solverVersion: "emmicro.rcwa-2d.vector-operator-assembly.v0" as const,
    operatorKind: "nonmagnetic-isotropic-fourier-modal-pq" as const,
    foundationHash: foundation.resultHash,
    factorizationDiagnosticHash: factorization.resultHash,
    normalVectorDiagnosticHash: normalVector.resultHash,
    scalarMatrixSize: foundation.scalarMatrixSize,
    vectorBlockSize: foundation.vectorBlockSize,
    tolerance,
    matrices: {
      p,
      q,
      negativePqEigenOperator,
      negativeQpEigenOperator
    },
    residuals,
    homogeneousLimit,
    warnings,
    blockedUntil: [
      "RCWA-200-vector-eigensystem" as const,
      "RCWA-210-li-factorization-validation" as const,
      "RCWA-220-2d-layer-smatrix" as const,
      "RCWA-230-2d-stack-validation" as const
    ],
    limitations: [...vectorRcwa2dOperatorAssemblyLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      matrices: {
        p: roundComplexMatrix(draft.matrices.p),
        q: roundComplexMatrix(draft.matrices.q),
        negativePqEigenOperator: roundComplexMatrix(draft.matrices.negativePqEigenOperator),
        negativeQpEigenOperator: roundComplexMatrix(draft.matrices.negativeQpEigenOperator)
      },
      residuals: roundResiduals(draft.residuals),
      homogeneousLimit: roundHomogeneousLimit(draft.homogeneousLimit)
    }))
  };
}

function assemblePMatrix(foundation: VectorRcwa2dFoundation): ComplexMatrix {
  const kx = foundation.matrices.normalizedKxDiagonal;
  const ky = foundation.matrices.normalizedKyDiagonal;
  const inverseEpsilon = foundation.matrices.inverseEpsilonConvolution;
  const identity = identityComplexMatrix(foundation.scalarMatrixSize);
  return blockMatrix({
    topLeft: multiplyComplexMatrices(multiplyComplexMatrices(kx, inverseEpsilon), ky),
    topRight: subtractComplexMatrices(identity, multiplyComplexMatrices(multiplyComplexMatrices(kx, inverseEpsilon), kx)),
    bottomLeft: subtractComplexMatrices(multiplyComplexMatrices(multiplyComplexMatrices(ky, inverseEpsilon), ky), identity),
    bottomRight: negateComplexMatrix(multiplyComplexMatrices(multiplyComplexMatrices(ky, inverseEpsilon), kx))
  });
}

function assembleQMatrix(foundation: VectorRcwa2dFoundation): ComplexMatrix {
  const kx = foundation.matrices.normalizedKxDiagonal;
  const ky = foundation.matrices.normalizedKyDiagonal;
  const epsilon = foundation.matrices.epsilonConvolution;
  return blockMatrix({
    topLeft: multiplyComplexMatrices(kx, ky),
    topRight: subtractComplexMatrices(epsilon, multiplyComplexMatrices(kx, kx)),
    bottomLeft: subtractComplexMatrices(multiplyComplexMatrices(ky, ky), epsilon),
    bottomRight: negateComplexMatrix(multiplyComplexMatrices(ky, kx))
  });
}

function homogeneousLimitFor(
  spec: VectorRcwa2dOperatorAssemblySpec,
  foundation: VectorRcwa2dFoundation,
  negativePqEigenOperator: ComplexMatrix
): VectorRcwa2dOperatorHomogeneousLimit {
  const material = homogeneousMaterial(spec);
  if (!material) {
    return {
      kind: "patterned-or-truncated",
      reason: "The rectangular inclusion does not fill an all-background/all-inclusion homogeneous unit cell.",
      maxEigenvalueResidual: null,
      expectedEigenvalues: []
    };
  }
  const epsilon = relativePermittivityFromIndex(material.refractiveIndex);
  const expectedEigenvalues = foundation.transverseWavevectors.map((wavevector) => csub(
    epsilon,
    complex(wavevector.normalizedKx * wavevector.normalizedKx + wavevector.normalizedKy * wavevector.normalizedKy)
  ));
  const expected = zeroComplexMatrix(foundation.vectorBlockSize, foundation.vectorBlockSize);
  for (let index = 0; index < foundation.scalarMatrixSize; index += 1) {
    expected[index]![index] = expectedEigenvalues[index]!;
    expected[index + foundation.scalarMatrixSize]![index + foundation.scalarMatrixSize] = expectedEigenvalues[index]!;
  }
  return {
    kind: "homogeneous",
    materialId: material.id,
    maxEigenvalueResidual: maxComplexMatrixAbs(subtractComplexMatrices(negativePqEigenOperator, expected)),
    expectedEigenvalues
  };
}

function homogeneousMaterial(spec: VectorRcwa2dOperatorAssemblySpec): VectorRcwa2dFoundationSpec["inclusionMaterial"] | null {
  if (sameMaterial(spec.inclusionMaterial, spec.backgroundMaterial)) return spec.inclusionMaterial;
  if (approximately(spec.fillFactorX, 1) && approximately(spec.fillFactorY, 1)) return spec.inclusionMaterial;
  if (approximately(spec.fillFactorX, 0) || approximately(spec.fillFactorY, 0)) return spec.backgroundMaterial;
  return null;
}

function warningsFor(
  factorization: VectorRcwa2dFactorizationDiagnostic,
  normalVector: VectorRcwa2dNormalVectorDiagnostic,
  homogeneousLimit: VectorRcwa2dOperatorHomogeneousLimit,
  pqQpCommutatorResidual: number,
  tolerance: number
): string[] {
  const warnings = [
    ...factorization.warnings.map((warning) => `factorization: ${warning}`),
    ...normalVector.warnings.map((warning) => `normal-vector: ${warning}`)
  ];
  if (homogeneousLimit.kind === "homogeneous" && homogeneousLimit.maxEigenvalueResidual > tolerance) {
    warnings.push(`homogeneous operator eigenvalue residual ${homogeneousLimit.maxEigenvalueResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (homogeneousLimit.kind === "homogeneous" && pqQpCommutatorResidual > tolerance) {
    warnings.push(`homogeneous -P*Q/-Q*P commutator residual ${pqQpCommutatorResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  return warnings;
}

function blockMatrix(input: {
  topLeft: ComplexMatrix;
  topRight: ComplexMatrix;
  bottomLeft: ComplexMatrix;
  bottomRight: ComplexMatrix;
}): ComplexMatrix {
  const size = input.topLeft.length;
  const output = zeroComplexMatrix(size * 2, size * 2);
  setBlock(output, 0, 0, input.topLeft);
  setBlock(output, 0, size, input.topRight);
  setBlock(output, size, 0, input.bottomLeft);
  setBlock(output, size, size, input.bottomRight);
  return output;
}

function setBlock(target: ComplexMatrix, rowOffset: number, colOffset: number, block: ComplexMatrix): void {
  for (let row = 0; row < block.length; row += 1) {
    for (let col = 0; col < block[row]!.length; col += 1) {
      target[row + rowOffset]![col + colOffset] = block[row]![col]!;
    }
  }
}

function negateComplexMatrix(input: ComplexMatrix): ComplexMatrix {
  return input.map((row) => row.map(cneg));
}

function sameMaterial(a: VectorRcwa2dFoundationSpec["inclusionMaterial"], b: VectorRcwa2dFoundationSpec["inclusionMaterial"]): boolean {
  return Math.abs(a.refractiveIndex.n - b.refractiveIndex.n) < 1e-14
    && Math.abs(a.refractiveIndex.k - b.refractiveIndex.k) < 1e-14;
}

function approximately(value: number, target: number): boolean {
  return Math.abs(value - target) < 1e-14;
}

function roundResiduals(residuals: VectorRcwa2dOperatorAssembly["residuals"]): VectorRcwa2dOperatorAssembly["residuals"] {
  return {
    pqQpCommutatorResidual: round(residuals.pqQpCommutatorResidual),
    homogeneousEigenvalueResidual: residuals.homogeneousEigenvalueResidual === null ? null : round(residuals.homogeneousEigenvalueResidual),
    factorizationProductResidual: round(residuals.factorizationProductResidual),
    normalVectorClosedBoundaryResidual: round(residuals.normalVectorClosedBoundaryResidual),
    normalVectorConjugateSymmetryResidual: round(residuals.normalVectorConjugateSymmetryResidual)
  };
}

function roundHomogeneousLimit(limit: VectorRcwa2dOperatorHomogeneousLimit): VectorRcwa2dOperatorHomogeneousLimit {
  if (limit.kind === "patterned-or-truncated") return limit;
  return {
    ...limit,
    maxEigenvalueResidual: round(limit.maxEigenvalueResidual),
    expectedEigenvalues: limit.expectedEigenvalues.map((value) => cround(value))
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
