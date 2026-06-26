import type { FiniteTarget, PeriodicTarget } from "../geometry/commonGeometry";
import { isHomogeneousPeriodicTarget } from "../geometry/commonGeometry";
import type { CoherentMode } from "../physics/modes";
import {
  createProductionFdtdJobManifest,
  type ProductionFdtdBoundary,
  type ProductionFdtdConvergencePlan,
  type ProductionFdtdJobManifest,
  type ProductionFdtdRuntime
} from "../fdtd/productionFdtdHandoff";
import { createRigorousRcwaHandoff, type RigorousRcwaHandoff } from "./rigorousRcwaHandoff";

export type MaxwellReadinessBackend = "planar-tmm" | "rigorous-rcwa" | "production-fdtd" | "unsupported";
export type MaxwellReadinessStatus = "ready" | "scaffold-only" | "external-required" | "blocked";

export type MaxwellBackendReadinessReport = {
  schema: "emmicro.maxwell.backendReadiness.v1";
  id: string;
  label: string;
  recommendedBackend: MaxwellReadinessBackend;
  status: MaxwellReadinessStatus;
  sourceModeCount: number;
  rcwaHandoff?: RigorousRcwaHandoff;
  fdtdManifest?: ProductionFdtdJobManifest;
  blockers: string[];
  warnings: string[];
  requiredNextTasks: string[];
};

export function planMaxwellBackendReadiness(input: {
  id: string;
  label: string;
  sourceModes?: readonly CoherentMode[];
  periodicTarget?: PeriodicTarget;
  finiteTarget?: FiniteTarget;
  fdtd?: {
    runtime: ProductionFdtdRuntime;
    boundary: ProductionFdtdBoundary;
    convergence: ProductionFdtdConvergencePlan;
  };
}): MaxwellBackendReadinessReport {
  const sourceModeCount = input.sourceModes?.length ?? 0;
  const warnings: string[] = [];
  const blockers: string[] = [];

  if (input.periodicTarget && input.finiteTarget) {
    return {
      schema: "emmicro.maxwell.backendReadiness.v1",
      id: input.id,
      label: input.label,
      recommendedBackend: "unsupported",
      status: "blocked",
      sourceModeCount,
      blockers: ["Scene cannot be both a periodic target and a finite target in one backend handoff."],
      warnings,
      requiredNextTasks: ["INT-300", "INT-310"]
    };
  }

  if (input.periodicTarget) {
    if (isHomogeneousPeriodicTarget(input.periodicTarget)) {
      return {
        schema: "emmicro.maxwell.backendReadiness.v1",
        id: input.id,
        label: input.label,
        recommendedBackend: "planar-tmm",
        status: "ready",
        sourceModeCount,
        blockers,
        warnings: ["Homogeneous periodic target should use planar TMM as the planar-limit oracle."],
        requiredNextTasks: []
      };
    }
    const rcwaHandoff = createRigorousRcwaHandoff({
      id: `${input.id}:rcwa`,
      label: `${input.label} rigorous RCWA handoff`,
      target: input.periodicTarget,
      incidentModes: input.sourceModes,
      harmonicTruncation: [0, 0]
    });
    return {
      schema: "emmicro.maxwell.backendReadiness.v1",
      id: input.id,
      label: input.label,
      recommendedBackend: "rigorous-rcwa",
      status: "external-required",
      sourceModeCount,
      rcwaHandoff,
      blockers: ["Rigorous RCWA requires production external/published benchmark evidence before patterned 2D/vector results are release-ready."],
      warnings: rcwaHandoff.warnings,
      requiredNextTasks: [...rcwaHandoff.blockedUntil]
    };
  }

  if (input.finiteTarget) {
    if (!input.fdtd) {
      return {
        schema: "emmicro.maxwell.backendReadiness.v1",
        id: input.id,
        label: input.label,
        recommendedBackend: "production-fdtd",
        status: "blocked",
        sourceModeCount,
        blockers: ["Production FDTD requires pinned runtime, boundary, and convergence plans."],
        warnings,
        requiredNextTasks: ["FDTD-100"]
      };
    }
    const fdtdManifest = createProductionFdtdJobManifest({
      id: `${input.id}:fdtd`,
      label: `${input.label} production FDTD manifest`,
      target: input.finiteTarget,
      sourceModes: input.sourceModes ?? [],
      runtime: input.fdtd.runtime,
      boundary: input.fdtd.boundary,
      convergence: input.fdtd.convergence
    });
    return {
      schema: "emmicro.maxwell.backendReadiness.v1",
      id: input.id,
      label: input.label,
      recommendedBackend: "production-fdtd",
      status: fdtdManifest.status,
      sourceModeCount,
      fdtdManifest,
      blockers: fdtdManifest.status === "blocked" ? fdtdManifest.warnings.filter((warning) => warning.startsWith("Blocked:")) : [],
      warnings: fdtdManifest.warnings,
      requiredNextTasks: fdtdManifest.status === "blocked" ? ["FDTD-100"] : ["FDTD-200", "INT-310"]
    };
  }

  return {
    schema: "emmicro.maxwell.backendReadiness.v1",
    id: input.id,
    label: input.label,
    recommendedBackend: "unsupported",
    status: "blocked",
    sourceModeCount,
    blockers: ["No target geometry was provided."],
    warnings,
    requiredNextTasks: ["GEO-001"]
  };
}
