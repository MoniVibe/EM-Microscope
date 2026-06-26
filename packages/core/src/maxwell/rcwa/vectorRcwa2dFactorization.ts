import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs } from "../complex";
import {
  multiplyComplexMatrices,
  subtractComplexMatrices
} from "./scatteringMatrix";
import { identityComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import { buildVectorRcwa2dFoundation, type VectorRcwa2dFoundation, type VectorRcwa2dFoundationSpec } from "./vectorRcwa2dFoundation";

export type VectorRcwa2dFactorizationDiagnosticSpec = VectorRcwa2dFoundationSpec & {
  tolerance?: number;
};

export type VectorRcwa2dFactorizationDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dFactorizationDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.factorization-diagnostic.v0";
  foundationHash: string;
  scalarMatrixSize: number;
  vectorBlockSize: number;
  tolerance: number;
  factorizationMode: "direct-epsilon-and-inverse-rule";
  residuals: {
    epsilonTimesInverseResidual: number;
    inverseTimesEpsilonResidual: number;
    kxEpsilonCommutatorResidual: number;
    kyEpsilonCommutatorResidual: number;
    kxInverseEpsilonCommutatorResidual: number;
    kyInverseEpsilonCommutatorResidual: number;
  };
  warnings: string[];
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dFactorizationDiagnosticLimitations = [
  "This diagnoses 2D Fourier convolution and inverse-rule factorization matrices before the patterned vector eigensystem is solved.",
  "Patterned truncated convolution products are not expected to be exact identities; warnings should drive harmonic/factorization convergence, not be treated as production validation.",
  "Normal-vector Li factorization, patterned vector modes, and 2D S-matrix construction remain gated."
] as const;

export function analyzeVectorRcwa2dFactorization(spec: VectorRcwa2dFactorizationDiagnosticSpec): VectorRcwa2dFactorizationDiagnostic {
  const foundation = buildVectorRcwa2dFoundation(spec);
  const tolerance = spec.tolerance ?? 1e-10;
  const residuals = factorizationResiduals(foundation);
  const maxProductResidual = Math.max(residuals.epsilonTimesInverseResidual, residuals.inverseTimesEpsilonResidual);
  const warnings: string[] = [];
  if (maxProductResidual > tolerance) {
    warnings.push(`Truncated epsilon/inverse-epsilon product residual ${maxProductResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dFactorizationDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.factorization-diagnostic.v0" as const,
    foundationHash: foundation.resultHash,
    scalarMatrixSize: foundation.scalarMatrixSize,
    vectorBlockSize: foundation.vectorBlockSize,
    tolerance,
    factorizationMode: "direct-epsilon-and-inverse-rule" as const,
    residuals,
    warnings,
    limitations: [...vectorRcwa2dFactorizationDiagnosticLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function factorizationResiduals(foundation: VectorRcwa2dFoundation): VectorRcwa2dFactorizationDiagnostic["residuals"] {
  const epsilon = foundation.matrices.epsilonConvolution;
  const inverseEpsilon = foundation.matrices.inverseEpsilonConvolution;
  const identity = identityComplexMatrix(foundation.scalarMatrixSize);
  return {
    epsilonTimesInverseResidual: maxMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(epsilon, inverseEpsilon), identity)),
    inverseTimesEpsilonResidual: maxMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseEpsilon, epsilon), identity)),
    kxEpsilonCommutatorResidual: commutatorResidual(foundation.matrices.normalizedKxDiagonal, epsilon),
    kyEpsilonCommutatorResidual: commutatorResidual(foundation.matrices.normalizedKyDiagonal, epsilon),
    kxInverseEpsilonCommutatorResidual: commutatorResidual(foundation.matrices.normalizedKxDiagonal, inverseEpsilon),
    kyInverseEpsilonCommutatorResidual: commutatorResidual(foundation.matrices.normalizedKyDiagonal, inverseEpsilon)
  };
}

function commutatorResidual(left: ComplexMatrix, right: ComplexMatrix): number {
  return maxMatrixAbs(subtractComplexMatrices(
    multiplyComplexMatrices(left, right),
    multiplyComplexMatrices(right, left)
  ));
}

function maxMatrixAbs(matrix: ComplexMatrix): number {
  return matrix.reduce((max, row) => row.reduce((rowMax, value) => Math.max(rowMax, cabs(value)), max), 0);
}

function roundResiduals(residuals: VectorRcwa2dFactorizationDiagnostic["residuals"]): VectorRcwa2dFactorizationDiagnostic["residuals"] {
  return {
    epsilonTimesInverseResidual: round(residuals.epsilonTimesInverseResidual),
    inverseTimesEpsilonResidual: round(residuals.inverseTimesEpsilonResidual),
    kxEpsilonCommutatorResidual: round(residuals.kxEpsilonCommutatorResidual),
    kyEpsilonCommutatorResidual: round(residuals.kyEpsilonCommutatorResidual),
    kxInverseEpsilonCommutatorResidual: round(residuals.kxInverseEpsilonCommutatorResidual),
    kyInverseEpsilonCommutatorResidual: round(residuals.kyInverseEpsilonCommutatorResidual)
  };
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
