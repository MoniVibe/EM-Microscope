import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cround } from "../complex";
import { solveComplexLinearSystem, zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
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

export type VectorRcwa2dInterfaceMatchingSpec = {
  id: string;
  label: string;
  left: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  right: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dInterfaceMatchingFromBasesSpec = {
  id: string;
  label: string;
  left: VectorRcwa2dAdmittanceBasisDiagnostic;
  right: VectorRcwa2dAdmittanceBasisDiagnostic;
  tolerance?: number;
};

export type VectorRcwa2dInterfaceScatteringBlocks = {
  s11: ComplexMatrix;
  s12: ComplexMatrix;
  s21: ComplexMatrix;
  s22: ComplexMatrix;
};

export type VectorRcwa2dInterfaceMatchingDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dInterfaceMatchingDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-interface-matching-diagnostic.v0";
  method: "modal-electric-magnetic-continuity-solve";
  leftAdmittanceBasisHash: string;
  rightAdmittanceBasisHash: string;
  assemblyKind: "homogeneous-self-interface" | "homogeneous-interface" | "patterned-or-truncated-interface";
  vectorBlockSize: number;
  tolerance: number;
  matrices: {
    interfaceSystem: ComplexMatrix;
    rhsForIncoming: ComplexMatrix;
  };
  scattering: VectorRcwa2dInterfaceScatteringBlocks;
  residuals: {
    interfaceEquationResidual: number;
    interfaceSystemConditionNumber: number;
    selfInterfaceReflectionResidual: number | null;
    selfInterfaceTransmissionResidual: number | null;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-215-interface-boundary-matching" | "RCWA-220-2d-layer-smatrix" | "RCWA-230-2d-stack-validation">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dInterfaceMatchingLimitations = [
  "This solves the modal electric/magnetic continuity equations for one 2D RCWA interface.",
  "It validates identical homogeneous interfaces as transparent in the current modal basis.",
  "It is not yet a production 2D layer S-matrix because patterned mode sorting, port normalization, finite-layer internal reflections, and Redheffer stack validation remain gated."
] as const;

export function diagnoseVectorRcwa2dInterfaceMatching(spec: VectorRcwa2dInterfaceMatchingSpec): VectorRcwa2dInterfaceMatchingDiagnostic {
  const left = diagnoseVectorRcwa2dAdmittanceBasis(spec.left);
  const right = diagnoseVectorRcwa2dAdmittanceBasis(spec.right);
  return diagnoseVectorRcwa2dInterfaceMatchingFromBases({
    id: spec.id,
    label: spec.label,
    left,
    right,
    tolerance: spec.tolerance
  });
}

export function diagnoseVectorRcwa2dInterfaceMatchingFromBases(spec: VectorRcwa2dInterfaceMatchingFromBasesSpec): VectorRcwa2dInterfaceMatchingDiagnostic {
  const { left, right } = spec;
  validateCompatibleBases(left.vectorBlockSize, right.vectorBlockSize);
  const tolerance = spec.tolerance ?? Math.max(left.admittanceTolerance, right.admittanceTolerance);
  const size = left.vectorBlockSize;
  const system = interfaceSystem(
    left.matrices.electricBoundaryBasis,
    left.matrices.magneticBoundaryBasis,
    right.matrices.electricBoundaryBasis,
    right.matrices.magneticBoundaryBasis
  );
  const rhs = rhsForIncoming(
    left.matrices.electricBoundaryBasis,
    left.matrices.magneticBoundaryBasis,
    right.matrices.electricBoundaryBasis,
    right.matrices.magneticBoundaryBasis
  );
  const solved = solveMatrixColumns(system, rhs);
  const scattering = {
    s11: block(solved, 0, 0, size, size),
    s12: block(solved, 0, size, size, size),
    s21: block(solved, size, 0, size, size),
    s22: block(solved, size, size, size, size)
  };
  const equationResidual = maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(system, solved), rhs));
  const sameInterface = left.resultHash === right.resultHash;
  const residuals = {
    interfaceEquationResidual: equationResidual,
    interfaceSystemConditionNumber: conditionNumberOrInfinity(system),
    selfInterfaceReflectionResidual: sameInterface
      ? Math.max(maxComplexMatrixAbs(scattering.s11), maxComplexMatrixAbs(scattering.s22))
      : null,
    selfInterfaceTransmissionResidual: sameInterface
      ? Math.max(
          maxComplexMatrixAbs(subtractComplexMatrices(scattering.s12, identityComplexMatrix(size))),
          maxComplexMatrixAbs(subtractComplexMatrices(scattering.s21, identityComplexMatrix(size)))
        )
      : null
  };
  const assemblyKind = sameInterface && left.assemblyKind === "homogeneous"
    ? "homogeneous-self-interface" as const
    : left.assemblyKind === "homogeneous" && right.assemblyKind === "homogeneous"
      ? "homogeneous-interface" as const
      : "patterned-or-truncated-interface" as const;
  const warnings = [
    ...prefixedWarnings("left", left.warnings),
    ...prefixedWarnings("right", right.warnings),
    ...residualWarnings(residuals, tolerance),
    ...patternedWarnings(assemblyKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dInterfaceMatchingDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-interface-matching-diagnostic.v0" as const,
    method: "modal-electric-magnetic-continuity-solve" as const,
    leftAdmittanceBasisHash: left.resultHash,
    rightAdmittanceBasisHash: right.resultHash,
    assemblyKind,
    vectorBlockSize: size,
    tolerance,
    matrices: {
      interfaceSystem: system,
      rhsForIncoming: rhs
    },
    scattering,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-215-interface-boundary-matching" as const,
      "RCWA-220-2d-layer-smatrix" as const,
      "RCWA-230-2d-stack-validation" as const
    ],
    limitations: [...vectorRcwa2dInterfaceMatchingLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      matrices: {
        interfaceSystem: roundComplexMatrix(draft.matrices.interfaceSystem),
        rhsForIncoming: roundComplexMatrix(draft.matrices.rhsForIncoming)
      },
      scattering: roundScattering(draft.scattering),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function interfaceSystem(leftW: ComplexMatrix, leftV: ComplexMatrix, rightW: ComplexMatrix, rightV: ComplexMatrix): ComplexMatrix {
  return blockMatrix([
    [leftW, negateMatrix(rightW)],
    [negateMatrix(leftV), negateMatrix(rightV)]
  ]);
}

function rhsForIncoming(leftW: ComplexMatrix, leftV: ComplexMatrix, rightW: ComplexMatrix, rightV: ComplexMatrix): ComplexMatrix {
  return blockMatrix([
    [negateMatrix(leftW), rightW],
    [negateMatrix(leftV), negateMatrix(rightV)]
  ]);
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

function identityComplexMatrix(size: number): ComplexMatrix {
  const output = zeroComplexMatrix(size, size);
  for (let index = 0; index < size; index += 1) output[index]![index] = { re: 1, im: 0 };
  return output;
}

function validateCompatibleBases(leftSize: number, rightSize: number): void {
  if (leftSize !== rightSize) throw new Error(`2D interface matching requires matching modal sizes, got ${leftSize} and ${rightSize}`);
}

function prefixedWarnings(prefix: string, warnings: readonly string[]): string[] {
  return warnings.map((warning) => `${prefix}: ${warning}`);
}

function residualWarnings(residuals: VectorRcwa2dInterfaceMatchingDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.interfaceEquationResidual > tolerance) {
    warnings.push(`interface equation residual ${residuals.interfaceEquationResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (!Number.isFinite(residuals.interfaceSystemConditionNumber) || residuals.interfaceSystemConditionNumber > interfaceConditionWarningThreshold(tolerance)) {
    warnings.push(`interface system condition estimate ${residuals.interfaceSystemConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  }
  if (residuals.selfInterfaceReflectionResidual !== null && residuals.selfInterfaceReflectionResidual > tolerance) {
    warnings.push(`self-interface reflection residual ${residuals.selfInterfaceReflectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.selfInterfaceTransmissionResidual !== null && residuals.selfInterfaceTransmissionResidual > tolerance) {
    warnings.push(`self-interface transmission residual ${residuals.selfInterfaceTransmissionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dInterfaceMatchingDiagnostic["assemblyKind"]): string[] {
  if (kind !== "patterned-or-truncated-interface") return [];
  return ["Patterned interface matching is diagnostic-only until port sorting, normalization, finite-layer S-matrix construction, and stack validation are implemented."];
}

function roundScattering(scattering: VectorRcwa2dInterfaceScatteringBlocks): VectorRcwa2dInterfaceScatteringBlocks {
  return {
    s11: roundComplexMatrix(scattering.s11),
    s12: roundComplexMatrix(scattering.s12),
    s21: roundComplexMatrix(scattering.s21),
    s22: roundComplexMatrix(scattering.s22)
  };
}

function roundResiduals(residuals: VectorRcwa2dInterfaceMatchingDiagnostic["residuals"]): VectorRcwa2dInterfaceMatchingDiagnostic["residuals"] {
  return {
    interfaceEquationResidual: round(residuals.interfaceEquationResidual),
    interfaceSystemConditionNumber: round(residuals.interfaceSystemConditionNumber),
    selfInterfaceReflectionResidual: residuals.selfInterfaceReflectionResidual === null ? null : round(residuals.selfInterfaceReflectionResidual),
    selfInterfaceTransmissionResidual: residuals.selfInterfaceTransmissionResidual === null ? null : round(residuals.selfInterfaceTransmissionResidual)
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
