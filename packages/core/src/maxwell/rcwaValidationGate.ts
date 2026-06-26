import type { ConvergenceReport, FieldResidualArtifact, SolverComparisonArtifact } from "../validation/solverContracts";
import type { RigorousRcwaHandoff } from "./rigorousRcwaHandoff";

export type RcwaValidationBenchmarkId =
  | "flat-layer-vs-tmm"
  | "lossless-energy"
  | "lossy-energy"
  | "complex-order-fields"
  | "near-field-samples"
  | "stack-near-field-samples"
  | "vector-2d-near-field-samples"
  | "binary-grating-reference"
  | "lossy-tm-grating-reference"
  | "sidewall-zslice-reference"
  | "vector-2d-planar-tmm"
  | "vector-2d-jones-planar"
  | "vector-2d-li-factorization"
  | "vector-2d-eigensystem"
  | "vector-2d-eigensystem-convergence"
  | "vector-2d-li-mode-basis"
  | "vector-2d-mode-tracking"
  | "vector-2d-mode-tracking-convergence"
  | "vector-2d-interface-matching"
  | "vector-2d-interface-matching-convergence"
  | "vector-2d-layer-smatrix"
  | "vector-2d-layer-smatrix-convergence"
  | "vector-2d-stack-smatrix"
  | "vector-2d-stack-smatrix-convergence"
  | "vector-2d-port-normalization"
  | "vector-2d-port-normalization-convergence"
  | "vector-2d-li-source-projection"
  | "vector-2d-source-projection-convergence"
  | "vector-2d-power-port-source-chain"
  | "vector-2d-power-port-source-chain-convergence"
  | "vector-2d-li-power-port-source-chain"
  | "vector-2d-li-power-port-source-chain-convergence"
  | "vector-2d-source-planar-jones"
  | "vector-2d-source-planar-jones-convergence"
  | "vector-2d-source-order-fields"
  | "vector-2d-source-convergence"
  | "vector-2d-source-field-convergence"
  | "vector-2d-near-field-convergence"
  | "vector-2d-order-reference"
  | "vector-2d-field-reference"
  | "vector-2d-near-field-reference"
  | "vector-2d-li-order-reference"
  | "vector-2d-li-field-reference"
  | "boundary-continuity"
  | "harmonic-convergence"
  | "stack-near-field-convergence"
  | "slice-convergence";

export type RcwaValidationBenchmarkEvidence = {
  benchmarkId: RcwaValidationBenchmarkId;
  source: "solver-comparison" | "convergence-report" | "field-residual" | "explicit-override";
  artifactId: string;
  artifactStatus?: "pass" | "warning" | "fail";
};

export type RcwaValidationBenchmarkPlan = {
  id: RcwaValidationBenchmarkId;
  label: string;
  requiredArtifact: "solver-comparison" | "convergence-report" | "field-residual";
  initialTolerance: number;
  status: "missing" | "available";
  evidence: RcwaValidationBenchmarkEvidence[];
};

export type RcwaValidationGateReport = {
  schema: "emmicro.maxwell.rcwaValidationGate.v1";
  id: string;
  label: string;
  status: "blocked" | "warning" | "pass";
  benchmarkPlan: RcwaValidationBenchmarkPlan[];
  comparisonArtifacts: SolverComparisonArtifact[];
  convergenceReports: ConvergenceReport[];
  fieldResidualArtifacts: FieldResidualArtifact[];
  blockers: string[];
  warnings: string[];
};

