import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cround } from "../complex";
import { zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  cascadeScatteringMatricesRightAssociatedWithDiagnostics,
  cascadeScatteringMatricesWithDiagnostics,
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices,
  type RcwaScatteringMatrix
} from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dAdmittanceBasis,
  type VectorRcwa2dAdmittanceBasisDiagnostic,
  type VectorRcwa2dAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dAdmittanceBasis";
import {
  diagnoseVectorRcwa2dInterfaceMatchingFromBases,
  type VectorRcwa2dInterfaceMatchingDiagnostic,
  type VectorRcwa2dInterfaceScatteringBlocks
} from "./vectorRcwa2dInterfaceMatching";
import { diagnoseVectorRcwa2dModeBasis, type VectorRcwa2dModeBasisDiagnostic } from "./vectorRcwa2dModeBasis";
import { diagnoseVectorRcwa2dModeSortingFromDiagnostics } from "./vectorRcwa2dModeSorting";

export type VectorRcwa2dStackSMatrixDiagnosticSpec = {
  id: string;
  label: string;
  leftExterior: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  layers: VectorRcwa2dAdmittanceBasisDiagnosticSpec[];
  rightExterior: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  tolerance?: number;
  includeModeSortingEvidence?: boolean;
};

export type VectorRcwa2dStackSMatrixDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dStackSMatrixDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-stack-smatrix-diagnostic.v0";
  method: "interface-propagation-redheffer-stack";
  stackKind: "homogeneous-self-stack" | "homogeneous-stack" | "patterned-or-truncated-stack";
  layerCount: number;
  vectorBlockSize: number;
  tolerance: number;
  interfaceHashes: string[];
  layerModeBasisHashes: string[];
  modeSortingHashes: string[];
  scattering: VectorRcwa2dInterfaceScatteringBlocks;
  residuals: {
    maxInterfaceResidual: number;
    maxInterfaceSystemConditionNumber: number;
    maxRedhefferDenominatorConditionNumber: number;
    maxModeSortingPermutationResidual: number;
    maxModeSortingEigenResidual: number;
    maxModeSortingHomogeneousTwoModesResidual: number | null;
    maxModeSortingHomogeneousSpectrumMatchingResidual: number | null;
    modalBasisMismatchResidual: number;
    cascadeAssociativityResidual: number;
    propagationPassivityExcess: number;
    selfStackReflectionResidual: number | null;
    selfStackTransmissionResidual: number | null;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-230-2d-stack-validation" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dStackSMatrixLimitations = [
  "This builds a 2D vector RCWA multilayer stack S-matrix by cascading interface and propagation stages with the Redheffer star product.",
  "It validates homogeneous self-stacks as zero-reflection with transmission equal to the product of layer propagation diagonals and reports mode sorting plus Redheffer denominator conditioning for the cascade.",
  "Patterned stacks consume deterministic mode-sorting diagnostics but remain diagnostic-only until patterned order-field extraction and external 2D benchmark validation are implemented."
] as const;

