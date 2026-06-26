import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cround } from "../complex";
import { identityComplexMatrix, solveComplexLinearSystem, zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  invertComplexMatrix,
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices
} from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dAdmittanceBasis,
  type VectorRcwa2dAdmittanceBasisDiagnostic,
  type VectorRcwa2dAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dAdmittanceBasis";
import {
  diagnoseVectorRcwa2dInterfaceMatchingFromBases,
  type VectorRcwa2dInterfaceScatteringBlocks
} from "./vectorRcwa2dInterfaceMatching";

export type VectorRcwa2dBiorthogonalInterfaceMatchingSpec = {
  id: string;
  label: string;
  left: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  right: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  biorthogonalInterfaceTolerance?: number;
};

export type VectorRcwa2dBiorthogonalInterfaceMatchingFromBasesSpec = {
  id: string;
  label: string;
  left: VectorRcwa2dAdmittanceBasisDiagnostic;
  right: VectorRcwa2dAdmittanceBasisDiagnostic;
  biorthogonalInterfaceTolerance?: number;
};

export type VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalInterfaceMatchingDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-biorthogonal-interface-matching-diagnostic.v0";
  method: "dual-electric-magnetic-projected-interface-continuity";
  leftAdmittanceBasisHash: string;
  rightAdmittanceBasisHash: string;
  referenceInterfaceMatchingHash: string;
  assemblyKind: "homogeneous-self-interface" | "homogeneous-interface" | "patterned-or-truncated-interface";
  vectorBlockSize: number;
  biorthogonalInterfaceTolerance: number;
  matrices: {
    leftProjectedSystem: ComplexMatrix;
    leftProjectedRhs: ComplexMatrix;
    rightProjectedSystem: ComplexMatrix;
    rightProjectedRhs: ComplexMatrix;
    electricLeftToRightDualOverlap: ComplexMatrix;
    magneticLeftToRightDualOverlap: ComplexMatrix;
    electricRightToLeftDualOverlap: ComplexMatrix;
    magneticRightToLeftDualOverlap: ComplexMatrix;
  };
  scattering: VectorRcwa2dInterfaceScatteringBlocks;
  residuals: {
    leftProjectedEquationResidual: number;
    rightProjectedEquationResidual: number;
    dualProjectionAgreementResidual: number;
    referenceScatteringResidual: number;
    directReferenceSystemConditionNumber: number;
    leftProjectedSystemConditionNumber: number;
    rightProjectedSystemConditionNumber: number;
    selfInterfaceReflectionResidual: number | null;
    selfInterfaceTransmissionResidual: number | null;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-216-biorthogonal-interface-matching" | "RCWA-237-li-factorized-mode-tracking" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dBiorthogonalInterfaceMatchingLimitations = [
  "This solves 2D vector interface continuity after projecting the electric and magnetic equations through W^-1 and V^-1 dual bases.",
  "It compares left-projected and right-projected interface solves against each other and against the direct modal continuity solve.",
  "Patterned use remains diagnostic-only until the dual bases are tied to Li-factorized left/right eigenvectors and validated against external patterned order benchmarks."
] as const;

export function diagnoseVectorRcwa2dBiorthogonalInterfaceMatching(
  spec: VectorRcwa2dBiorthogonalInterfaceMatchingSpec
): VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic {
  const left = diagnoseVectorRcwa2dAdmittanceBasis(spec.left);
  const right = diagnoseVectorRcwa2dAdmittanceBasis(spec.right);
  return diagnoseVectorRcwa2dBiorthogonalInterfaceMatchingFromBases({
    id: spec.id,
    label: spec.label,
    left,
    right,
    biorthogonalInterfaceTolerance: spec.biorthogonalInterfaceTolerance
  });
}

