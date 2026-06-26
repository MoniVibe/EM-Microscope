import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cabs2, cadd, cconj, cdiv, cmul, complex, cround, cscale, csub, type Complex } from "../complex";
import { complexExpI, complexQrEigenDecomposition, zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import { invertComplexMatrix, maxComplexMatrixAbs, subtractComplexMatrices } from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dLiEigensystem,
  type VectorRcwa2dLiEigensystemDiagnostic,
  type VectorRcwa2dLiEigensystemDiagnosticSpec
} from "./vectorRcwa2dLiEigensystem";
import { diagnoseVectorRcwa2dLiOperator } from "./vectorRcwa2dLiOperator";

export type VectorRcwa2dLiModeBasisDiagnosticSpec = VectorRcwa2dLiEigensystemDiagnosticSpec & {
  thicknessM: number;
  propagationTolerance?: number;
};

export type VectorRcwa2dLiModeBasisMode = {
  modeIndex: number;
  eigenvalue: Complex;
  normalizedKz: Complex;
  eigenResidual: number;
  nearestExpectedEigenvalueResidual: number | null;
  propagationPhase: Complex;
  propagationFactor: Complex;
  propagationMagnitude: number;
  vectorL2Norm: number;
  dominantComponentIndex: number;
  propagating: boolean;
};

export type VectorRcwa2dLiModeBasisDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dLiModeBasisDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-li-mode-basis-diagnostic.v0";
  method: "normalized-li-electric-eigenvectors-with-layer-propagation";
  liOperatorHash: string;
  liEigensystemHash: string;
  assemblyKind: VectorRcwa2dLiEigensystemDiagnostic["assemblyKind"];
  wavelengthM: number;
  thicknessM: number;
  vectorBlockSize: number;
  eigensolver: {
    method: "complex-shifted-qr";
    tolerance: number;
    maxIterations: number;
    iterations: number;
    offDiagonalNorm: number;
  };
  modes: VectorRcwa2dLiModeBasisMode[];
  matrices: {
    normalizedElectricEigenvectors: ComplexMatrix;
    propagationDiagonal: ComplexMatrix;
  };
  residuals: {
    maxModeEigenResidual: number;
    gramIdentityResidual: number;
    maxExpectedEigenvalueResidual: number | null;
    maxExpectedEigenvalueMatchingResidual: number | null;
    liOperatorHomogeneousResidual: number | null;
    liOperatorDirectResidual: number;
    minPropagationMagnitude: number;
    maxPropagationMagnitude: number;
    maxElectricModeConditionNumber: number;
    illConditionedElectricModeCount: number;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-212-li-mode-basis-validation" | "RCWA-237-li-factorized-mode-tracking" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dLiModeBasisLimitations = [
  "This builds a normalized electric-eigenvector basis and layer propagation factors from the parallel normal-vector Li-factorized 2D RCWA -P*Q operator.",
  "The homogeneous path validates Li eigenpair residuals, direct-operator agreement, analytic kz^2 spectrum agreement, propagation magnitudes, Gram closure, electric mode-basis condition estimates, and ill-conditioned mode counts.",
  "Patterned Li mode bases remain diagnostic-only until biorthogonal mode tracking, layer/stack S-matrices, order fields, and external 2D benchmarks validate the factorized modal mapping."
] as const;

