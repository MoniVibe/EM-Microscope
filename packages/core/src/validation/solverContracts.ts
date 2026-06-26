import { fnv1a64, stableStringify } from "../scene/hashScene";
import type { PhysicsSolverKind, SolverDiagnostics } from "../physics/modes";

export type SolverObservableKind =
  | "reflectance"
  | "transmittance"
  | "absorbance"
  | "diffraction-order-power"
  | "complex-field"
  | "poynting-flux"
  | "mtf"
  | "geometry-residual";

export type SolverObservable = {
  id: string;
  label: string;
  kind: SolverObservableKind;
  value: number;
  unit?: string;
};

export type ConvergenceSweepRow = {
  parameter: string;
  value: number;
  observables: SolverObservable[];
  diagnostics: SolverDiagnostics;
};

export type ConvergenceReport = {
  schema: "emmicro.validation.convergenceReport.v1";
  id: string;
  label: string;
  solverKind: PhysicsSolverKind;
  rows: ConvergenceSweepRow[];
  maxDeltaByObservable: Array<{ observableId: string; maxDelta: number }>;
  tolerance: number;
  status: "pass" | "warning" | "fail";
  warnings: string[];
  reportHash: string;
};

export type SolverComparisonMetric = {
  observableId: string;
  candidateValue: number;
  referenceValue: number;
  residual: number;
  tolerance: number;
  status: "pass" | "warning" | "fail";
};

export type SolverComparisonArtifact = {
  schema: "emmicro.validation.solverComparison.v1";
  id: string;
  label: string;
  candidateSolver: PhysicsSolverKind;
  referenceSolver: PhysicsSolverKind | "analytic" | "published-reference";
  metrics: SolverComparisonMetric[];
  diagnostics: SolverDiagnostics[];
  status: "pass" | "warning" | "fail";
  warnings: string[];
  artifactHash: string;
};

export type FieldResidualMetric = {
  id: string;
  label: string;
  value: number;
  tolerance: number;
  status: "pass" | "warning" | "fail";
  unit?: string;
};

export type FieldResidualArtifact = {
  schema: "emmicro.validation.fieldResidual.v1";
  id: string;
  label: string;
  solverKind: PhysicsSolverKind;
  residualKind: "boundary-continuity" | "field-equation" | "flux-balance" | "geometry-residual";
  metrics: FieldResidualMetric[];
  diagnostics: SolverDiagnostics[];
  status: "pass" | "warning" | "fail";
  warnings: string[];
  artifactHash: string;
};

export function createConvergenceReport(input: {
  id: string;
  label: string;
  solverKind: PhysicsSolverKind;
  rows: ConvergenceSweepRow[];
  tolerance: number;
  warnings?: string[];
}): ConvergenceReport {
  const maxDeltaByObservable = computeMaxDeltas(input.rows);
  const warnings = [...(input.warnings ?? [])];
  if (input.rows.length < 2) warnings.push("Convergence report has fewer than two rows.");
  const failed = maxDeltaByObservable.some((row) => row.maxDelta > input.tolerance * 10);
  const warning = !failed && (maxDeltaByObservable.some((row) => row.maxDelta > input.tolerance) || warnings.length > 0);
  const draft = {
    schema: "emmicro.validation.convergenceReport.v1" as const,
    id: input.id,
    label: input.label,
    solverKind: input.solverKind,
    rows: input.rows,
    maxDeltaByObservable,
    tolerance: input.tolerance,
    status: failed ? "fail" as const : warning ? "warning" as const : "pass" as const,
    warnings
  };
  return {
    ...draft,
    reportHash: fnv1a64(stableStringify(draft))
  };
}

export function createFieldResidualArtifact(input: {
  id: string;
  label: string;
  solverKind: PhysicsSolverKind;
  residualKind: FieldResidualArtifact["residualKind"];
  metrics: Omit<FieldResidualMetric, "status">[];
  diagnostics: SolverDiagnostics[];
  warnings?: string[];
}): FieldResidualArtifact {
  const metrics = input.metrics.map((metric) => ({
    ...metric,
    status: metric.value <= metric.tolerance ? "pass" as const : metric.value <= metric.tolerance * 10 ? "warning" as const : "fail" as const
  }));
  const status: FieldResidualArtifact["status"] = metrics.some((metric) => metric.status === "fail")
    ? "fail"
    : metrics.some((metric) => metric.status === "warning")
      ? "warning"
      : "pass";
  const draft = {
    schema: "emmicro.validation.fieldResidual.v1" as const,
    id: input.id,
    label: input.label,
    solverKind: input.solverKind,
    residualKind: input.residualKind,
    metrics,
    diagnostics: input.diagnostics,
    status,
    warnings: [...(input.warnings ?? [])]
  };
  return {
    ...draft,
    artifactHash: fnv1a64(stableStringify(draft))
  };
}

export function createSolverComparisonArtifact(input: {
  id: string;
  label: string;
  candidateSolver: SolverComparisonArtifact["candidateSolver"];
  referenceSolver: SolverComparisonArtifact["referenceSolver"];
  metrics: Omit<SolverComparisonMetric, "status">[];
  diagnostics: SolverDiagnostics[];
  warnings?: string[];
}): SolverComparisonArtifact {
  const metrics = input.metrics.map((metric) => ({
    ...metric,
    status: metric.residual <= metric.tolerance ? "pass" as const : metric.residual <= metric.tolerance * 10 ? "warning" as const : "fail" as const
  }));
  const status: SolverComparisonArtifact["status"] = metrics.some((metric) => metric.status === "fail")
    ? "fail"
    : metrics.some((metric) => metric.status === "warning")
      ? "warning"
      : "pass";
  const draft = {
    schema: "emmicro.validation.solverComparison.v1" as const,
    id: input.id,
    label: input.label,
    candidateSolver: input.candidateSolver,
    referenceSolver: input.referenceSolver,
    metrics,
    diagnostics: input.diagnostics,
    status,
    warnings: [...(input.warnings ?? [])]
  };
  return {
    ...draft,
    artifactHash: fnv1a64(stableStringify(draft))
  };
}

function computeMaxDeltas(rows: ConvergenceSweepRow[]): Array<{ observableId: string; maxDelta: number }> {
  const byId = new Map<string, number[]>();
  for (const row of rows) {
    for (const observable of row.observables) {
      byId.set(observable.id, [...(byId.get(observable.id) ?? []), observable.value]);
    }
  }
  return Array.from(byId.entries()).map(([observableId, values]) => {
    let maxDelta = 0;
    for (let index = 1; index < values.length; index += 1) {
      maxDelta = Math.max(maxDelta, Math.abs((values[index] ?? 0) - (values[index - 1] ?? 0)));
    }
    return { observableId, maxDelta };
  }).sort((a, b) => a.observableId.localeCompare(b.observableId));
}
