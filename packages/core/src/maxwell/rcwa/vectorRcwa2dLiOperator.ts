import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cneg, cround } from "../complex";
import { identityComplexMatrix, zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  addComplexMatrices,
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices
} from "./scatteringMatrix";
import { buildVectorRcwa2dFoundation } from "./vectorRcwa2dFoundation";
import {
  diagnoseVectorRcwa2dLiFactorization,
  type VectorRcwa2dLiFactorizationDiagnostic,
  type VectorRcwa2dLiFactorizationDiagnosticSpec
} from "./vectorRcwa2dLiFactorization";
import {
  assembleVectorRcwa2dOperator,
  type VectorRcwa2dOperatorAssembly,
  type VectorRcwa2dOperatorHomogeneousLimit
} from "./vectorRcwa2dOperator";

export type VectorRcwa2dLiOperatorDiagnosticSpec = VectorRcwa2dLiFactorizationDiagnosticSpec & {
  liOperatorTolerance?: number;
};

export type VectorRcwa2dLiOperatorDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dLiOperatorDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-li-operator-diagnostic.v0";
  method: "normal-vector-li-q-with-direct-inverse-p";
  directOperatorHash: string;
  liFactorizationHash: string;
  assemblyKind: VectorRcwa2dLiFactorizationDiagnostic["assemblyKind"];
  scalarMatrixSize: number;
  vectorBlockSize: number;
  liOperatorTolerance: number;
  matrices: {
    p: ComplexMatrix;
    q: ComplexMatrix;
    negativePqEigenOperator: ComplexMatrix;
    negativeQpEigenOperator: ComplexMatrix;
  };
  homogeneousLimit: VectorRcwa2dOperatorHomogeneousLimit;
  residuals: {
    liQDirectResidual: number;
    liEigenOperatorDirectResidual: number;
    homogeneousEigenvalueResidual: number | null;
    pqQpCommutatorResidual: number;
    inheritedLiDirectDifferenceResidual: number;
    inheritedNormalUnitMagnitudeResidual: number | null;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-210-li-factorization-validation" | "RCWA-211-li-factorized-eigensystem" | "RCWA-237-li-factorized-mode-tracking" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dLiOperatorLimitations = [
  "This assembles a parallel 2D vector P/Q eigen-operator candidate using the existing direct inverse-epsilon P block and a normal-vector Li-factorized transverse-permittivity Q block.",
  "The homogeneous limit must agree with the direct operator and the per-order kz^2 eigenvalue operator.",
  "Patterned Li-operator use remains diagnostic-only until the factorized eigensystem, biorthogonal mode tracking, stack/order output, and external 2D benchmarks validate the path."
] as const;