export function diagnoseVectorRcwa2dBiorthogonalInterfaceMatchingFromBases(
  spec: VectorRcwa2dBiorthogonalInterfaceMatchingFromBasesSpec
): VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic {
  const { left, right } = spec;
  validateCompatibleBases(left, right);
  const size = left.vectorBlockSize;
  const biorthogonalInterfaceTolerance = spec.biorthogonalInterfaceTolerance
    ?? Math.max(left.admittanceTolerance, right.admittanceTolerance);
  const reference = diagnoseVectorRcwa2dInterfaceMatchingFromBases({
    id: `${spec.id}-direct-reference`,
    label: `${spec.label} direct reference`,
    left,
    right,
    tolerance: biorthogonalInterfaceTolerance
  });
  const overlaps = overlapMatrices(left, right);
  const leftProjected = leftProjectedSystem(overlaps.electricLeftToRightDualOverlap, overlaps.magneticLeftToRightDualOverlap);
  const rightProjected = rightProjectedSystem(overlaps.electricRightToLeftDualOverlap, overlaps.magneticRightToLeftDualOverlap);
  const leftSolved = solveMatrixColumns(leftProjected.system, leftProjected.rhs);
  const rightSolved = solveMatrixColumns(rightProjected.system, rightProjected.rhs);
  const leftScattering = scatteringFromSolved(leftSolved, size);
  const rightScattering = scatteringFromSolved(rightSolved, size);
  const sameInterface = left.resultHash === right.resultHash;
  const assemblyKind = sameInterface && left.assemblyKind === "homogeneous"
    ? "homogeneous-self-interface" as const
    : left.assemblyKind === "homogeneous" && right.assemblyKind === "homogeneous"
      ? "homogeneous-interface" as const
      : "patterned-or-truncated-interface" as const;
  const residuals = {
    leftProjectedEquationResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(leftProjected.system, leftSolved), leftProjected.rhs)),
    rightProjectedEquationResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(rightProjected.system, rightSolved), rightProjected.rhs)),
    dualProjectionAgreementResidual: scatteringResidual(leftScattering, rightScattering),
    referenceScatteringResidual: scatteringResidual(leftScattering, reference.scattering),
    directReferenceSystemConditionNumber: reference.residuals.interfaceSystemConditionNumber,
    leftProjectedSystemConditionNumber: conditionNumberOrInfinity(leftProjected.system),
    rightProjectedSystemConditionNumber: conditionNumberOrInfinity(rightProjected.system),
    selfInterfaceReflectionResidual: sameInterface
      ? Math.max(maxComplexMatrixAbs(leftScattering.s11), maxComplexMatrixAbs(leftScattering.s22))
      : null,
    selfInterfaceTransmissionResidual: sameInterface
      ? Math.max(
          maxComplexMatrixAbs(subtractComplexMatrices(leftScattering.s12, identityComplexMatrix(size))),
          maxComplexMatrixAbs(subtractComplexMatrices(leftScattering.s21, identityComplexMatrix(size)))
        )
      : null,
    patternedProductionBlocker: assemblyKind === "patterned-or-truncated-interface" ? 1 : 0
  };
  const warnings = [
    ...prefixedWarnings("left", left.warnings),
    ...prefixedWarnings("right", right.warnings),
    ...prefixedWarnings("direct-reference", reference.warnings),
    ...residualWarnings(residuals, biorthogonalInterfaceTolerance),
    ...patternedWarnings(assemblyKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalInterfaceMatchingDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-biorthogonal-interface-matching-diagnostic.v0" as const,
    method: "dual-electric-magnetic-projected-interface-continuity" as const,
    leftAdmittanceBasisHash: left.resultHash,
    rightAdmittanceBasisHash: right.resultHash,
    referenceInterfaceMatchingHash: reference.resultHash,
    assemblyKind,
    vectorBlockSize: size,
    biorthogonalInterfaceTolerance,
    matrices: {
      leftProjectedSystem: leftProjected.system,
      leftProjectedRhs: leftProjected.rhs,
      rightProjectedSystem: rightProjected.system,
      rightProjectedRhs: rightProjected.rhs,
      ...overlaps
    },
    scattering: leftScattering,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-216-biorthogonal-interface-matching" as const,
      "RCWA-237-li-factorized-mode-tracking" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dBiorthogonalInterfaceMatchingLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      matrices: roundMatrices(draft.matrices),
      scattering: roundScattering(draft.scattering),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function overlapMatrices(left: VectorRcwa2dAdmittanceBasisDiagnostic, right: VectorRcwa2dAdmittanceBasisDiagnostic) {
  return {
    electricLeftToRightDualOverlap: multiplyComplexMatrices(left.matrices.inverseElectricBoundaryBasis, right.matrices.electricBoundaryBasis),
    magneticLeftToRightDualOverlap: multiplyComplexMatrices(left.matrices.inverseMagneticBoundaryBasis, right.matrices.magneticBoundaryBasis),
    electricRightToLeftDualOverlap: multiplyComplexMatrices(right.matrices.inverseElectricBoundaryBasis, left.matrices.electricBoundaryBasis),
    magneticRightToLeftDualOverlap: multiplyComplexMatrices(right.matrices.inverseMagneticBoundaryBasis, left.matrices.magneticBoundaryBasis)
  };
}

function leftProjectedSystem(electricLeftToRight: ComplexMatrix, magneticLeftToRight: ComplexMatrix): { system: ComplexMatrix; rhs: ComplexMatrix } {
  const size = electricLeftToRight.length;
  const identity = identityComplexMatrix(size);
  const negativeIdentity = negateMatrix(identity);
  return {
    system: blockMatrix([
      [identity, negateMatrix(electricLeftToRight)],
      [negativeIdentity, negateMatrix(magneticLeftToRight)]
    ]),
    rhs: blockMatrix([
      [negativeIdentity, electricLeftToRight],
      [negativeIdentity, negateMatrix(magneticLeftToRight)]
    ])
  };
}

function rightProjectedSystem(electricRightToLeft: ComplexMatrix, magneticRightToLeft: ComplexMatrix): { system: ComplexMatrix; rhs: ComplexMatrix } {
  const size = electricRightToLeft.length;
  const identity = identityComplexMatrix(size);
  const negativeIdentity = negateMatrix(identity);
  return {
    system: blockMatrix([
      [electricRightToLeft, negativeIdentity],
      [negateMatrix(magneticRightToLeft), negativeIdentity]
    ]),
    rhs: blockMatrix([
      [negateMatrix(electricRightToLeft), identity],
      [negateMatrix(magneticRightToLeft), negativeIdentity]
    ])
  };
}

function solveMatrixColumns(matrix: ComplexMatrix, rhs: ComplexMatrix): ComplexMatrix {
  const rows = matrix.length;
  const cols = rhs[0]?.length ?? 0;
  const output = zeroComplexMatrix(rows, cols);
  for (let col = 0; col < cols; col += 1) {
    const solved = solveComplexLinearSystem(matrix, rhs.map((row) => row[col]!));
    for (let row = 0; row < rows; row += 1) output[row]![col] = solved[row]!;
  }
  return output;
}

function scatteringFromSolved(solved: ComplexMatrix, size: number): VectorRcwa2dInterfaceScatteringBlocks {
  return {
    s11: block(solved, 0, 0, size, size),
    s12: block(solved, 0, size, size, size),
    s21: block(solved, size, 0, size, size),
    s22: block(solved, size, size, size, size)
  };
}

function scatteringResidual(left: VectorRcwa2dInterfaceScatteringBlocks, right: VectorRcwa2dInterfaceScatteringBlocks): number {
  return Math.max(
    maxComplexMatrixAbs(subtractComplexMatrices(left.s11, right.s11)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s12, right.s12)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s21, right.s21)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s22, right.s22))
  );
}

