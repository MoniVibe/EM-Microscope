import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createFieldResidualArtifact,
  type FieldResidualArtifact
} from "../../validation/solverContracts";
import { runRigorousRcwa1d, type RigorousRcwa1dResult, type RigorousRcwa1dSpec } from "./rigorousRcwa1d";

export type RigorousRcwa1dBoundaryResidualInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dSpec;
  tolerance?: number;
};

export type RigorousRcwa1dBoundaryResidualResult = {
  schema: "emmicro.maxwell.rcwa.boundaryResidual.v1";
  id: string;
  label: string;
  status: FieldResidualArtifact["status"];
  rcwaResultHash: string;
  maxAbsResidual: number;
  maxRelativeResidual: number;
  artifact: FieldResidualArtifact;
  limitations: string[];
  resultHash: string;
};

export const rigorousRcwa1dBoundaryResidualLimitations = [
  "This artifact checks tangential boundary-continuity residuals for the current 1D single-layer RCWA boundary solve.",
  "It validates the solved Fourier-modal boundary equations, not 2D vector coupling, stack-level sidewall z-slicing, stable patterned-layer cascading, or external benchmark agreement.",
  "Passing this artifact is necessary evidence for production RCWA claims, not sufficient proof of full solver validation."
] as const;

export function runRigorousRcwa1dBoundaryResidual(input: RigorousRcwa1dBoundaryResidualInput): RigorousRcwa1dBoundaryResidualResult {
  const rcwa = runRigorousRcwa1d(input.spec);
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-8;
  const artifact = createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "boundary-continuity",
    metrics: [
      {
        id: "max-absolute-boundary-residual",
        label: "Maximum absolute tangential boundary residual",
        value: rcwa.boundaryResidual.maxAbsResidual,
        tolerance,
        unit: "field"
      },
      {
        id: "max-relative-boundary-residual",
        label: "Maximum relative tangential boundary residual",
        value: rcwa.boundaryResidual.maxRelativeResidual,
        tolerance,
        unit: "relative"
      }
    ],
    diagnostics: [diagnosticsFor(rcwa)],
    warnings: rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`)
  });
  const draft = {
    schema: "emmicro.maxwell.rcwa.boundaryResidual.v1" as const,
    id: input.id,
    label: input.label,
    status: artifact.status,
    rcwaResultHash: rcwa.resultHash,
    maxAbsResidual: rcwa.boundaryResidual.maxAbsResidual,
    maxRelativeResidual: rcwa.boundaryResidual.maxRelativeResidual,
    artifact,
    limitations: [...rigorousRcwa1dBoundaryResidualLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

function diagnosticsFor(rcwa: RigorousRcwa1dResult) {
  const truncationOrder = Math.floor(rcwa.harmonicCount / 2);
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: rcwa.solverVersion,
    energyResidual: rcwa.energyBalanceError,
    boundaryResidual: rcwa.boundaryResidual.maxRelativeResidual,
    harmonicTruncation: [-truncationOrder, truncationOrder],
    warnings: rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`),
    approximationLabels: rcwa.limitations
  });
}
