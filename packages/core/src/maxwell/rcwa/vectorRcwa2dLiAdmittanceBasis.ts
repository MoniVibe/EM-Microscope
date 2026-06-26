import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cdiv, complex, cround, type Complex } from "../complex";
import { zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  addComplexMatrices,
  invertComplexMatrix,
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices
} from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dLiModeBasis,
  type VectorRcwa2dLiModeBasisDiagnostic,
  type VectorRcwa2dLiModeBasisDiagnosticSpec
} from "./vectorRcwa2dLiModeBasis";
import { diagnoseVectorRcwa2dLiOperator } from "./vectorRcwa2dLiOperator";

export type VectorRcwa2dLiAdmittanceBasisDiagnosticSpec = VectorRcwa2dLiModeBasisDiagnosticSpec & {
  admittanceTolerance?: number;
};

export type VectorRcwa2dLiAdmittanceBasisDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dLiAdmittanceBasisDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-li-admittance-basis-diagnostic.v0";
  method: "li-magnetic-basis-from-qw-over-kz";
  liOperatorHash: string;
  liModeBasisHash: string;
  assemblyKind: VectorRcwa2dLiModeBasisDiagnostic["assemblyKind"];
  vectorBlockSize: number;
  admittanceTolerance: number;
  matrices: {
    electricBoundaryBasis: ComplexMatrix;
    inverseElectricBoundaryBasis: ComplexMatrix;
    magneticBoundaryBasis: ComplexMatrix;
    inverseMagneticBoundaryBasis: ComplexMatrix;
    normalizedKzDiagonal: ComplexMatrix;
  };
  residuals: {
    liQElectricToMagneticResidual: number;
    pMagneticToElectricResidual: number;
    electricLeftInverseResidual: number;
    electricRightInverseResidual: number;
    magneticLeftInverseResidual: number;
    magneticRightInverseResidual: number;
    liModeBasisEigenResidual: number;
    liModeBasisExpectedEigenvalueResidual: number | null;
    liModeBasisExpectedEigenvalueMatchingResidual: number | null;
    maxPropagationMagnitude: number;
    maxElectricBasisConditionNumber: number;
    maxMagneticBasisConditionNumber: number;
    illConditionedElectricModeCount: number;
    illConditionedMagneticModeCount: number;
    nearZeroKzModeCount: number;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-237-li-factorized-mode-tracking" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks" | "RCWA-260-li-biorthogonal-interface-validation">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dLiAdmittanceBasisDiagnosticLimitations = [
  "This constructs the magnetic/admittance companion basis V = Q_Li*W*kz^-1 for the Li-factorized 2D vector RCWA modal basis.",
  "It exposes electric and magnetic dual bases and checks W^-1 W, V^-1 V, Q_Li*W = V*kz, and P*V = -W*kz before Li interface matching is attempted.",
  "Patterned Li admittance use remains diagnostic-only until Li-factorized mode tracking, interface matching, patterned order fields, and external 2D benchmarks validate the boundary map."
] as const;

export function diagnoseVectorRcwa2dLiAdmittanceBasis(spec: VectorRcwa2dLiAdmittanceBasisDiagnosticSpec): VectorRcwa2dLiAdmittanceBasisDiagnostic {
  const liOperator = diagnoseVectorRcwa2dLiOperator({
    ...spec,
    liOperatorTolerance: spec.liOperatorTolerance ?? spec.eigensolverTolerance ?? spec.liFactorizationTolerance ?? spec.tolerance
  });
  const liModeBasis = diagnoseVectorRcwa2dLiModeBasis(spec);
  const admittanceTolerance = spec.admittanceTolerance ?? spec.eigensolverTolerance ?? spec.liOperatorTolerance ?? spec.liFactorizationTolerance ?? spec.tolerance ?? 1e-9;
  const electricBoundaryBasis = liModeBasis.matrices.normalizedElectricEigenvectors;
  const electricInverse = invertOrZero(electricBoundaryBasis, "Li electric boundary basis");
  const inverseElectricBoundaryBasis = electricInverse.matrix;
  const normalizedKzDiagonal = diagonalFrom(liModeBasis.modes.map((mode) => mode.normalizedKz));
  const inverseKzDiagonal = inverseDiagonalFrom(liModeBasis.modes.map((mode) => mode.normalizedKz), admittanceTolerance);
  const qTimesElectric = multiplyComplexMatrices(liOperator.matrices.q, electricBoundaryBasis);
  const magneticBoundaryBasis = multiplyComplexMatrices(qTimesElectric, inverseKzDiagonal);
  const magneticInverse = invertOrZero(magneticBoundaryBasis, "Li magnetic boundary basis");
  const inverseMagneticBoundaryBasis = magneticInverse.matrix;
  const liQElectricToMagneticResidual = maxComplexMatrixAbs(subtractComplexMatrices(
    qTimesElectric,
    multiplyComplexMatrices(magneticBoundaryBasis, normalizedKzDiagonal)
  ));
  const pMagneticToElectricResidual = maxComplexMatrixAbs(addComplexMatrices(
    multiplyComplexMatrices(liOperator.matrices.p, magneticBoundaryBasis),
    multiplyComplexMatrices(electricBoundaryBasis, normalizedKzDiagonal)
  ));
  const identity = identityComplexMatrix(liModeBasis.vectorBlockSize);
  const electricConditionNumbers = modalConditionNumbersFor(electricBoundaryBasis, inverseElectricBoundaryBasis);
  const magneticConditionNumbers = modalConditionNumbersFor(magneticBoundaryBasis, inverseMagneticBoundaryBasis);
  const modalConditionThreshold = modalConditionWarningThreshold(admittanceTolerance);
  const residuals = {
    liQElectricToMagneticResidual,
    pMagneticToElectricResidual,
    electricLeftInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseElectricBoundaryBasis, electricBoundaryBasis), identity)),
    electricRightInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(electricBoundaryBasis, inverseElectricBoundaryBasis), identity)),
    magneticLeftInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseMagneticBoundaryBasis, magneticBoundaryBasis), identity)),
    magneticRightInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(magneticBoundaryBasis, inverseMagneticBoundaryBasis), identity)),
    liModeBasisEigenResidual: liModeBasis.residuals.maxModeEigenResidual,
    liModeBasisExpectedEigenvalueResidual: liModeBasis.residuals.maxExpectedEigenvalueResidual,
    liModeBasisExpectedEigenvalueMatchingResidual: liModeBasis.residuals.maxExpectedEigenvalueMatchingResidual,
    maxPropagationMagnitude: liModeBasis.residuals.maxPropagationMagnitude,
    maxElectricBasisConditionNumber: Math.max(...electricConditionNumbers),
    maxMagneticBasisConditionNumber: Math.max(...magneticConditionNumbers),
    illConditionedElectricModeCount: electricConditionNumbers.filter((conditionNumber) => conditionNumber > modalConditionThreshold).length,
    illConditionedMagneticModeCount: magneticConditionNumbers.filter((conditionNumber) => conditionNumber > modalConditionThreshold).length,
    nearZeroKzModeCount: liModeBasis.modes.filter((mode) => cabs(mode.normalizedKz) <= admittanceTolerance).length,
    patternedProductionBlocker: liModeBasis.assemblyKind === "patterned-or-truncated" ? 1 : 0
  };
  const warnings = [
    ...liModeBasis.warnings,
    ...electricInverse.warnings,
    ...magneticInverse.warnings,
    ...residualWarnings(residuals, admittanceTolerance),
    ...patternedWarnings(liModeBasis.assemblyKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiAdmittanceBasisDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-li-admittance-basis-diagnostic.v0" as const,
    method: "li-magnetic-basis-from-qw-over-kz" as const,
    liOperatorHash: liOperator.resultHash,
    liModeBasisHash: liModeBasis.resultHash,
    assemblyKind: liModeBasis.assemblyKind,
    vectorBlockSize: liModeBasis.vectorBlockSize,
    admittanceTolerance,
    matrices: {
      electricBoundaryBasis,
      inverseElectricBoundaryBasis,
      magneticBoundaryBasis,
      inverseMagneticBoundaryBasis,
      normalizedKzDiagonal
    },
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-237-li-factorized-mode-tracking" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const,
      "RCWA-260-li-biorthogonal-interface-validation" as const
    ],
    limitations: [...vectorRcwa2dLiAdmittanceBasisDiagnosticLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      matrices: {
        electricBoundaryBasis: roundComplexMatrix(draft.matrices.electricBoundaryBasis),
        inverseElectricBoundaryBasis: roundComplexMatrix(draft.matrices.inverseElectricBoundaryBasis),
        magneticBoundaryBasis: roundComplexMatrix(draft.matrices.magneticBoundaryBasis),
        inverseMagneticBoundaryBasis: roundComplexMatrix(draft.matrices.inverseMagneticBoundaryBasis),
        normalizedKzDiagonal: roundComplexMatrix(draft.matrices.normalizedKzDiagonal)
      },
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function residualWarnings(residuals: VectorRcwa2dLiAdmittanceBasisDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.nearZeroKzModeCount > 0) {
    warnings.push(`${residuals.nearZeroKzModeCount} Li modes have near-zero kz and cannot safely form V = Q_Li*W*kz^-1.`);
  }
  if (residuals.liQElectricToMagneticResidual > tolerance) {
    warnings.push(`Li Q/W magnetic-basis residual ${residuals.liQElectricToMagneticResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.pMagneticToElectricResidual > tolerance) {
    warnings.push(`Li P/V electric-basis residual ${residuals.pMagneticToElectricResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.electricLeftInverseResidual > tolerance) {
    warnings.push(`Li left electric-basis inverse residual ${residuals.electricLeftInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.electricRightInverseResidual > tolerance) {
    warnings.push(`Li right electric-basis inverse residual ${residuals.electricRightInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.magneticLeftInverseResidual > tolerance) {
    warnings.push(`Li left magnetic-basis inverse residual ${residuals.magneticLeftInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.magneticRightInverseResidual > tolerance) {
    warnings.push(`Li right magnetic-basis inverse residual ${residuals.magneticRightInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (!Number.isFinite(residuals.maxElectricBasisConditionNumber) || residuals.illConditionedElectricModeCount > 0) {
    warnings.push(`${residuals.illConditionedElectricModeCount} Li electric admittance modes exceed basis condition threshold ${modalConditionWarningThreshold(tolerance).toExponential(3)}.`);
  }
  if (!Number.isFinite(residuals.maxMagneticBasisConditionNumber) || residuals.illConditionedMagneticModeCount > 0) {
    warnings.push(`${residuals.illConditionedMagneticModeCount} Li magnetic admittance modes exceed basis condition threshold ${modalConditionWarningThreshold(tolerance).toExponential(3)}.`);
  }
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dLiModeBasisDiagnostic["assemblyKind"]): string[] {
  if (kind === "homogeneous") return [];
  return ["Patterned Li admittance basis remains diagnostic-only until Li-factorized mode tracking, interface matching, and external patterned order benchmarks validate the boundary map."];
}

function invertOrZero(matrix: ComplexMatrix, label: string): { matrix: ComplexMatrix; warnings: string[] } {
  try {
    return { matrix: invertComplexMatrix(matrix), warnings: [] };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      matrix: zeroComplexMatrix(matrix.length, matrix[0]?.length ?? 0),
      warnings: [`${label} inversion failed during diagnostic assembly: ${message}.`]
    };
  }
}

function modalConditionNumbersFor(basis: ComplexMatrix, inverseBasis: ComplexMatrix): number[] {
  const size = basis[0]?.length ?? 0;
  return Array.from({ length: size }, (_, index) => vectorNorm(column(basis, index)) * vectorNorm(inverseBasis[index] ?? []));
}

function vectorNorm(values: readonly Complex[]): number {
  return Math.sqrt(values.reduce((sum, value) => {
    const magnitude = cabs(value);
    return sum + magnitude * magnitude;
  }, 0));
}

function column(matrix: ComplexMatrix, col: number): Complex[] {
  return matrix.map((row) => row[col]!);
}

function modalConditionWarningThreshold(tolerance: number): number {
  return 1 / Math.sqrt(Math.max(tolerance, 1e-15));
}

function diagonalFrom(values: readonly Complex[]): ComplexMatrix {
  const matrix = zeroComplexMatrix(values.length, values.length);
  for (let index = 0; index < values.length; index += 1) matrix[index]![index] = values[index]!;
  return matrix;
}

function inverseDiagonalFrom(values: readonly Complex[], tolerance: number): ComplexMatrix {
  const matrix = zeroComplexMatrix(values.length, values.length);
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index]!;
    matrix[index]![index] = cabs(value) <= tolerance ? complex(0) : cdiv(complex(1), value);
  }
  return matrix;
}

function identityComplexMatrix(size: number): ComplexMatrix {
  const output = zeroComplexMatrix(size, size);
  for (let index = 0; index < size; index += 1) output[index]![index] = complex(1);
  return output;
}

function roundResiduals(residuals: VectorRcwa2dLiAdmittanceBasisDiagnostic["residuals"]): VectorRcwa2dLiAdmittanceBasisDiagnostic["residuals"] {
  return {
    liQElectricToMagneticResidual: round(residuals.liQElectricToMagneticResidual),
    pMagneticToElectricResidual: round(residuals.pMagneticToElectricResidual),
    electricLeftInverseResidual: round(residuals.electricLeftInverseResidual),
    electricRightInverseResidual: round(residuals.electricRightInverseResidual),
    magneticLeftInverseResidual: round(residuals.magneticLeftInverseResidual),
    magneticRightInverseResidual: round(residuals.magneticRightInverseResidual),
    liModeBasisEigenResidual: round(residuals.liModeBasisEigenResidual),
    liModeBasisExpectedEigenvalueResidual: residuals.liModeBasisExpectedEigenvalueResidual === null ? null : round(residuals.liModeBasisExpectedEigenvalueResidual),
    liModeBasisExpectedEigenvalueMatchingResidual: residuals.liModeBasisExpectedEigenvalueMatchingResidual === null ? null : round(residuals.liModeBasisExpectedEigenvalueMatchingResidual),
    maxPropagationMagnitude: round(residuals.maxPropagationMagnitude),
    maxElectricBasisConditionNumber: round(residuals.maxElectricBasisConditionNumber),
    maxMagneticBasisConditionNumber: round(residuals.maxMagneticBasisConditionNumber),
    illConditionedElectricModeCount: residuals.illConditionedElectricModeCount,
    illConditionedMagneticModeCount: residuals.illConditionedMagneticModeCount,
    nearZeroKzModeCount: residuals.nearZeroKzModeCount,
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