function blockMatrix(blocks: readonly (readonly ComplexMatrix[])[]): ComplexMatrix {
  const rowBlockCount = blocks.length;
  const colBlockCount = blocks[0]?.length ?? 0;
  const blockRows = blocks[0]?.[0]?.length ?? 0;
  const blockCols = blocks[0]?.[0]?.[0]?.length ?? 0;
  const output = zeroComplexMatrix(rowBlockCount * blockRows, colBlockCount * blockCols);
  for (let blockRow = 0; blockRow < rowBlockCount; blockRow += 1) {
    for (let blockCol = 0; blockCol < colBlockCount; blockCol += 1) {
      const item = blocks[blockRow]![blockCol]!;
      for (let row = 0; row < blockRows; row += 1) {
        for (let col = 0; col < blockCols; col += 1) {
          output[blockRow * blockRows + row]![blockCol * blockCols + col] = item[row]![col]!;
        }
      }
    }
  }
  return output;
}

function block(matrix: ComplexMatrix, rowOffset: number, colOffset: number, rows: number, cols: number): ComplexMatrix {
  const output = zeroComplexMatrix(rows, cols);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) output[row]![col] = matrix[row + rowOffset]![col + colOffset]!;
  }
  return output;
}

function negateMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => ({ re: -value.re, im: -value.im })));
}

function validateCompatibleBases(left: VectorRcwa2dAdmittanceBasisDiagnostic, right: VectorRcwa2dAdmittanceBasisDiagnostic): void {
  if (left.vectorBlockSize !== right.vectorBlockSize) {
    throw new Error(`2D biorthogonal interface matching requires matching modal sizes, got ${left.vectorBlockSize} and ${right.vectorBlockSize}`);
  }
}

function prefixedWarnings(prefix: string, warnings: readonly string[]): string[] {
  return warnings.map((warning) => `${prefix}: ${warning}`);
}