export function diagnoseVectorRcwa2dLiModeBasis(spec: VectorRcwa2dLiModeBasisDiagnosticSpec): VectorRcwa2dLiModeBasisDiagnostic {
  validateSpec(spec);
  const tolerance = spec.eigensolverTolerance ?? spec.liOperatorTolerance ?? spec.liFactorizationTolerance ?? spec.tolerance ?? 1e-10;
  const propagationTolerance = spec.propagationTolerance ?? 1e-12;
  const maxIterations = spec.maxIterations ?? 800;
  const liOperator = diagnoseVectorRcwa2dLiOperator({
    ...spec,
    liOperatorTolerance: spec.liOperatorTolerance ?? tolerance
  });
  const liEigensystem = diagnoseVectorRcwa2dLiEigensystem({
    ...spec,
    eigensolverTolerance: tolerance,
    maxIterations,
    companionSpectrumDiagnostic: false
  });
  const decomposition = complexQrEigenDecomposition(liOperator.matrices.negativePqEigenOperator, tolerance, maxIterations);
  const normalizedElectricEigenvectors = normalizeColumns(decomposition.eigenvectors);
  const expected = liEigensystem.assemblyKind === "homogeneous"
    ? liEigensystem.modes.map((mode) => mode.eigenvalue)
    : [];
  const modes = decomposition.eigenvalues.map((eigenvalue, modeIndex) => {
    const vector = column(normalizedElectricEigenvectors, modeIndex);
    const normalizedKz = liEigensystem.modes[modeIndex]?.normalizedKz ?? complex(0);
    const propagationPhase = cscale(normalizedKz, (2 * Math.PI * spec.thicknessM) / spec.wavelengthM);
    const propagationFactor = complexExpI(propagationPhase);
    return {
      modeIndex,
      eigenvalue,
      normalizedKz,
      eigenResidual: eigenResidual(liOperator.matrices.negativePqEigenOperator, eigenvalue, vector),
      nearestExpectedEigenvalueResidual: expected.length > 0 ? nearestResidual(eigenvalue, expected) : null,
      propagationPhase,
      propagationFactor,
      propagationMagnitude: cabs(propagationFactor),
      vectorL2Norm: vectorNorm(vector),
      dominantComponentIndex: dominantComponentIndex(vector),
      propagating: liEigensystem.modes[modeIndex]?.propagating ?? false
    };
  });
  const propagationDiagonal = zeroComplexMatrix(modes.length, modes.length);
  for (const mode of modes) propagationDiagonal[mode.modeIndex]![mode.modeIndex] = mode.propagationFactor;
  const gramIdentityResidual = maxComplexMatrixAbs(subtractComplexMatrices(gramMatrix(normalizedElectricEigenvectors), identityComplexMatrix(modes.length)));
  const propagationMagnitudes = modes.map((mode) => mode.propagationMagnitude);
  const electricModeCondition = estimateElectricModeCondition(normalizedElectricEigenvectors);
  const modalConditionThreshold = modalConditionWarningThreshold(tolerance);
  const residuals = {
    maxModeEigenResidual: Math.max(...modes.map((mode) => mode.eigenResidual)),
    gramIdentityResidual,
    maxExpectedEigenvalueResidual: expected.length > 0 ? Math.max(...modes.map((mode) => mode.nearestExpectedEigenvalueResidual ?? 0)) : null,
    maxExpectedEigenvalueMatchingResidual: liEigensystem.residuals.maxExpectedEigenvalueMatchingResidual,
    liOperatorHomogeneousResidual: liEigensystem.residuals.liOperatorHomogeneousResidual,
    liOperatorDirectResidual: liEigensystem.residuals.liOperatorDirectResidual,
    minPropagationMagnitude: Math.min(...propagationMagnitudes),
    maxPropagationMagnitude: Math.max(...propagationMagnitudes),
    maxElectricModeConditionNumber: Math.max(...electricModeCondition.conditionNumbers),
    illConditionedElectricModeCount: electricModeCondition.conditionNumbers.filter((conditionNumber) =>
      !Number.isFinite(conditionNumber) || conditionNumber > modalConditionThreshold
    ).length,
    patternedProductionBlocker: liEigensystem.assemblyKind === "patterned-or-truncated" ? 1 : 0
  };
  const warnings = [
    ...liEigensystem.warnings,
    ...electricModeCondition.warnings,
    ...residualWarnings(residuals, tolerance, propagationTolerance)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiModeBasisDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-li-mode-basis-diagnostic.v0" as const,
    method: "normalized-li-electric-eigenvectors-with-layer-propagation" as const,
    liOperatorHash: liOperator.resultHash,
    liEigensystemHash: liEigensystem.resultHash,
    assemblyKind: liEigensystem.assemblyKind,
    wavelengthM: spec.wavelengthM,
    thicknessM: spec.thicknessM,
    vectorBlockSize: liOperator.vectorBlockSize,
    eigensolver: {
      method: decomposition.method,
      tolerance,
      maxIterations,
      iterations: decomposition.iterations,
      offDiagonalNorm: decomposition.offDiagonalNorm
    },
    modes,
    matrices: {
      normalizedElectricEigenvectors,
      propagationDiagonal
    },
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-212-li-mode-basis-validation" as const,
      "RCWA-237-li-factorized-mode-tracking" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dLiModeBasisLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      eigensolver: {
        ...draft.eigensolver,
        offDiagonalNorm: round(draft.eigensolver.offDiagonalNorm)
      },
      modes: draft.modes.map(roundMode),
      matrices: {
        normalizedElectricEigenvectors: roundComplexMatrix(draft.matrices.normalizedElectricEigenvectors),
        propagationDiagonal: roundComplexMatrix(draft.matrices.propagationDiagonal)
      },
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function normalizeColumns(matrix: ComplexMatrix): ComplexMatrix {
  const rows = matrix.length;
  const cols = matrix[0]?.length ?? 0;
  const output = zeroComplexMatrix(rows, cols);
  for (let col = 0; col < cols; col += 1) {
    const vector = column(matrix, col);
    const norm = vectorNorm(vector);
    for (let row = 0; row < rows; row += 1) output[row]![col] = norm > 0 ? cdiv(matrix[row]![col]!, complex(norm)) : matrix[row]![col]!;
  }
  return output;
}

function eigenResidual(operator: ComplexMatrix, eigenvalue: Complex, vector: Complex[]): number {
  const applied = operator.map((row) => row.reduce((sum, value, index) => cadd(sum, cmul(value, vector[index]!)), complex(0)));
  let residual = 0;
  for (let index = 0; index < vector.length; index += 1) {
    residual = Math.max(residual, cabs(csub(applied[index]!, cmul(eigenvalue, vector[index]!))));
  }
  return residual;
}

function gramMatrix(matrix: ComplexMatrix): ComplexMatrix {
  const cols = matrix[0]?.length ?? 0;
  const gram = zeroComplexMatrix(cols, cols);
  for (let row = 0; row < cols; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      gram[row]![col] = complexInnerProduct(column(matrix, row), column(matrix, col));
    }
  }
  return gram;
}

function identityComplexMatrix(size: number): ComplexMatrix {
  const output = zeroComplexMatrix(size, size);
  for (let index = 0; index < size; index += 1) output[index]![index] = complex(1);
  return output;
}

function complexInnerProduct(a: readonly Complex[], b: readonly Complex[]): Complex {
  return a.reduce((sum, value, index) => cadd(sum, cmul(cconj(value), b[index]!)), complex(0));
}

function column(matrix: ComplexMatrix, col: number): Complex[] {
  return matrix.map((row) => row[col]!);
}

function vectorNorm(vector: readonly Complex[]): number {
  return Math.sqrt(vector.reduce((sum, value) => sum + cabs2(value), 0));
}

function dominantComponentIndex(vector: readonly Complex[]): number {
  let index = 0;
  let magnitude = -1;
  for (let candidate = 0; candidate < vector.length; candidate += 1) {
    const candidateMagnitude = cabs(vector[candidate]!);
    if (candidateMagnitude > magnitude) {
      magnitude = candidateMagnitude;
      index = candidate;
    }
  }
  return index;
}

function nearestResidual(value: Complex, expected: readonly Complex[]): number {
  return expected.reduce((nearest, candidate) => Math.min(nearest, cabs(csub(value, candidate))), Number.POSITIVE_INFINITY);
}

function estimateElectricModeCondition(matrix: ComplexMatrix): { conditionNumbers: number[]; warnings: string[] } {
  const modeCount = matrix[0]?.length ?? 0;
  try {
    return {
      conditionNumbers: modalConditionNumbersFor(matrix, invertComplexMatrix(matrix)),
      warnings: []
    };
  } catch (error) {
    return {
      conditionNumbers: Array.from({ length: modeCount }, () => Number.POSITIVE_INFINITY),
      warnings: [`Li mode-basis electric eigenvector matrix could not be inverted for condition diagnostics: ${error instanceof Error ? error.message : String(error)}.`]
    };
  }
}

function modalConditionNumbersFor(basis: ComplexMatrix, inverseBasis: ComplexMatrix): number[] {
  const size = basis[0]?.length ?? 0;
  return Array.from({ length: size }, (_, index) => vectorNorm(column(basis, index)) * vectorNorm(inverseBasis[index] ?? []));
}

function modalConditionWarningThreshold(tolerance: number): number {
  return 1 / Math.sqrt(Math.max(tolerance, 1e-15));
}

function residualWarnings(
  residuals: VectorRcwa2dLiModeBasisDiagnostic["residuals"],
  tolerance: number,
  propagationTolerance: number
): string[] {
  const warnings: string[] = [];
  if (residuals.maxModeEigenResidual > tolerance) {
    warnings.push(`Li mode-basis eigen residual ${residuals.maxModeEigenResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.maxExpectedEigenvalueResidual !== null && residuals.maxExpectedEigenvalueResidual > tolerance) {
    warnings.push(`Li mode-basis homogeneous eigenspectrum residual ${residuals.maxExpectedEigenvalueResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.maxExpectedEigenvalueMatchingResidual !== null && residuals.maxExpectedEigenvalueMatchingResidual > tolerance) {
    warnings.push(`Li mode-basis homogeneous eigenspectrum one-to-one matching residual ${residuals.maxExpectedEigenvalueMatchingResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.liOperatorHomogeneousResidual !== null && residuals.liOperatorHomogeneousResidual > tolerance) {
    warnings.push(`Li mode-basis inherited operator residual ${residuals.liOperatorHomogeneousResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.liOperatorHomogeneousResidual !== null && residuals.liOperatorDirectResidual > tolerance) {
    warnings.push(`Li/direct mode-basis operator residual ${residuals.liOperatorDirectResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.gramIdentityResidual > Math.max(1e-9, tolerance * 10)) {
    warnings.push(`Li mode-basis Gram identity residual ${residuals.gramIdentityResidual.toExponential(3)} should be reviewed before S-matrix use.`);
  }
  if (!Number.isFinite(residuals.maxElectricModeConditionNumber) || residuals.illConditionedElectricModeCount > 0) {
    warnings.push(`${residuals.illConditionedElectricModeCount} Li electric mode-basis modes exceed condition threshold ${modalConditionWarningThreshold(tolerance).toExponential(3)}.`);
  }
  if (residuals.maxPropagationMagnitude > 1 + propagationTolerance) {
    warnings.push(`Li mode propagation magnitude ${residuals.maxPropagationMagnitude.toExponential(3)} exceeds passive forward-propagation bound.`);
  }
  return warnings;
}

function validateSpec(spec: VectorRcwa2dLiModeBasisDiagnosticSpec): void {
  if (!Number.isFinite(spec.thicknessM) || spec.thicknessM < 0) throw new Error("2D vector Li mode-basis thicknessM must be finite and nonnegative");
}

function roundMode(mode: VectorRcwa2dLiModeBasisMode): VectorRcwa2dLiModeBasisMode {
  return {
    ...mode,
    eigenvalue: cround(mode.eigenvalue),
    normalizedKz: cround(mode.normalizedKz),
    eigenResidual: round(mode.eigenResidual),
    nearestExpectedEigenvalueResidual: mode.nearestExpectedEigenvalueResidual === null ? null : round(mode.nearestExpectedEigenvalueResidual),
    propagationPhase: cround(mode.propagationPhase),
    propagationFactor: cround(mode.propagationFactor),
    propagationMagnitude: round(mode.propagationMagnitude),
    vectorL2Norm: round(mode.vectorL2Norm)
  };
}

function roundResiduals(residuals: VectorRcwa2dLiModeBasisDiagnostic["residuals"]): VectorRcwa2dLiModeBasisDiagnostic["residuals"] {
  return {
    maxModeEigenResidual: round(residuals.maxModeEigenResidual),
    gramIdentityResidual: round(residuals.gramIdentityResidual),
    maxExpectedEigenvalueResidual: residuals.maxExpectedEigenvalueResidual === null ? null : round(residuals.maxExpectedEigenvalueResidual),
    maxExpectedEigenvalueMatchingResidual: residuals.maxExpectedEigenvalueMatchingResidual === null ? null : round(residuals.maxExpectedEigenvalueMatchingResidual),
    liOperatorHomogeneousResidual: residuals.liOperatorHomogeneousResidual === null ? null : round(residuals.liOperatorHomogeneousResidual),
    liOperatorDirectResidual: round(residuals.liOperatorDirectResidual),
    minPropagationMagnitude: round(residuals.minPropagationMagnitude),
    maxPropagationMagnitude: round(residuals.maxPropagationMagnitude),
    maxElectricModeConditionNumber: round(residuals.maxElectricModeConditionNumber),
    illConditionedElectricModeCount: residuals.illConditionedElectricModeCount,
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