export function diagnoseVectorRcwa2dStackSMatrix(spec: VectorRcwa2dStackSMatrixDiagnosticSpec): VectorRcwa2dStackSMatrixDiagnostic {
  validateSpec(spec);
  const media = [spec.leftExterior, ...spec.layers, spec.rightExterior];
  const bases = media.map((medium) => diagnoseVectorRcwa2dAdmittanceBasis(medium));
  const size = bases[0]!.vectorBlockSize;
  validateCompatibleSizes(bases);
  const tolerance = spec.tolerance ?? Math.max(...bases.map((basis) => basis.admittanceTolerance));
  const includeModeSortingEvidence = spec.includeModeSortingEvidence ?? true;
  const mediaModeBases = includeModeSortingEvidence ? media.map((medium) => diagnoseVectorRcwa2dModeBasis(medium)) : null;
  const layerModeBases = mediaModeBases
    ? mediaModeBases.slice(1, 1 + spec.layers.length)
    : spec.layers.map((layer) => diagnoseVectorRcwa2dModeBasis(layer));
  const modeSortings = mediaModeBases
    ? media.map((_, index) => diagnoseVectorRcwa2dModeSortingFromDiagnostics({
        id: `${spec.id}-mode-sorting-${index}`,
        label: `${spec.label} mode sorting ${index}`,
        admittance: bases[index]!,
        modeBasis: mediaModeBases[index]!,
        sortingTolerance: tolerance
      }))
    : [];
  const interfaces: VectorRcwa2dInterfaceMatchingDiagnostic[] = [];
  const stages: RcwaScatteringMatrix[] = [];
  for (let index = 0; index < media.length - 1; index += 1) {
    const left = bases[index]!;
    const right = bases[index + 1]!;
    const diagnostic = diagnoseVectorRcwa2dInterfaceMatchingFromBases({
      id: `${spec.id}-interface-${index}`,
      label: `${spec.label} interface ${index}`,
      left,
      right,
      tolerance
    });
    interfaces.push(diagnostic);
    stages.push(scatteringMatrixFrom(diagnostic.scattering, size));
    if (index < layerModeBases.length) stages.push(propagationScattering(size, layerModeBases[index]!.matrices.propagationDiagonal));
  }
  const cascade = cascadeScatteringMatricesWithDiagnostics(size, stages);
  const reversedCascade = cascadeScatteringMatricesRightAssociatedWithDiagnostics(size, stages);
  const combined = cascade.scattering;
  const reversed = reversedCascade.scattering;
  const scattering = {
    s11: combined.s11,
    s12: combined.s12,
    s21: combined.s21,
    s22: combined.s22
  };
  const modalBasisMismatchResidual = basisMismatchResidual(bases);
  const selfStack = modalBasisMismatchResidual <= tolerance && bases.every((basis) => basis.assemblyKind === "homogeneous");
  const expectedTransmission = expectedSelfStackTransmission(size, layerModeBases);
  const residuals = {
    maxInterfaceResidual: Math.max(...interfaces.map((diagnostic) => diagnostic.residuals.interfaceEquationResidual)),
    maxInterfaceSystemConditionNumber: Math.max(...interfaces.map((diagnostic) => diagnostic.residuals.interfaceSystemConditionNumber)),
    maxRedhefferDenominatorConditionNumber: Math.max(
      cascade.maxRedhefferDenominatorConditionNumber,
      reversedCascade.maxRedhefferDenominatorConditionNumber
    ),
    maxModeSortingPermutationResidual: modeSortings.length ? Math.max(...modeSortings.map((sorting) => sorting.residuals.sortedPermutationResidual)) : 0,
    maxModeSortingEigenResidual: modeSortings.length ? Math.max(...modeSortings.map((sorting) => sorting.residuals.maxModeEigenResidual)) : 0,
    maxModeSortingHomogeneousTwoModesResidual: nullableMax(modeSortings.map((sorting) => sorting.residuals.homogeneousTwoModesPerHarmonicResidual)),
    maxModeSortingHomogeneousSpectrumMatchingResidual: nullableMax(modeSortings.map((sorting) => sorting.residuals.maxExpectedEigenvalueMatchingResidual)),
    modalBasisMismatchResidual,
    cascadeAssociativityResidual: scatteringResidual(combined, reversed),
    propagationPassivityExcess: Math.max(0, ...layerModeBases.map((basis) => basis.residuals.maxPropagationMagnitude - 1)),
    selfStackReflectionResidual: selfStack
      ? Math.max(maxComplexMatrixAbs(scattering.s11), maxComplexMatrixAbs(scattering.s22))
      : null,
    selfStackTransmissionResidual: selfStack
      ? Math.max(
          maxComplexMatrixAbs(subtractComplexMatrices(scattering.s12, expectedTransmission)),
          maxComplexMatrixAbs(subtractComplexMatrices(scattering.s21, expectedTransmission))
        )
      : null
  };
  const stackKind = bases.every((basis) => basis.assemblyKind === "homogeneous")
    ? selfStack ? "homogeneous-self-stack" as const : "homogeneous-stack" as const
    : "patterned-or-truncated-stack" as const;
  const warnings = [
    ...bases.flatMap((basis, index) => prefixedWarnings(`medium-${index}`, basis.warnings)),
    ...modeSortings.flatMap((sorting, index) => prefixedWarnings(`mode-sorting-${index}`, sorting.warnings)),
    ...interfaces.flatMap((diagnostic, index) => prefixedWarnings(`interface-${index}`, diagnostic.warnings)),
    ...residualWarnings(residuals, tolerance),
    ...patternedWarnings(stackKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dStackSMatrixDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-stack-smatrix-diagnostic.v0" as const,
    method: "interface-propagation-redheffer-stack" as const,
    stackKind,
    layerCount: spec.layers.length,
    vectorBlockSize: size,
    tolerance,
    interfaceHashes: interfaces.map((diagnostic) => diagnostic.resultHash),
    layerModeBasisHashes: layerModeBases.map((basis) => basis.resultHash),
    modeSortingHashes: modeSortings.map((sorting) => sorting.resultHash),
    scattering,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-230-2d-stack-validation" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dStackSMatrixLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      scattering: roundScattering(draft.scattering),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function validateSpec(spec: VectorRcwa2dStackSMatrixDiagnosticSpec): void {
  if (spec.layers.length < 1) throw new Error("2D vector stack S-matrix diagnostic requires at least one layer");
}

function validateCompatibleSizes(bases: readonly VectorRcwa2dAdmittanceBasisDiagnostic[]): void {
  const expected = bases[0]?.vectorBlockSize;
  if (!expected) throw new Error("2D vector stack S-matrix diagnostic requires at least two media");
  const mismatch = bases.find((basis) => basis.vectorBlockSize !== expected);
  if (mismatch) throw new Error(`2D vector stack S-matrix requires matching modal sizes, got ${bases.map((basis) => basis.vectorBlockSize).join(", ")}`);
}

function propagationScattering(size: number, propagationDiagonal: ComplexMatrix): RcwaScatteringMatrix {
  return {
    size,
    s11: zeroComplexMatrix(size, size),
    s12: propagationDiagonal,
    s21: propagationDiagonal,
    s22: zeroComplexMatrix(size, size)
  };
}

function scatteringMatrixFrom(blocks: VectorRcwa2dInterfaceScatteringBlocks, size: number): RcwaScatteringMatrix {
  return { size, ...blocks };
}

function expectedSelfStackTransmission(size: number, layerModeBases: readonly VectorRcwa2dModeBasisDiagnostic[]): ComplexMatrix {
  return layerModeBases.reduce(
    (combined, basis) => multiplyComplexMatrices(combined, basis.matrices.propagationDiagonal),
    identityComplexMatrix(size)
  );
}

function identityComplexMatrix(size: number): ComplexMatrix {
  const output = zeroComplexMatrix(size, size);
  for (let index = 0; index < size; index += 1) output[index]![index] = { re: 1, im: 0 };
  return output;
}

function basisMismatchResidual(bases: readonly VectorRcwa2dAdmittanceBasisDiagnostic[]): number {
  const reference = bases[0]!;
  return bases.slice(1).reduce((max, basis) => Math.max(
    max,
    maxComplexMatrixAbs(subtractComplexMatrices(reference.matrices.electricBoundaryBasis, basis.matrices.electricBoundaryBasis)),
    maxComplexMatrixAbs(subtractComplexMatrices(reference.matrices.magneticBoundaryBasis, basis.matrices.magneticBoundaryBasis))
  ), 0);
}

function nullableMax(values: ReadonlyArray<number | null>): number | null {
  const finite = values.filter((value): value is number => value !== null);
  return finite.length ? Math.max(...finite) : null;
}

function scatteringResidual(left: RcwaScatteringMatrix, right: RcwaScatteringMatrix): number {
  return Math.max(
    maxComplexMatrixAbs(subtractComplexMatrices(left.s11, right.s11)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s12, right.s12)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s21, right.s21)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s22, right.s22))
  );
}