function residualWarnings(
  residuals: VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic["residuals"],
  tolerance: number
): string[] {
  const warnings: string[] = [];
  if (residuals.leftProjectedEquationResidual > tolerance) warnings.push(`left-projected biorthogonal interface residual ${residuals.leftProjectedEquationResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightProjectedEquationResidual > tolerance) warnings.push(`right-projected biorthogonal interface residual ${residuals.rightProjectedEquationResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.dualProjectionAgreementResidual > tolerance) warnings.push(`left/right dual-projected scattering agreement residual ${residuals.dualProjectionAgreementResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.referenceScatteringResidual > tolerance) warnings.push(`biorthogonal/direct interface scattering residual ${residuals.referenceScatteringResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (!Number.isFinite(residuals.directReferenceSystemConditionNumber) || residuals.directReferenceSystemConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`direct-reference interface system condition estimate ${residuals.directReferenceSystemConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (!Number.isFinite(residuals.leftProjectedSystemConditionNumber) || residuals.leftProjectedSystemConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`left-projected biorthogonal interface system condition estimate ${residuals.leftProjectedSystemConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (!Number.isFinite(residuals.rightProjectedSystemConditionNumber) || residuals.rightProjectedSystemConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`right-projected biorthogonal interface system condition estimate ${residuals.rightProjectedSystemConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (residuals.selfInterfaceReflectionResidual !== null && residuals.selfInterfaceReflectionResidual > tolerance) warnings.push(`biorthogonal self-interface reflection residual ${residuals.selfInterfaceReflectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfInterfaceTransmissionResidual !== null && residuals.selfInterfaceTransmissionResidual > tolerance) warnings.push(`biorthogonal self-interface transmission residual ${residuals.selfInterfaceTransmissionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic["assemblyKind"]): string[] {
  if (kind !== "patterned-or-truncated-interface") return [];
  return ["Patterned biorthogonal interface matching is diagnostic-only until Li-factorized left/right eigenvectors and external patterned order benchmarks validate the modal interface solve."];
}

function roundMatrices(matrices: VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic["matrices"]): VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic["matrices"] {
  return {
    leftProjectedSystem: roundComplexMatrix(matrices.leftProjectedSystem),
    leftProjectedRhs: roundComplexMatrix(matrices.leftProjectedRhs),
    rightProjectedSystem: roundComplexMatrix(matrices.rightProjectedSystem),
    rightProjectedRhs: roundComplexMatrix(matrices.rightProjectedRhs),
    electricLeftToRightDualOverlap: roundComplexMatrix(matrices.electricLeftToRightDualOverlap),
    magneticLeftToRightDualOverlap: roundComplexMatrix(matrices.magneticLeftToRightDualOverlap),
    electricRightToLeftDualOverlap: roundComplexMatrix(matrices.electricRightToLeftDualOverlap),
    magneticRightToLeftDualOverlap: roundComplexMatrix(matrices.magneticRightToLeftDualOverlap)
  };
}

function roundScattering(scattering: VectorRcwa2dInterfaceScatteringBlocks): VectorRcwa2dInterfaceScatteringBlocks {
  return {
    s11: roundComplexMatrix(scattering.s11),
    s12: roundComplexMatrix(scattering.s12),
    s21: roundComplexMatrix(scattering.s21),
    s22: roundComplexMatrix(scattering.s22)
  };
}

function roundResiduals(
  residuals: VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic["residuals"]
): VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic["residuals"] {
  return {
    leftProjectedEquationResidual: round(residuals.leftProjectedEquationResidual),
    rightProjectedEquationResidual: round(residuals.rightProjectedEquationResidual),
    dualProjectionAgreementResidual: round(residuals.dualProjectionAgreementResidual),
    referenceScatteringResidual: round(residuals.referenceScatteringResidual),
    directReferenceSystemConditionNumber: round(residuals.directReferenceSystemConditionNumber),
    leftProjectedSystemConditionNumber: round(residuals.leftProjectedSystemConditionNumber),
    rightProjectedSystemConditionNumber: round(residuals.rightProjectedSystemConditionNumber),
    selfInterfaceReflectionResidual: residuals.selfInterfaceReflectionResidual === null ? null : round(residuals.selfInterfaceReflectionResidual),
    selfInterfaceTransmissionResidual: residuals.selfInterfaceTransmissionResidual === null ? null : round(residuals.selfInterfaceTransmissionResidual),
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function conditionNumberOrInfinity(matrix: ComplexMatrix): number {
  try {
    return matrixInfinityNorm(matrix) * matrixInfinityNorm(invertComplexMatrix(matrix));
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

function matrixInfinityNorm(matrix: ComplexMatrix): number {
  return matrix.reduce((max, row) => Math.max(max, row.reduce((sum, value) => sum + cabs(value), 0)), 0);
}

function interfaceConditionWarningThreshold(tolerance: number): number {
  return 1 / Math.sqrt(Math.max(tolerance, 1e-15));
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  if (!Number.isFinite(value)) return value;
  return Number(value.toFixed(12));
}