export const rcwaRequiredBenchmarkPlan: Omit<RcwaValidationBenchmarkPlan, "status" | "evidence">[] = [
  { id: "flat-layer-vs-tmm", label: "Flat RCWA layer versus planar TMM complex amplitudes", requiredArtifact: "solver-comparison", initialTolerance: 1e-8 },
  { id: "lossless-energy", label: "Lossless RCWA energy conservation", requiredArtifact: "solver-comparison", initialTolerance: 1e-6 },
  { id: "lossy-energy", label: "Lossy RCWA R+T+A closure", requiredArtifact: "solver-comparison", initialTolerance: 1e-6 },
  { id: "complex-order-fields", label: "Complex E/H diffraction-order field handoff", requiredArtifact: "field-residual", initialTolerance: 1e-9 },
  { id: "near-field-samples", label: "Near-field monitor samples", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "stack-near-field-samples", label: "Stack-internal near-field monitor samples", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-near-field-samples", label: "2D vector near-field monitor samples", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "binary-grating-reference", label: "1D binary grating against S4 or published reference", requiredArtifact: "solver-comparison", initialTolerance: 1e-4 },
  { id: "lossy-tm-grating-reference", label: "Nontrivial lossy TM 1D grating against S4 or published reference", requiredArtifact: "solver-comparison", initialTolerance: 1e-4 },
  { id: "sidewall-zslice-reference", label: "1D sidewall/taper z-slice stack against S4 or published reference", requiredArtifact: "solver-comparison", initialTolerance: 1e-4 },
  { id: "vector-2d-planar-tmm", label: "2D vector planar order contract versus TMM", requiredArtifact: "solver-comparison", initialTolerance: 1e-8 },
  { id: "vector-2d-jones-planar", label: "2D vector Jones planar S-matrix contract", requiredArtifact: "solver-comparison", initialTolerance: 1e-8 },
  { id: "vector-2d-li-factorization", label: "2D vector Li factorization and operator residuals", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-eigensystem", label: "2D vector RCWA eigensystem residuals", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-eigensystem-convergence", label: "2D vector RCWA eigensystem harmonic convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-6 },
  { id: "vector-2d-li-mode-basis", label: "2D vector Li mode, dual, and admittance basis residuals", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-mode-tracking", label: "2D vector mode tracking residuals", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-mode-tracking-convergence", label: "2D vector mode tracking harmonic convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-6 },
  { id: "vector-2d-interface-matching", label: "2D vector interface matching residuals", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-interface-matching-convergence", label: "2D vector interface matching harmonic convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-6 },
  { id: "vector-2d-layer-smatrix", label: "2D vector layer S-matrix residuals", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-layer-smatrix-convergence", label: "2D vector layer S-matrix harmonic convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-6 },
  { id: "vector-2d-stack-smatrix", label: "2D vector stack S-matrix residuals", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-stack-smatrix-convergence", label: "2D vector stack S-matrix harmonic convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-6 },
  { id: "vector-2d-port-normalization", label: "2D vector port and power normalization residuals", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-port-normalization-convergence", label: "2D vector port and power normalization harmonic convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-6 },
  { id: "vector-2d-li-source-projection", label: "2D vector Li source projection residuals", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-source-projection-convergence", label: "2D vector source projection harmonic convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-6 },
  { id: "vector-2d-power-port-source-chain", label: "2D vector source-to-stack power-port amplitude residuals", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-power-port-source-chain-convergence", label: "2D vector source-to-stack power-port amplitude convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-6 },
  { id: "vector-2d-li-power-port-source-chain", label: "2D vector Li source-to-stack power-port amplitude residuals", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-li-power-port-source-chain-convergence", label: "2D vector Li source-to-stack power-port amplitude convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-6 },
  { id: "vector-2d-source-planar-jones", label: "2D vector source-driven planar Jones/TMM residuals", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-source-planar-jones-convergence", label: "2D vector source-driven planar Jones/TMM harmonic convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-6 },
  { id: "vector-2d-source-order-fields", label: "2D vector source-driven order-field residuals", requiredArtifact: "field-residual", initialTolerance: 1e-8 },
  { id: "vector-2d-source-convergence", label: "2D vector source-driven harmonic convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-3 },
  { id: "vector-2d-source-field-convergence", label: "2D vector source-driven complex E/H order-field convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-3 },
  { id: "vector-2d-near-field-convergence", label: "2D vector near-field harmonic convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-3 },
  { id: "vector-2d-order-reference", label: "2D vector diffraction orders against S4 or published reference", requiredArtifact: "solver-comparison", initialTolerance: 1e-4 },
  { id: "vector-2d-field-reference", label: "2D vector complex E/H order fields against S4 or published reference", requiredArtifact: "solver-comparison", initialTolerance: 1e-4 },
  { id: "vector-2d-near-field-reference", label: "2D vector near-field monitor samples against S4 or published reference", requiredArtifact: "solver-comparison", initialTolerance: 1e-4 },
  { id: "vector-2d-li-order-reference", label: "2D vector Li source-driven diffraction orders against S4 or published reference", requiredArtifact: "solver-comparison", initialTolerance: 1e-4 },
  { id: "vector-2d-li-field-reference", label: "2D vector Li source-driven complex E/H order fields against S4 or published reference", requiredArtifact: "solver-comparison", initialTolerance: 1e-4 },
  { id: "boundary-continuity", label: "Tangential boundary-field continuity residual", requiredArtifact: "field-residual", initialTolerance: 1e-5 },
  { id: "harmonic-convergence", label: "Harmonic convergence over requested observables", requiredArtifact: "convergence-report", initialTolerance: 1e-3 },
  { id: "stack-near-field-convergence", label: "Stack-internal near-field harmonic convergence", requiredArtifact: "convergence-report", initialTolerance: 1e-3 },
  { id: "slice-convergence", label: "Z-slice convergence for sidewall/taper geometry", requiredArtifact: "convergence-report", initialTolerance: 1e-3 }
] as const;

export function createRcwaValidationGateReport(input: {
  id: string;
  label: string;
  handoff: RigorousRcwaHandoff;
  comparisonArtifacts?: SolverComparisonArtifact[];
  convergenceReports?: ConvergenceReport[];
  fieldResidualArtifacts?: FieldResidualArtifact[];
  availableBenchmarkIds?: RcwaValidationBenchmarkId[];
}): RcwaValidationGateReport {
  const comparisonArtifacts = input.comparisonArtifacts ?? [];
  const convergenceReports = input.convergenceReports ?? [];
  const fieldResidualArtifacts = input.fieldResidualArtifacts ?? [];
  const derivedEvidence = [
    ...comparisonArtifacts.flatMap(evidenceForComparisonArtifact),
    ...convergenceReports.flatMap(evidenceForConvergenceReport),
    ...fieldResidualArtifacts.flatMap(evidenceForFieldResidualArtifact)
  ];
  const explicitEvidence = (input.availableBenchmarkIds ?? []).map((benchmarkId): RcwaValidationBenchmarkEvidence => ({
    benchmarkId,
    source: "explicit-override",
    artifactId: benchmarkId
  }));
  const allEvidence = [...derivedEvidence, ...explicitEvidence];
  const benchmarkPlan = rcwaRequiredBenchmarkPlan.map((benchmark) => ({
    ...benchmark,
    evidence: allEvidence.filter((evidence) => evidence.benchmarkId === benchmark.id),
    status: allEvidence.some((evidence) => evidence.benchmarkId === benchmark.id) ? "available" as const : "missing" as const
  }));
  const blockers: string[] = [];
  const warnings: string[] = [];
  if (input.handoff.status === "scaffold-only") {
    blockers.push(`Rigorous RCWA implementation is still scaffold-only; missing stages: ${input.handoff.blockedUntil.join(", ")}`);
  } else if (input.handoff.status === "external-required" && benchmarkPlan.some((benchmark) => benchmark.status === "missing")) {
    warnings.push(`Rigorous RCWA implementation remains externally gated; pending stages: ${input.handoff.blockedUntil.join(", ")}.`);
  }
  for (const benchmark of benchmarkPlan) {
    if (benchmark.status === "missing") blockers.push(`Missing RCWA validation benchmark: ${benchmark.id}`);
    if (benchmark.evidence.some((evidence) => evidence.artifactStatus === "fail")) {
      blockers.push(`Failed RCWA validation benchmark evidence: ${benchmark.id}`);
    }
  }
  for (const benchmarkId of input.availableBenchmarkIds ?? []) {
    if (!derivedEvidence.some((evidence) => evidence.benchmarkId === benchmarkId)) {
      warnings.push(`RCWA validation benchmark ${benchmarkId} is available only through an explicit override; no matching validation artifact was supplied.`);
    }
  }
  const productionBlockedConvergenceReports = convergenceReports.filter(isProductionBlockedConvergenceReport);
  if (productionBlockedConvergenceReports.length > 0) {
    warnings.push(`Ignored production-blocked RCWA convergence reports as benchmark evidence: ${productionBlockedConvergenceReports.map((report) => report.id).join(", ")}.`);
  }
  if (
    comparisonArtifacts.some((artifact) => artifact.status === "fail")
    || convergenceReports.some((report) => report.status === "fail")
    || fieldResidualArtifacts.some((artifact) => artifact.status === "fail")
  ) {
    blockers.push("At least one supplied RCWA validation artifact failed.");
  }
  if (
    comparisonArtifacts.some((artifact) => artifact.status === "warning")
    || convergenceReports.some((report) => report.status === "warning")
    || fieldResidualArtifacts.some((artifact) => artifact.status === "warning")
  ) {
    warnings.push("At least one supplied RCWA validation artifact is warning.");
  }
  return {
    schema: "emmicro.maxwell.rcwaValidationGate.v1",
    id: input.id,
    label: input.label,
    status: blockers.length > 0 ? "blocked" : warnings.length > 0 ? "warning" : "pass",
    benchmarkPlan,
    comparisonArtifacts,
    convergenceReports,
    fieldResidualArtifacts,
    blockers,
    warnings
  };
}

function evidenceForComparisonArtifact(artifact: SolverComparisonArtifact): RcwaValidationBenchmarkEvidence[] {
  if (artifact.candidateSolver !== "rigorous-rcwa") return [];
  const evidence: RcwaValidationBenchmarkEvidence[] = [];
  const observableIds = new Set(artifact.metrics.map((metric) => metric.observableId));
  if (
    artifact.referenceSolver === "planar-tmm"
    && observableIds.has("reflectance")
    && observableIds.has("transmittance")
    && observableIds.has("absorbance")
  ) {
    evidence.push(evidenceFromComparison("flat-layer-vs-tmm", artifact));
    if (observableIds.has("nonzero-planar-order-power")) {
      evidence.push(evidenceFromComparison("vector-2d-planar-tmm", artifact));
    }
  }
  if (
    artifact.referenceSolver === "planar-tmm"
    && observableIds.has("jones-reflectance")
    && observableIds.has("jones-transmittance")
    && observableIds.has("jones-absorbance")
    && observableIds.has("planar-cross-polarization-leakage")
  ) {
    evidence.push(evidenceFromComparison("vector-2d-jones-planar", artifact));
  }
  if (
    artifact.referenceSolver === "analytic"
    && observableIds.has("energy-closure")
    && observableIds.has("nonnegative-absorbance")
  ) {
    const absorbance = artifact.metrics.find((metric) => metric.observableId === "nonnegative-absorbance")?.candidateValue ?? 0;
    const absorbanceTolerance = artifact.metrics.find((metric) => metric.observableId === "nonnegative-absorbance")?.tolerance ?? 1e-9;
    evidence.push(evidenceFromComparison(absorbance <= Math.max(absorbanceTolerance, 1e-9) ? "lossless-energy" : "lossy-energy", artifact));
  }
  if (artifact.referenceSolver === "published-reference" && isProductionExternalReferenceArtifact(artifact)) {
    const has1dReferenceProvenance = isRcwa1dExternalReferenceArtifact(artifact);
    const has1dOrderPowers = has1dReferenceProvenance && hasRcwa1dNonzeroOrderPowerMetric(artifact.metrics);
    const sidewallReference = has1dReferenceProvenance && isSidewallExternalReferenceArtifact(artifact);
    if (has1dOrderPowers && !sidewallReference) {
      evidence.push(evidenceFromComparison("binary-grating-reference", artifact));
    }
    if (has1dOrderPowers && !sidewallReference && isLossyTmGratingExternalReferenceArtifact(artifact)) {
      evidence.push(evidenceFromComparison("lossy-tm-grating-reference", artifact));
    }
    if (has1dOrderPowers && sidewallReference) {
      evidence.push(evidenceFromComparison("sidewall-zslice-reference", artifact));
    }
    const hasPatterned2dCandidate = isPatternedVector2dExternalReferenceArtifact(artifact);
    const has2dOrderPowers = hasVector2dNonzeroOrderPowerMetric(artifact.metrics);
    const has2dOrderClosure = hasVector2dExternalOrderClosureMetrics(artifact);
    if (has2dOrderPowers && hasPatterned2dCandidate && has2dOrderClosure) {
      evidence.push(evidenceFromComparison("vector-2d-order-reference", artifact));
    }
    const has2dOrderFields = hasVector2dNonzeroOrderFieldMetric(artifact.metrics);
    if (has2dOrderFields && hasPatterned2dCandidate && has2dOrderClosure) {
      evidence.push(evidenceFromComparison("vector-2d-field-reference", artifact));
    }
    if (hasVector2dNearFieldReferenceMetric(artifact.metrics, artifact) && hasPatterned2dCandidate && hasVector2dNearFieldDiagnosticResidualMetrics(artifact.metrics)) {
      evidence.push(evidenceFromComparison("vector-2d-near-field-reference", artifact));
    }
    if (has2dOrderPowers && hasPatterned2dCandidate && isLiVector2dExternalReferenceArtifact(artifact) && has2dOrderClosure) {
      evidence.push(evidenceFromComparison("vector-2d-li-order-reference", artifact));
    }
    if (has2dOrderFields && hasPatterned2dCandidate && isLiVector2dExternalReferenceArtifact(artifact) && has2dOrderClosure) {
      evidence.push(evidenceFromComparison("vector-2d-li-field-reference", artifact));
    }
  }
  return evidence;
}

function evidenceForConvergenceReport(report: ConvergenceReport): RcwaValidationBenchmarkEvidence[] {
  if (report.solverKind !== "rigorous-rcwa") return [];
  if (isProductionBlockedConvergenceReport(report)) return [];
  const observableIds = new Set(report.maxDeltaByObservable.map((observable) => observable.observableId));
  const idText = `${report.id} ${report.label}`.toLowerCase();
  const evidence: RcwaValidationBenchmarkEvidence[] = [];
  const isSlice = idText.includes("slice") || observableIds.has("vertical-slice-equivalence-residual");
  if (isSlice) evidence.push(evidenceFromConvergence("slice-convergence", report));
  const isHarmonic = idText.includes("harmonic")
    || report.rows.some((row) => row.parameter === "harmonicCount")
    || observableIds.has("reflectance")
    || observableIds.has("transmittance")
    || [...observableIds].some((id) => id.startsWith("reflected-order") || id.startsWith("transmitted-order"));
  if (isHarmonic) evidence.push(evidenceFromConvergence("harmonic-convergence", report));
  const hasStackNearField = [...observableIds].some((id) => id.includes("stack-near-field"));
  if (hasStackNearField) evidence.push(evidenceFromConvergence("stack-near-field-convergence", report));
  const hasVector2dNearField = hasVector2dNearFieldConvergenceMetric(report);
  if (hasVector2dNearField) evidence.push(evidenceFromConvergence("vector-2d-near-field-convergence", report));
  const hasVector2dEigensystem = [...observableIds].some(isVector2dEigensystemConvergenceObservable);
  if (hasVector2dEigensystem) evidence.push(evidenceFromConvergence("vector-2d-eigensystem-convergence", report));
  const hasVector2dModeTracking = [...observableIds].some(isVector2dModeTrackingConvergenceObservable);
  if (hasVector2dModeTracking) evidence.push(evidenceFromConvergence("vector-2d-mode-tracking-convergence", report));
  const hasVector2dInterfaceMatching = [...observableIds].some(isVector2dInterfaceMatchingConvergenceObservable);
  if (hasVector2dInterfaceMatching) evidence.push(evidenceFromConvergence("vector-2d-interface-matching-convergence", report));
  const hasVector2dLayerSMatrix = [...observableIds].some(isVector2dLayerSMatrixConvergenceObservable);
  if (hasVector2dLayerSMatrix) evidence.push(evidenceFromConvergence("vector-2d-layer-smatrix-convergence", report));
  const hasVector2dStackSMatrix = [...observableIds].some(isVector2dStackSMatrixConvergenceObservable);
  if (hasVector2dStackSMatrix) evidence.push(evidenceFromConvergence("vector-2d-stack-smatrix-convergence", report));
  const hasVector2dPortNormalization = [...observableIds].some(isVector2dPortNormalizationConvergenceObservable);
  if (hasVector2dPortNormalization) evidence.push(evidenceFromConvergence("vector-2d-port-normalization-convergence", report));
  const hasVector2dSourceProjection = [...observableIds].some(isVector2dSourceProjectionConvergenceObservable);
  if (hasVector2dSourceProjection) evidence.push(evidenceFromConvergence("vector-2d-source-projection-convergence", report));
  const hasVector2dPowerPortSourceChain = [...observableIds].some(isVector2dPowerPortSourceChainConvergenceObservable);
  if (hasVector2dPowerPortSourceChain) evidence.push(evidenceFromConvergence("vector-2d-power-port-source-chain-convergence", report));
  const hasVector2dLiPowerPortSourceChain = [...observableIds].some(isVector2dLiPowerPortSourceChainConvergenceObservable);
  if (hasVector2dLiPowerPortSourceChain) evidence.push(evidenceFromConvergence("vector-2d-li-power-port-source-chain-convergence", report));
  const hasVector2dSourcePlanarJones = [...observableIds].some(isVector2dSourcePlanarJonesConvergenceObservable);
  if (hasVector2dSourcePlanarJones) evidence.push(evidenceFromConvergence("vector-2d-source-planar-jones-convergence", report));
  const hasVector2dOrderFieldComponents = hasVector2dOrderFieldComponentConvergenceMetric(report);
  const hasVector2dOrderPowers = hasVector2dOrderPowerConvergenceMetric(report);
  const hasVector2dSourceDriven = observableIds.has("source-projection-residual")
    || observableIds.has("power-port-amplitude-residual")
    || observableIds.has("li-source-projection-residual")
    || observableIds.has("li-power-port-amplitude-residual")
    || observableIds.has("reference-direct-power-port-amplitude-residual")
    || observableIds.has("max-order-transversality-residual")
    || observableIds.has("direct-order-power-residual")
    || observableIds.has("reference-order-power-residual")
    || hasVector2dOrderPowers
    || hasVector2dOrderFieldComponents;
  if (hasVector2dSourceDriven) evidence.push(evidenceFromConvergence("vector-2d-source-convergence", report));
  if (hasVector2dOrderFieldComponents) {
    evidence.push(evidenceFromConvergence("vector-2d-source-field-convergence", report));
  }
  return evidence;
}

function evidenceForFieldResidualArtifact(artifact: FieldResidualArtifact): RcwaValidationBenchmarkEvidence[] {
  if (artifact.solverKind !== "rigorous-rcwa") return [];
  const evidence: RcwaValidationBenchmarkEvidence[] = [];
  const metricIds = artifact.metrics.map((metric) => metric.id);
  if (artifact.residualKind === "boundary-continuity") evidence.push(evidenceFromFieldResidual("boundary-continuity", artifact));
  if (artifact.residualKind === "flux-balance" && artifact.metrics.some((metric) => metric.id.includes("order-field"))) {
    evidence.push(evidenceFromFieldResidual("complex-order-fields", artifact));
  }
  if (artifact.residualKind === "field-equation" && artifact.metrics.some((metric) => metric.id.includes("near-field"))) {
    evidence.push(evidenceFromFieldResidual("near-field-samples", artifact));
  }
  if (artifact.residualKind === "field-equation" && artifact.metrics.some((metric) => metric.id.includes("stack-near-field"))) {
    evidence.push(evidenceFromFieldResidual("stack-near-field-samples", artifact));
  }
  if (artifact.residualKind === "field-equation" && metricIds.some(isVector2dNearFieldMetric)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-near-field-samples", artifact));
  }
  if (metricIds.some(isVector2dEigensystemMetric)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-eigensystem", artifact));
  }
  if (metricIds.some(isVector2dLiFactorizationMetric)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-li-factorization", artifact));
  }
  if (metricIds.some(isVector2dLiModeBasisMetric)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-li-mode-basis", artifact));
  }
  if (metricIds.some(isVector2dModeTrackingMetric)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-mode-tracking", artifact));
  }
  if (metricIds.some(isVector2dInterfaceMatchingMetric)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-interface-matching", artifact));
  }
  if (metricIds.some(isVector2dLayerSMatrixMetric)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-layer-smatrix", artifact));
  }
  if (metricIds.some(isVector2dStackSMatrixMetric)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-stack-smatrix", artifact));
  }
  if (metricIds.some(isVector2dPortNormalizationMetric)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-port-normalization", artifact));
  }
  if (metricIds.some(isVector2dLiSourceProjectionMetric)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-li-source-projection", artifact));
  }
  if (metricIds.some(isVector2dPowerPortSourceChainMetric)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-power-port-source-chain", artifact));
  }
  if (metricIds.some(isVector2dLiPowerPortSourceChainMetric)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-li-power-port-source-chain", artifact));
  }
  if (metricIds.some(isVector2dSourcePlanarJonesMetric)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-source-planar-jones", artifact));
  }
  if (hasVector2dSourceOrderFieldMetrics(metricIds)) {
    evidence.push(evidenceFromFieldResidual("vector-2d-source-order-fields", artifact));
  }
  return evidence;
}

function isVector2dEigensystemMetric(metricId: string): boolean {
  return metricId.includes("vector-operator-eigenpair-residual")
    || metricId.includes("vector-eigensystem")
    || metricId.includes("vector-li-eigensystem")
    || metricId.includes("vector-mode-basis-eigenpair-residual")
    || metricId.includes("vector-li-mode-basis-eigenpair-residual");
}

function isVector2dLiFactorizationMetric(metricId: string): boolean {
  return metricId === "vector-li-direct-inverse-rule-residual"
    || metricId === "vector-li-normal-projector-idempotence-residual"
    || metricId === "vector-li-tangent-projector-idempotence-residual"
    || metricId === "vector-li-normal-tangent-orthogonality-residual"
    || metricId === "vector-li-normal-unit-magnitude-residual"
    || metricId === "vector-li-homogeneous-direct-residual"
    || metricId === "vector-li-direct-difference-diagnostic"
    || metricId.startsWith("vector-li-operator-")
    || metricId === "homogeneous-vector-li-operator-residual"
    || metricId === "homogeneous-vector-li-direct-operator-residual";
}

function isVector2dLiModeBasisMetric(metricId: string): boolean {
  return metricId.startsWith("vector-li-mode-basis-")
    || metricId.startsWith("vector-li-biorthogonal-eigenbasis-")
    || metricId.startsWith("vector-li-admittance-");
}

function isVector2dModeTrackingMetric(metricId: string): boolean {
  return metricId.startsWith("vector-mode-tracking-")
    || metricId.startsWith("vector-biorthogonal-mode-tracking-")
    || metricId.startsWith("vector-li-biorthogonal-mode-tracking-")
    || metricId.startsWith("vector-biorthogonal-electric-self-overlap-")
    || metricId.startsWith("vector-biorthogonal-magnetic-self-overlap-")
    || metricId.startsWith("vector-biorthogonal-combined-self-overlap-")
    || metricId.startsWith("vector-li-biorthogonal-electric-self-overlap-")
    || metricId.startsWith("vector-li-biorthogonal-magnetic-self-overlap-")
    || metricId.startsWith("vector-li-biorthogonal-combined-self-overlap-");
}

function isVector2dInterfaceMatchingMetric(metricId: string): boolean {
  return metricId === "vector-interface-equation-residual"
    || metricId === "vector-interface-self-reflection-residual"
    || metricId === "vector-interface-self-transmission-residual"
    || metricId === "vector-interface-patterned-production-blocker"
    || metricId === "vector-biorthogonal-interface-left-projected-residual"
    || metricId === "vector-biorthogonal-interface-right-projected-residual"
    || metricId === "vector-biorthogonal-interface-dual-projection-agreement"
    || metricId === "vector-biorthogonal-interface-direct-solve-agreement"
    || metricId === "vector-biorthogonal-interface-self-reflection-residual"
    || metricId === "vector-biorthogonal-interface-self-transmission-residual"
    || metricId === "vector-biorthogonal-interface-patterned-production-blocker"
    || metricId === "vector-li-biorthogonal-interface-direct-reference-residual"
    || metricId === "vector-li-biorthogonal-interface-left-projected-residual"
    || metricId === "vector-li-biorthogonal-interface-right-projected-residual"
    || metricId === "vector-li-biorthogonal-interface-dual-projection-agreement"
    || metricId === "vector-li-biorthogonal-interface-direct-solve-agreement"
    || metricId === "vector-li-biorthogonal-interface-self-reflection-residual"
    || metricId === "vector-li-biorthogonal-interface-self-transmission-residual"
    || metricId === "vector-li-biorthogonal-interface-patterned-production-blocker";
}

function isVector2dLayerSMatrixMetric(metricId: string): boolean {
  return metricId.startsWith("vector-layer-")
    || metricId.startsWith("vector-biorthogonal-layer-")
    || metricId.startsWith("vector-li-biorthogonal-layer-");
}

function isVector2dStackSMatrixMetric(metricId: string): boolean {
  return metricId.startsWith("vector-stack-")
    || metricId.startsWith("vector-biorthogonal-stack-")
    || metricId.startsWith("vector-li-biorthogonal-stack-");
}

function isVector2dPortNormalizationMetric(metricId: string): boolean {
  return metricId.startsWith("vector-port-") || metricId.startsWith("vector-power-port-");
}

function isVector2dLiSourceProjectionMetric(metricId: string): boolean {
  return metricId.startsWith("vector-li-source-projection-");
}

function isVector2dPowerPortSourceChainMetric(metricId: string): boolean {
  return metricId === "vector-source-driven-order-power-port-amplitude-residual"
    || metricId === "vector-biorthogonal-source-driven-order-direct-power-port-amplitude-residual"
    || metricId === "vector-li-biorthogonal-source-driven-order-reference-direct-power-port-amplitude-residual";
}

function isVector2dLiPowerPortSourceChainMetric(metricId: string): boolean {
  return metricId === "vector-li-biorthogonal-source-driven-order-power-port-amplitude-residual"
    || metricId === "vector-li-biorthogonal-source-driven-order-reference-direct-power-port-amplitude-residual";
}

function isVector2dSourcePlanarJonesMetric(metricId: string): boolean {
  return metricId === "vector-source-driven-order-planar-jones-power-residual"
    || metricId === "vector-source-driven-order-planar-jones-field-residual"
    || metricId === "vector-biorthogonal-source-driven-order-planar-jones-power-residual"
    || metricId === "vector-biorthogonal-source-driven-order-planar-jones-field-residual"
    || metricId === "vector-li-biorthogonal-source-driven-order-planar-jones-power-residual"
    || metricId === "vector-li-biorthogonal-source-driven-order-planar-jones-field-residual";
}

function hasVector2dSourceOrderFieldMetrics(metricIds: readonly string[]): boolean {
  return metricIds.some(isVector2dSourceOrderFieldMetric);
}

function isVector2dSourceOrderFieldMetric(metricId: string): boolean {
  return metricId === "vector-order-field-transversality-residual"
    || metricId === "vector-order-field-self-reflected-power-residual"
    || metricId === "vector-order-field-self-transmitted-power-residual"
    || metricId === "vector-order-field-self-energy-residual"
    || metricId === "vector-order-field-patterned-production-blocker"
    || metricId === "vector-source-driven-order-transversality-residual"
    || metricId === "vector-source-driven-order-self-reflected-power-residual"
    || metricId === "vector-source-driven-order-self-transmitted-power-residual"
    || metricId === "vector-source-driven-order-self-energy-residual"
    || metricId === "vector-source-driven-order-patterned-production-blocker"
    || metricId === "vector-biorthogonal-source-driven-order-transversality-residual"
    || metricId === "vector-biorthogonal-source-driven-order-direct-field-residual"
    || metricId === "vector-biorthogonal-source-driven-order-self-reflected-power-residual"
    || metricId === "vector-biorthogonal-source-driven-order-self-transmitted-power-residual"
    || metricId === "vector-biorthogonal-source-driven-order-self-energy-residual"
    || metricId === "vector-biorthogonal-source-driven-order-patterned-production-blocker"
    || metricId === "vector-li-biorthogonal-source-driven-order-transversality-residual"
    || metricId === "vector-li-biorthogonal-source-driven-order-reference-field-residual"
    || metricId === "vector-li-biorthogonal-source-driven-order-self-reflected-power-residual"
    || metricId === "vector-li-biorthogonal-source-driven-order-self-transmitted-power-residual"
    || metricId === "vector-li-biorthogonal-source-driven-order-self-energy-residual"
    || metricId === "vector-li-biorthogonal-source-driven-order-patterned-production-blocker";
}

function isVector2dNearFieldMetric(metricId: string): boolean {
  return metricId === "vector-2d-near-field-electric-transversality-residual"
    || metricId === "vector-2d-near-field-magnetic-transversality-residual"
    || metricId === "vector-2d-near-field-finite-sample-residual"
    || metricId === "vector-2d-near-field-flux-consistency-residual"
    || metricId === "vector-2d-near-field-output-order-field-residual"
    || metricId === "vector-2d-near-field-nonself-stack-production-blocker"
    || metricId === "vector-2d-near-field-patterned-production-blocker";
}

function hasVector2dNearFieldConvergenceMetric(report: ConvergenceReport): boolean {
  const nonzeroThreshold = Math.max(report.tolerance, 1e-15);
  const observables = report.rows.flatMap((row) => row.observables);
  const hasElectricIntensity = observables.some((observable) => (
    isVector2dNearFieldElectricIntensityObservable(observable.id)
    && Math.abs(observable.value) > nonzeroThreshold
  ));
  const hasMagneticIntensity = observables.some((observable) => (
    isVector2dNearFieldMagneticIntensityObservable(observable.id)
    && Math.abs(observable.value) > nonzeroThreshold
  ));
  return hasElectricIntensity && hasMagneticIntensity;
}

function isVector2dNearFieldElectricIntensityObservable(observableId: string): boolean {
  return observableId.startsWith("vector-2d-near-field-electric-intensity")
    || observableId.startsWith("vector-near-field-electric-intensity");
}

function isVector2dNearFieldMagneticIntensityObservable(observableId: string): boolean {
  return observableId.startsWith("vector-2d-near-field-magnetic-intensity")
    || observableId.startsWith("vector-near-field-magnetic-intensity");
}

function isVector2dEigensystemConvergenceObservable(observableId: string): boolean {
  return observableId.startsWith("vector-2d-eigensystem-")
    || observableId.startsWith("vector-2d-li-eigensystem-");
}

function isVector2dLayerSMatrixConvergenceObservable(observableId: string): boolean {
  return observableId.startsWith("vector-2d-layer-smatrix-")
    || observableId.startsWith("vector-2d-biorthogonal-layer-smatrix-")
    || observableId.startsWith("vector-2d-li-biorthogonal-layer-smatrix-");
}

function isVector2dModeTrackingConvergenceObservable(observableId: string): boolean {
  return observableId.startsWith("vector-2d-mode-tracking-")
    || observableId.startsWith("vector-2d-biorthogonal-mode-tracking-")
    || observableId.startsWith("vector-2d-li-biorthogonal-mode-tracking-");
}

function isVector2dInterfaceMatchingConvergenceObservable(observableId: string): boolean {
  return observableId.startsWith("vector-2d-interface-matching-")
    || observableId.startsWith("vector-2d-biorthogonal-interface-matching-")
    || observableId.startsWith("vector-2d-li-biorthogonal-interface-matching-");
}

function isVector2dStackSMatrixConvergenceObservable(observableId: string): boolean {
  return observableId.startsWith("vector-2d-stack-smatrix-")
    || observableId.startsWith("vector-2d-biorthogonal-stack-smatrix-")
    || observableId.startsWith("vector-2d-li-biorthogonal-stack-smatrix-");
}

function isVector2dPortNormalizationConvergenceObservable(observableId: string): boolean {
  return observableId.startsWith("vector-2d-power-port-")
    || observableId.startsWith("vector-2d-li-power-port-");
}

function isVector2dSourceProjectionConvergenceObservable(observableId: string): boolean {
  return observableId.startsWith("vector-2d-source-projection-")
    || observableId.startsWith("vector-2d-li-source-projection-");
}

function isVector2dPowerPortSourceChainConvergenceObservable(observableId: string): boolean {
  return observableId === "power-port-amplitude-residual"
    || observableId === "direct-power-port-amplitude-residual"
    || observableId === "reference-direct-power-port-amplitude-residual"
    || observableId.startsWith("vector-2d-power-port-source-chain-");
}

function isVector2dLiPowerPortSourceChainConvergenceObservable(observableId: string): boolean {
  return observableId === "li-power-port-amplitude-residual"
    || observableId === "reference-direct-power-port-amplitude-residual"
    || observableId.startsWith("vector-2d-li-power-port-source-chain-");
}

function isVector2dSourcePlanarJonesConvergenceObservable(observableId: string): boolean {
  return observableId === "planar-jones-power-residual"
    || observableId === "planar-jones-field-residual"
    || observableId === "direct-planar-jones-power-residual"
    || observableId === "direct-planar-jones-field-residual"
    || observableId === "reference-planar-jones-power-residual"
    || observableId === "reference-planar-jones-field-residual";
}

function hasVector2dNonzeroOrderPowerMetric(metrics: readonly SolverComparisonArtifact["metrics"][number][]): boolean {
  return metrics.some((metric) => (
    isVector2dNonzeroOrderMetric(metric.observableId)
    && hasNonzeroReferenceValue(metric)
  ));
}

function hasRcwa1dNonzeroOrderPowerMetric(metrics: readonly SolverComparisonArtifact["metrics"][number][]): boolean {
  return metrics.some((metric) => {
    const match = /^(reflected|transmitted)-order-(-?\d+)$/.exec(metric.observableId);
    if (!match) return false;
    const order = Number(match[2]);
    return order !== 0 && hasNonzeroReferenceValue(metric);
  });
}

function hasVector2dNonzeroOrderFieldMetric(metrics: readonly SolverComparisonArtifact["metrics"][number][]): boolean {
  const electricKeys = new Set(metrics.flatMap((metric) => {
    if (!hasNonzeroReferenceValue(metric)) return [];
    const key = vector2dNonzeroOrderMetricKey(metric.observableId, "electric-field");
    return key === null ? [] : [key];
  }));
  return metrics.some((metric) => {
    if (!hasNonzeroReferenceValue(metric)) return false;
    const key = vector2dNonzeroOrderMetricKey(metric.observableId, "magnetic-field");
    return key !== null && electricKeys.has(key);
  });
}

function hasNonzeroReferenceValue(metric: SolverComparisonArtifact["metrics"][number]): boolean {
  return Math.abs(metric.referenceValue) > Math.max(metric.tolerance, 1e-15);
}

function isVector2dNonzeroOrderMetric(observableId: string, fieldSuffix?: "electric-field" | "magnetic-field"): boolean {
  return vector2dNonzeroOrderMetricKey(observableId, fieldSuffix) !== null;
}

function vector2dNonzeroOrderMetricKey(observableId: string, fieldSuffix?: "electric-field" | "magnetic-field"): string | null {
  const suffixPattern = fieldSuffix === undefined ? "" : `-${fieldSuffix}(?:-[xyz]-(?:re|im))?`;
  const match = new RegExp(`^(reflected|transmitted)-order-m(-?\\d+)-n(-?\\d+)${suffixPattern}$`).exec(observableId);
  if (!match) return null;
  const direction = match[1]!;
  const m = Number(match[2]);
  const n = Number(match[3]);
  if (m === 0 && n === 0) return null;
  return `${direction}:${m}:${n}`;
}

function hasVector2dOrderPowerConvergenceMetric(report: ConvergenceReport): boolean {
  const nonzeroThreshold = Math.max(report.tolerance, 1e-15);
  return report.rows.some((row) => row.observables.some((observable) => (
    vector2dNonzeroOrderMetricKey(observable.id) !== null
    && Math.abs(observable.value) > nonzeroThreshold
  )));
}

function hasVector2dOrderFieldComponentConvergenceMetric(report: ConvergenceReport): boolean {
  const nonzeroThreshold = Math.max(report.tolerance, 1e-15);
  const observables = report.rows.flatMap((row) => row.observables);
  const electricKeys = new Set(observables.flatMap((observable) => {
    if (Math.abs(observable.value) <= nonzeroThreshold) return [];
    const key = vector2dOrderFieldComponentKey(observable.id, "electric-field");
    return key === null ? [] : [key];
  }));
  return observables.some((observable) => {
    if (Math.abs(observable.value) <= nonzeroThreshold) return false;
    const key = vector2dOrderFieldComponentKey(observable.id, "magnetic-field");
    return key !== null && electricKeys.has(key);
  });
}

function hasVector2dExternalOrderClosureMetrics(artifact: SolverComparisonArtifact): boolean {
  if (isLiVector2dExternalReferenceArtifact(artifact)) {
    return hasAllObservableIds(artifact.metrics, [
      "vector-2d-order-reference-li-source-projection-residual",
      "vector-2d-order-reference-li-power-port-amplitude-residual",
      "vector-2d-order-reference-li-reference-direct-power-port-amplitude-residual",
      "vector-2d-order-reference-li-transversality-residual",
      "vector-2d-order-reference-li-reference-order-power-residual",
      "vector-2d-order-reference-li-reference-order-field-residual"
    ]);
  }
  if (isBiorthogonalVector2dExternalReferenceArtifact(artifact)) {
    return hasAllObservableIds(artifact.metrics, [
      "vector-2d-order-reference-biorthogonal-source-projection-residual",
      "vector-2d-order-reference-biorthogonal-transversality-residual",
      "vector-2d-order-reference-biorthogonal-direct-power-port-amplitude-residual",
      "vector-2d-order-reference-biorthogonal-direct-order-power-residual",
      "vector-2d-order-reference-biorthogonal-direct-order-field-residual"
    ]);
  }
  return hasAllObservableIds(artifact.metrics, [
    "vector-2d-order-reference-stack-mode-sorting-permutation-residual",
    "vector-2d-order-reference-stack-mode-sorting-eigen-residual",
    "vector-2d-order-reference-direct-source-projection-residual",
    "vector-2d-order-reference-direct-power-port-amplitude-residual",
    "vector-2d-order-reference-direct-transversality-residual"
  ]);
}

function hasVector2dNearFieldDiagnosticResidualMetrics(metrics: readonly SolverComparisonArtifact["metrics"][number][]): boolean {
  return hasAllObservableIds(metrics, [
    "vector-2d-near-field-reference-electric-transversality-residual",
    "vector-2d-near-field-reference-magnetic-transversality-residual",
    "vector-2d-near-field-reference-finite-field-residual",
    "vector-2d-near-field-reference-flux-consistency-residual"
  ]);
}

function hasAllObservableIds(metrics: readonly SolverComparisonArtifact["metrics"][number][], observableIds: readonly string[]): boolean {
  const available = new Set(metrics.map((metric) => metric.observableId));
  return observableIds.every((observableId) => available.has(observableId));
}

function vector2dOrderFieldComponentKey(observableId: string, fieldSuffix: "electric-field" | "magnetic-field"): string | null {
  const match = new RegExp(`^(reflected|transmitted)-order-m(-?\\d+)-n(-?\\d+)-${fieldSuffix}-[xyz]-(?:re|im)$`).exec(observableId);
  if (!match) return null;
  return `${match[1]!}:${Number(match[2])}:${Number(match[3])}`;
}

function hasVector2dNearFieldReferenceMetric(metrics: readonly SolverComparisonArtifact["metrics"][number][], artifact: SolverComparisonArtifact): boolean {
  const expectedSampleCount = vector2dNearFieldReferenceSampleCount(artifact);
  if (expectedSampleCount === null || expectedSampleCount <= 0) return false;
  const byId = new Map(metrics.map((metric) => [metric.observableId, metric]));
  for (let index = 0; index < expectedSampleCount; index += 1) {
    if (!hasVector2dNearFieldReferenceFieldMetric(byId, index, "electric")) return false;
    if (!hasVector2dNearFieldReferenceFieldMetric(byId, index, "magnetic")) return false;
  }
  for (let index = 0; index < expectedSampleCount; index += 1) {
    if (
      hasNonzeroVector2dNearFieldReferenceFieldMetric(byId, index, "electric")
      && hasNonzeroVector2dNearFieldReferenceFieldMetric(byId, index, "magnetic")
    ) {
      return true;
    }
  }
  return false;
}

function hasVector2dNearFieldReferenceFieldMetric(
  byId: ReadonlyMap<string, SolverComparisonArtifact["metrics"][number]>,
  sampleIndex: number,
  field: "electric" | "magnetic"
): boolean {
  if (byId.has(`vector-2d-near-field-reference-sample-${sampleIndex}-${field}-field`)) return true;
  return ["x", "y", "z"].some((component) => (
    byId.has(`vector-2d-near-field-reference-sample-${sampleIndex}-${field}-field-${component}-re`)
    || byId.has(`vector-2d-near-field-reference-sample-${sampleIndex}-${field}-field-${component}-im`)
  ));
}

function isVector2dNearFieldReferenceFieldMetric(observableId: string, field: "electric" | "magnetic"): boolean {
  return new RegExp(`^vector-2d-near-field-reference-sample-\\d+-${field}-field(?:-[xyz]-(?:re|im))?$`).test(observableId);
}

function hasNonzeroVector2dNearFieldReferenceFieldMetric(
  byId: ReadonlyMap<string, SolverComparisonArtifact["metrics"][number]>,
  sampleIndex: number,
  field: "electric" | "magnetic"
): boolean {
  const aggregate = byId.get(`vector-2d-near-field-reference-sample-${sampleIndex}-${field}-field`);
  if (aggregate !== undefined && hasNonzeroReferenceValue(aggregate)) return true;
  return ["x", "y", "z"].some((component) => (
    hasNonzeroReferenceMetric(byId, `vector-2d-near-field-reference-sample-${sampleIndex}-${field}-field-${component}-re`)
    || hasNonzeroReferenceMetric(byId, `vector-2d-near-field-reference-sample-${sampleIndex}-${field}-field-${component}-im`)
  ));
}

function hasNonzeroReferenceMetric(
  byId: ReadonlyMap<string, SolverComparisonArtifact["metrics"][number]>,
  observableId: string
): boolean {
  const metric = byId.get(observableId);
  return metric !== undefined && hasNonzeroReferenceValue(metric);
}

function vector2dNearFieldReferenceSampleCount(artifact: SolverComparisonArtifact): number | null {
  const text = `${artifact.id} ${artifact.label} ${artifact.warnings.join(" ")}`.toLowerCase();
  const gridText = /external 2d vector near-field sample grid:([^.]*)/.exec(text)?.[1];
  if (gridText === undefined) return null;
  const match = /\bsamples\s+(\d+)/.exec(gridText);
  if (!match) return null;
  const count = Number(match[1]);
  return Number.isInteger(count) ? count : null;
}

function evidenceFromComparison(benchmarkId: RcwaValidationBenchmarkId, artifact: SolverComparisonArtifact): RcwaValidationBenchmarkEvidence {
  return {
    benchmarkId,
    source: "solver-comparison",
    artifactId: artifact.id,
    artifactStatus: artifact.status
  };
}

function evidenceFromConvergence(benchmarkId: RcwaValidationBenchmarkId, report: ConvergenceReport): RcwaValidationBenchmarkEvidence {
  return {
    benchmarkId,
    source: "convergence-report",
    artifactId: report.id,
    artifactStatus: report.status
  };
}

function evidenceFromFieldResidual(benchmarkId: RcwaValidationBenchmarkId, artifact: FieldResidualArtifact): RcwaValidationBenchmarkEvidence {
  return {
    benchmarkId,
    source: "field-residual",
    artifactId: artifact.id,
    artifactStatus: artifact.status
  };
}

function isProductionBlockedConvergenceReport(report: ConvergenceReport): boolean {
  const warningText = report.warnings.join(" ").toLowerCase();
  if (warningText.includes("diagnostic-only") || warningText.includes("production-blocker")) return true;
  const threshold = Math.max(report.tolerance, 1e-15);
  return report.rows.some((row) => row.observables.some((observable) => (
    observable.id.includes("patterned-production-blocker")
    && Math.abs(observable.value) > threshold
  )));
}

function isProductionExternalReferenceArtifact(artifact: SolverComparisonArtifact): boolean {
  const text = `${artifact.id} ${artifact.label} ${artifact.warnings.join(" ")}`.toLowerCase();
  return !text.includes("not production external evidence")
    && !text.includes("synthetic")
    && !text.includes("unit test fixture")
    && hasExternalReferenceSourceProvenance(artifact);
}

function hasExternalReferenceSourceProvenance(artifact: SolverComparisonArtifact): boolean {
  return artifact.warnings.some((warning) => {
    const text = warning.toLowerCase();
    if (!text.includes("external") || !text.includes("reference source:")) return false;
    if (text.includes("reference source: published-reference") && text.includes("; citation ")) return true;
    return text.includes("reference source: s4") && text.includes("; runid ");
  });
}

function isSidewallExternalReferenceArtifact(artifact: SolverComparisonArtifact): boolean {
  const text = `${artifact.id} ${artifact.label} ${artifact.warnings.join(" ")}`.toLowerCase();
  return text.includes("sidewall") || text.includes("z-slice") || text.includes("taper");
}

function isRcwa1dExternalReferenceArtifact(artifact: SolverComparisonArtifact): boolean {
  const text = `${artifact.id} ${artifact.label} ${artifact.warnings.join(" ")}`.toLowerCase();
  return text.includes("external rcwa reference source:")
    || text.includes("external rcwa stack reference source:")
    || text.includes("external rcwa sidewall reference source:");
}

function isLossyTmGratingExternalReferenceArtifact(artifact: SolverComparisonArtifact): boolean {
  const text = `${artifact.id} ${artifact.label} ${artifact.warnings.join(" ")}`.toLowerCase();
  return text.includes("lossy tm grating reference")
    || (text.includes("polarization tm") && text.includes("nontrivial") && text.includes("lossy material"));
}

function isPatternedVector2dExternalReferenceArtifact(artifact: SolverComparisonArtifact): boolean {
  const text = `${artifact.id} ${artifact.label} ${artifact.warnings.join(" ")}`.toLowerCase();
  return text.includes("candidate stack kind: patterned-or-truncated-stack");
}

function isLiVector2dExternalReferenceArtifact(artifact: SolverComparisonArtifact): boolean {
  const warningText = artifact.warnings.join(" ").toLowerCase();
  return warningText.includes("candidate path: li-biorthogonal-source-driven")
    || artifact.diagnostics.some((diagnostic) => (
      diagnostic.solverVersion === "emmicro.rcwa-2d.vector-li-biorthogonal-source-driven-order-fields-diagnostic.v0"
    ));
}

function isBiorthogonalVector2dExternalReferenceArtifact(artifact: SolverComparisonArtifact): boolean {
  const warningText = artifact.warnings.join(" ").toLowerCase();
  return warningText.includes("candidate path: biorthogonal-source-driven")
    || artifact.diagnostics.some((diagnostic) => (
      diagnostic.solverVersion === "emmicro.rcwa-2d.vector-biorthogonal-source-driven-order-fields-diagnostic.v0"
    ));
}