function prefixedWarnings(prefix: string, warnings: readonly string[]): string[] {
  return warnings.map((warning) => `${prefix}: ${warning}`);
}

function residualWarnings(residuals: VectorRcwa2dStackSMatrixDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.maxInterfaceResidual > tolerance) warnings.push(`stack interface residual ${residuals.maxInterfaceResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxInterfaceSystemConditionNumber) || residuals.maxInterfaceSystemConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max stack interface system condition estimate ${residuals.maxInterfaceSystemConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxRedhefferDenominatorConditionNumber) || residuals.maxRedhefferDenominatorConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max stack Redheffer denominator condition estimate ${residuals.maxRedhefferDenominatorConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (residuals.maxModeSortingPermutationResidual > 0) warnings.push("stack mode sorting did not produce a complete permutation for every medium.");
  if (residuals.maxModeSortingEigenResidual > tolerance) warnings.push(`stack mode sorting inherited eigen residual ${residuals.maxModeSortingEigenResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.maxModeSortingHomogeneousTwoModesResidual !== null && residuals.maxModeSortingHomogeneousTwoModesResidual > 0) warnings.push("stack mode sorting did not find exactly two vector modes per harmonic in a homogeneous medium.");
  if (residuals.maxModeSortingHomogeneousSpectrumMatchingResidual !== null && residuals.maxModeSortingHomogeneousSpectrumMatchingResidual > tolerance) warnings.push(`stack mode sorting homogeneous spectrum matching residual ${residuals.maxModeSortingHomogeneousSpectrumMatchingResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.cascadeAssociativityResidual > tolerance) warnings.push(`stack Redheffer associativity residual ${residuals.cascadeAssociativityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.propagationPassivityExcess > tolerance) warnings.push(`stack propagation passivity excess ${residuals.propagationPassivityExcess.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackReflectionResidual !== null && residuals.selfStackReflectionResidual > tolerance) warnings.push(`self-stack reflection residual ${residuals.selfStackReflectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackTransmissionResidual !== null && residuals.selfStackTransmissionResidual > tolerance) warnings.push(`self-stack transmission residual ${residuals.selfStackTransmissionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dStackSMatrixDiagnostic["stackKind"]): string[] {
  if (kind !== "patterned-or-truncated-stack") return [];
  return ["Patterned 2D vector stack S-matrices remain diagnostic-only until patterned order fields and external stack benchmarks validate the sorted modal cascade."];
}

function roundScattering(scattering: VectorRcwa2dInterfaceScatteringBlocks): VectorRcwa2dInterfaceScatteringBlocks {
  return {
    s11: roundComplexMatrix(scattering.s11),
    s12: roundComplexMatrix(scattering.s12),
    s21: roundComplexMatrix(scattering.s21),
    s22: roundComplexMatrix(scattering.s22)
  };
}

function roundResiduals(residuals: VectorRcwa2dStackSMatrixDiagnostic["residuals"]): VectorRcwa2dStackSMatrixDiagnostic["residuals"] {
  return {
    maxInterfaceResidual: round(residuals.maxInterfaceResidual),
    maxInterfaceSystemConditionNumber: round(residuals.maxInterfaceSystemConditionNumber),
    maxRedhefferDenominatorConditionNumber: round(residuals.maxRedhefferDenominatorConditionNumber),
    maxModeSortingPermutationResidual: round(residuals.maxModeSortingPermutationResidual),
    maxModeSortingEigenResidual: round(residuals.maxModeSortingEigenResidual),
    maxModeSortingHomogeneousTwoModesResidual: residuals.maxModeSortingHomogeneousTwoModesResidual === null ? null : round(residuals.maxModeSortingHomogeneousTwoModesResidual),
    maxModeSortingHomogeneousSpectrumMatchingResidual: residuals.maxModeSortingHomogeneousSpectrumMatchingResidual === null ? null : round(residuals.maxModeSortingHomogeneousSpectrumMatchingResidual),
    modalBasisMismatchResidual: round(residuals.modalBasisMismatchResidual),
    cascadeAssociativityResidual: round(residuals.cascadeAssociativityResidual),
    propagationPassivityExcess: round(residuals.propagationPassivityExcess),
    selfStackReflectionResidual: residuals.selfStackReflectionResidual === null ? null : round(residuals.selfStackReflectionResidual),
    selfStackTransmissionResidual: residuals.selfStackTransmissionResidual === null ? null : round(residuals.selfStackTransmissionResidual)
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  if (!Number.isFinite(value)) return value;
  return Number(value.toFixed(12));
}

function interfaceConditionWarningThreshold(tolerance: number): number {
  return 1 / Math.sqrt(Math.max(tolerance, 1e-15));
}