export function diagnoseVectorRcwa2dLiOperator(spec: VectorRcwa2dLiOperatorDiagnosticSpec): VectorRcwa2dLiOperatorDiagnostic {
  const foundation = buildVectorRcwa2dFoundation(spec);
  const direct = assembleVectorRcwa2dOperator({
    ...spec,
    tolerance: spec.liOperatorTolerance ?? spec.liFactorizationTolerance ?? spec.tolerance
  });
  const li = diagnoseVectorRcwa2dLiFactorization({
    ...spec,
    liFactorizationTolerance: spec.liOperatorTolerance ?? spec.liFactorizationTolerance ?? spec.tolerance
  });
  const liOperatorTolerance = spec.liOperatorTolerance ?? spec.liFactorizationTolerance ?? spec.tolerance ?? 1e-9;
  const blocks = splitVectorBlocks(li.matrices.liFactorizedVectorPermittivity, foundation.scalarMatrixSize);
  const p = direct.matrices.p;
  const q = assembleLiQMatrix({
    kx: foundation.matrices.normalizedKxDiagonal,
    ky: foundation.matrices.normalizedKyDiagonal,
    vectorPermittivity: blocks
  });
  const negativePqEigenOperator = negateComplexMatrix(multiplyComplexMatrices(p, q));
  const negativeQpEigenOperator = negateComplexMatrix(multiplyComplexMatrices(q, p));
  const homogeneousLimit = li.assemblyKind === "homogeneous"
    ? {
      ...direct.homogeneousLimit,
      maxEigenvalueResidual: direct.homogeneousLimit.kind === "homogeneous"
        ? homogeneousEigenvalueResidual(direct.homogeneousLimit, negativePqEigenOperator, foundation.scalarMatrixSize)
        : null
    } as VectorRcwa2dOperatorHomogeneousLimit
    : direct.homogeneousLimit;
  const residuals = {
    liQDirectResidual: maxComplexMatrixAbs(subtractComplexMatrices(q, direct.matrices.q)),
    liEigenOperatorDirectResidual: maxComplexMatrixAbs(subtractComplexMatrices(negativePqEigenOperator, direct.matrices.negativePqEigenOperator)),
    homogeneousEigenvalueResidual: homogeneousLimit.maxEigenvalueResidual,
    pqQpCommutatorResidual: maxComplexMatrixAbs(subtractComplexMatrices(negativePqEigenOperator, negativeQpEigenOperator)),
    inheritedLiDirectDifferenceResidual: li.residuals.liDirectDifferenceResidual,
    inheritedNormalUnitMagnitudeResidual: li.residuals.normalUnitMagnitudeResidual,
    patternedProductionBlocker: li.assemblyKind === "patterned-or-truncated" ? 1 : 0
  };
  const warnings = [
    ...li.warnings.map((warning) => `li-factorization: ${warning}`),
    ...residualWarnings(residuals, liOperatorTolerance)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiOperatorDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-li-operator-diagnostic.v0" as const,
    method: "normal-vector-li-q-with-direct-inverse-p" as const,
    directOperatorHash: direct.resultHash,
    liFactorizationHash: li.resultHash,
    assemblyKind: li.assemblyKind,
    scalarMatrixSize: foundation.scalarMatrixSize,
    vectorBlockSize: foundation.vectorBlockSize,
    liOperatorTolerance,
    matrices: {
      p,
      q,
      negativePqEigenOperator,
      negativeQpEigenOperator
    },
    homogeneousLimit,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-210-li-factorization-validation" as const,
      "RCWA-211-li-factorized-eigensystem" as const,
      "RCWA-237-li-factorized-mode-tracking" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dLiOperatorLimitations]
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
      homogeneousLimit: roundHomogeneousLimit(draft.homogeneousLimit),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function assembleLiQMatrix(input: {
  kx: ComplexMatrix;
  ky: ComplexMatrix;
  vectorPermittivity: {
    xx: ComplexMatrix;
    xy: ComplexMatrix;
    yx: ComplexMatrix;
    yy: ComplexMatrix;
  };
}): ComplexMatrix {
  return blockMatrix({
    topLeft: addComplexMatrices(multiplyComplexMatrices(input.kx, input.ky), input.vectorPermittivity.yx),
    topRight: subtractComplexMatrices(input.vectorPermittivity.yy, multiplyComplexMatrices(input.kx, input.kx)),
    bottomLeft: subtractComplexMatrices(multiplyComplexMatrices(input.ky, input.ky), input.vectorPermittivity.xx),
    bottomRight: subtractComplexMatrices(negateComplexMatrix(multiplyComplexMatrices(input.ky, input.kx)), input.vectorPermittivity.xy)
  });
}

function splitVectorBlocks(matrix: ComplexMatrix, scalarSize: number): {
  xx: ComplexMatrix;
  xy: ComplexMatrix;
  yx: ComplexMatrix;
  yy: ComplexMatrix;
} {
  return {
    xx: subMatrix(matrix, 0, 0, scalarSize),
    xy: subMatrix(matrix, 0, scalarSize, scalarSize),
    yx: subMatrix(matrix, scalarSize, 0, scalarSize),
    yy: subMatrix(matrix, scalarSize, scalarSize, scalarSize)
  };
}

function subMatrix(matrix: ComplexMatrix, rowOffset: number, colOffset: number, size: number): ComplexMatrix {
  return Array.from({ length: size }, (_, row) => (
    Array.from({ length: size }, (__, col) => matrix[row + rowOffset]![col + colOffset]!)
  ));
}

function homogeneousEigenvalueResidual(
  limit: VectorRcwa2dOperatorHomogeneousLimit,
  operator: ComplexMatrix,
  scalarSize: number
): number | null {
  if (limit.kind !== "homogeneous") return null;
  const expected = zeroComplexMatrix(scalarSize * 2, scalarSize * 2);
  for (let index = 0; index < scalarSize; index += 1) {
    expected[index]![index] = limit.expectedEigenvalues[index]!;
    expected[index + scalarSize]![index + scalarSize] = limit.expectedEigenvalues[index]!;
  }
  return maxComplexMatrixAbs(subtractComplexMatrices(operator, expected));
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

function residualWarnings(residuals: VectorRcwa2dLiOperatorDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.homogeneousEigenvalueResidual !== null && residuals.homogeneousEigenvalueResidual > tolerance) {
    warnings.push(`Li-operator homogeneous eigenvalue residual ${residuals.homogeneousEigenvalueResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.homogeneousEigenvalueResidual !== null && residuals.liQDirectResidual > tolerance) {
    warnings.push(`Li/direct homogeneous Q residual ${residuals.liQDirectResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.pqQpCommutatorResidual > tolerance && residuals.patternedProductionBlocker === 0) {
    warnings.push(`Li-operator -P*Q/-Q*P commutator residual ${residuals.pqQpCommutatorResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.patternedProductionBlocker > 0) {
    warnings.push("Patterned Li P/Q operator is assembled as a diagnostic candidate only; factorized eigensystem, mode tracking, and external order benchmarks are still required.");
  }
  return warnings;
}

function roundHomogeneousLimit(limit: VectorRcwa2dOperatorHomogeneousLimit): VectorRcwa2dOperatorHomogeneousLimit {
  if (limit.kind === "patterned-or-truncated") return limit;
  return {
    ...limit,
    maxEigenvalueResidual: round(limit.maxEigenvalueResidual),
    expectedEigenvalues: limit.expectedEigenvalues.map((value) => cround(value))
  };
}

function roundResiduals(residuals: VectorRcwa2dLiOperatorDiagnostic["residuals"]): VectorRcwa2dLiOperatorDiagnostic["residuals"] {
  return {
    liQDirectResidual: round(residuals.liQDirectResidual),
    liEigenOperatorDirectResidual: round(residuals.liEigenOperatorDirectResidual),
    homogeneousEigenvalueResidual: residuals.homogeneousEigenvalueResidual === null ? null : round(residuals.homogeneousEigenvalueResidual),
    pqQpCommutatorResidual: round(residuals.pqQpCommutatorResidual),
    inheritedLiDirectDifferenceResidual: round(residuals.inheritedLiDirectDifferenceResidual),
    inheritedNormalUnitMagnitudeResidual: residuals.inheritedNormalUnitMagnitudeResidual === null ? null : round(residuals.inheritedNormalUnitMagnitudeResidual),
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
