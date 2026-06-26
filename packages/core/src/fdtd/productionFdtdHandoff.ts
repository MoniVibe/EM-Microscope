import { fnv1a64, stableStringify } from "../scene/hashScene";
import type { FiniteTarget } from "../geometry/commonGeometry";
import type { CoherentMode, ComplexFieldMonitorSample } from "../physics/modes";

export type ProductionFdtdRuntime = {
  engine: "meep";
  solverVersion: string;
  containerImage?: string;
  executionMode: "external-process" | "external-container";
  licenseBoundary: "external-only-pending-review";
};

export type ProductionFdtdBoundary = {
  pmlThicknessM: number;
  boundaryCondition: "pml" | "periodic-bloch";
  blochK?: readonly [number, number, number];
};

export type ProductionFdtdConvergencePlan = {
  spatialResolutionM: number;
  resolutionSweepM: number[];
  pmlThicknessSweepM: number[];
  normalizationRunRequired: true;
  scatteredFieldSubtractionRequired: true;
};

export type ProductionFdtdJobManifest = {
  schema: "emmicro.fdtd.productionJobManifest.v1";
  id: string;
  label: string;
  status: "external-required" | "blocked";
  targetId: string;
  targetHash: string;
  sourceModeCount: number;
  monitorCount: number;
  runtime: ProductionFdtdRuntime;
  boundary: ProductionFdtdBoundary;
  convergence: ProductionFdtdConvergencePlan;
  requiredEvidence: string[];
  outputContracts: string[];
  warnings: string[];
  manifestHash: string;
};

export const productionFdtdRequiredEvidence = [
  "pinned solver version and container/process receipt",
  "deterministic scene hash",
  "PML or Bloch boundary configuration",
  "spatial-resolution sweep",
  "PML-thickness sweep",
  "incident-field normalization run",
  "scattered-field subtraction receipt",
  "frequency-domain monitor export",
  "near-to-far complex E/H export",
  "resource estimate",
  "convergence report",
  "complete input/output evidence bundle"
] as const;

export function createProductionFdtdJobManifest(input: {
  id: string;
  label: string;
  target: FiniteTarget;
  sourceModes: readonly CoherentMode[];
  monitors?: readonly ComplexFieldMonitorSample[];
  runtime: ProductionFdtdRuntime;
  boundary: ProductionFdtdBoundary;
  convergence: ProductionFdtdConvergencePlan;
}): ProductionFdtdJobManifest {
  const warnings = validateProductionFdtdInput(input.target, input.runtime, input.boundary, input.convergence);
  const draft = {
    schema: "emmicro.fdtd.productionJobManifest.v1" as const,
    id: input.id,
    label: input.label,
    status: warnings.some((warning) => warning.startsWith("Blocked:")) ? "blocked" as const : "external-required" as const,
    targetId: input.target.id,
    targetHash: finiteTargetHash(input.target),
    sourceModeCount: input.sourceModes.length,
    monitorCount: input.monitors?.length ?? 0,
    runtime: input.runtime,
    boundary: input.boundary,
    convergence: input.convergence,
    requiredEvidence: [...productionFdtdRequiredEvidence],
    outputContracts: [
      "ComplexFieldMonitorSample for near fields",
      "complex E/H angular spectrum for near-to-far collection",
      "SolverDiagnostics with spatialResolutionM, energyResidual, convergenceEstimate, and warnings"
    ],
    warnings
  };
  return {
    ...draft,
    manifestHash: fnv1a64(stableStringify(draft))
  };
}

export function finiteTargetHash(target: FiniteTarget): string {
  validateFiniteTarget(target);
  return fnv1a64(stableStringify(target));
}

function validateProductionFdtdInput(
  target: FiniteTarget,
  runtime: ProductionFdtdRuntime,
  boundary: ProductionFdtdBoundary,
  convergence: ProductionFdtdConvergencePlan
): string[] {
  const warnings = validateFiniteTarget(target);
  if (!runtime.solverVersion) warnings.push("Blocked: production FDTD runtime must pin a solverVersion.");
  if (runtime.licenseBoundary !== "external-only-pending-review") warnings.push("Blocked: GPL solver boundary must remain external until licensing review.");
  if (boundary.pmlThicknessM <= 0) warnings.push("Blocked: PML thickness must be positive.");
  if (convergence.spatialResolutionM <= 0) warnings.push("Blocked: spatialResolutionM must be positive.");
  if (convergence.resolutionSweepM.length < 2) warnings.push("Resolution convergence should include at least two spatial resolutions.");
  if (convergence.pmlThicknessSweepM.length < 2) warnings.push("PML convergence should include at least two thicknesses.");
  return warnings;
}

function validateFiniteTarget(target: FiniteTarget): string[] {
  if (target.schema !== "emmicro.geometry.finiteTarget.v1") throw new Error("production FDTD requires a finite target geometry");
  if (target.domainSizeM.some((size) => size <= 0 || !Number.isFinite(size))) throw new Error("finite target domainSizeM values must be positive");
  const warnings: string[] = [];
  if (target.objects.length === 0) warnings.push("Finite target has no objects; use planar/free-space references before production FDTD.");
  for (const object of target.objects) {
    if (!object.id || !object.materialId) throw new Error("finite target objects require id and materialId");
  }
  return warnings;
}
