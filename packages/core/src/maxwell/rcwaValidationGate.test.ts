import { describe, expect, it } from "vitest";
import { createSolverDiagnostics } from "../physics/modes";
import {
  createConvergenceReport,
  createFieldResidualArtifact,
  createSolverComparisonArtifact
} from "../validation/solverContracts";
import { createRigorousRcwaHandoff } from "./rigorousRcwaHandoff";
import { createRcwaValidationGateReport, rcwaRequiredBenchmarkPlan } from "./rcwaValidationGate";

const directVector2dExternalOrderClosureMetrics = [
  { observableId: "vector-2d-order-reference-stack-mode-sorting-permutation-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
  { observableId: "vector-2d-order-reference-stack-mode-sorting-eigen-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
  { observableId: "vector-2d-order-reference-direct-source-projection-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
  { observableId: "vector-2d-order-reference-direct-power-port-amplitude-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
  { observableId: "vector-2d-order-reference-direct-transversality-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 }
];

const liVector2dExternalOrderClosureMetrics = [
  { observableId: "vector-2d-order-reference-li-source-projection-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
  { observableId: "vector-2d-order-reference-li-power-port-amplitude-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
  { observableId: "vector-2d-order-reference-li-reference-direct-power-port-amplitude-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
  { observableId: "vector-2d-order-reference-li-transversality-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
  { observableId: "vector-2d-order-reference-li-reference-order-power-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
  { observableId: "vector-2d-order-reference-li-reference-order-field-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 }
];

const vector2dNearFieldDiagnosticResidualMetrics = [
  { observableId: "vector-2d-near-field-reference-electric-transversality-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
  { observableId: "vector-2d-near-field-reference-magnetic-transversality-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
  { observableId: "vector-2d-near-field-reference-finite-field-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
  { observableId: "vector-2d-near-field-reference-flux-consistency-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 }
];

describe("rigorous RCWA validation gate", () => {
  it("keeps RCWA blocked until required benchmark artifacts exist and implementation is no longer scaffolded", () => {
    const handoff = createRigorousRcwaHandoff({
      id: "rcwa",
      label: "RCWA",
      target: {
        schema: "emmicro.geometry.periodicTarget.v1",
        id: "grating",
        label: "Grating",
        latticeA1M: [1e-6, 0],
        latticeA2M: [0, 1e-6],
        superstrateMaterialId: "air",
        substrateMaterialId: "glass",
        layers: [
          {
            id: "pattern",
            label: "Pattern",
            thicknessM: 100e-9,
            backgroundMaterialId: "air",
            shapes: [{ kind: "rectangle", id: "bar", materialId: "glass", centerM: [0, 0], sizeM: [500e-9, 1e-6] }]
          }
        ]
      }
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff,
      availableBenchmarkIds: ["flat-layer-vs-tmm"]
    });

    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("boundary-continuity");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("complex-order-fields");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("near-field-samples");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("stack-near-field-samples");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-near-field-samples");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("stack-near-field-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-li-factorization");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-eigensystem");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-eigensystem-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-li-mode-basis");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-mode-tracking");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-mode-tracking-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-interface-matching");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-interface-matching-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-layer-smatrix");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-layer-smatrix-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-stack-smatrix");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-stack-smatrix-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-port-normalization");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-port-normalization-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-li-source-projection");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-source-projection-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-power-port-source-chain");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-power-port-source-chain-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-li-power-port-source-chain");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-li-power-port-source-chain-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-source-planar-jones");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-source-planar-jones-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-source-order-fields");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-source-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-source-field-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-near-field-convergence");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-planar-tmm");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-jones-planar");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-order-reference");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-field-reference");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-near-field-reference");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-li-order-reference");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("vector-2d-li-field-reference");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("sidewall-zslice-reference");
    expect(rcwaRequiredBenchmarkPlan.map((item) => item.id)).toContain("lossy-tm-grating-reference");
    expect(gate.status).toBe("blocked");
    expect(gate.blockers.join(" ")).toContain("Missing RCWA validation benchmark");
    expect(gate.warnings.join(" ")).toContain("externally gated");
    expect(gate.blockers.join(" ")).toContain("complex-order-fields");
    expect(gate.blockers.join(" ")).toContain("near-field-samples");
    expect(gate.blockers.join(" ")).toContain("stack-near-field-samples");
    expect(gate.blockers.join(" ")).toContain("vector-2d-near-field-samples");
    expect(gate.blockers.join(" ")).toContain("stack-near-field-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-li-factorization");
    expect(gate.blockers.join(" ")).toContain("vector-2d-eigensystem");
    expect(gate.blockers.join(" ")).toContain("vector-2d-eigensystem-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-li-mode-basis");
    expect(gate.blockers.join(" ")).toContain("vector-2d-mode-tracking");
    expect(gate.blockers.join(" ")).toContain("vector-2d-mode-tracking-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-interface-matching");
    expect(gate.blockers.join(" ")).toContain("vector-2d-interface-matching-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-layer-smatrix");
    expect(gate.blockers.join(" ")).toContain("vector-2d-layer-smatrix-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-stack-smatrix");
    expect(gate.blockers.join(" ")).toContain("vector-2d-stack-smatrix-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-port-normalization");
    expect(gate.blockers.join(" ")).toContain("vector-2d-port-normalization-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-li-source-projection");
    expect(gate.blockers.join(" ")).toContain("vector-2d-source-projection-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-power-port-source-chain");
    expect(gate.blockers.join(" ")).toContain("vector-2d-power-port-source-chain-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-li-power-port-source-chain");
    expect(gate.blockers.join(" ")).toContain("vector-2d-li-power-port-source-chain-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-source-planar-jones");
    expect(gate.blockers.join(" ")).toContain("vector-2d-source-planar-jones-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-source-order-fields");
    expect(gate.blockers.join(" ")).toContain("vector-2d-source-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-source-field-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-near-field-convergence");
    expect(gate.blockers.join(" ")).toContain("vector-2d-planar-tmm");
    expect(gate.blockers.join(" ")).toContain("vector-2d-jones-planar");
    expect(gate.blockers.join(" ")).toContain("vector-2d-order-reference");
    expect(gate.blockers.join(" ")).toContain("vector-2d-field-reference");
    expect(gate.blockers.join(" ")).toContain("vector-2d-near-field-reference");
    expect(gate.blockers.join(" ")).toContain("vector-2d-li-order-reference");
    expect(gate.blockers.join(" ")).toContain("vector-2d-li-field-reference");
    expect(gate.blockers.join(" ")).toContain("sidewall-zslice-reference");
    expect(gate.blockers.join(" ")).toContain("lossy-tm-grating-reference");
    expect(gate.warnings.join(" ")).toContain("explicit override");
  });

  it("carries field-residual artifacts and blocks on failed boundary continuity evidence", () => {
    const handoff = createRigorousRcwaHandoff({
      id: "rcwa",
      label: "RCWA",
      target: {
        schema: "emmicro.geometry.periodicTarget.v1",
        id: "flat",
        label: "Flat",
        latticeA1M: [1e-6, 0],
        latticeA2M: [0, 1e-6],
        superstrateMaterialId: "air",
        substrateMaterialId: "glass",
        layers: []
      }
    });
    const residual = createFieldResidualArtifact({
      id: "bad-boundary",
      label: "Bad boundary",
      solverKind: "rigorous-rcwa",
      residualKind: "boundary-continuity",
      metrics: [{ id: "max", label: "Max", value: 1e-3, tolerance: 1e-6 }],
      diagnostics: [createSolverDiagnostics({
        solverKind: "rigorous-rcwa",
        solverVersion: "test",
        boundaryResidual: 1e-3,
        warnings: [],
        approximationLabels: []
      })]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff,
      fieldResidualArtifacts: [residual]
    });

    expect(gate.fieldResidualArtifacts).toHaveLength(1);
    expect(gate.benchmarkPlan.find((item) => item.id === "boundary-continuity")?.status).toBe("available");
    expect(gate.benchmarkPlan.find((item) => item.id === "boundary-continuity")?.evidence[0]?.artifactId).toBe("bad-boundary");
    expect(gate.blockers.join(" ")).toContain("Failed RCWA validation benchmark evidence: boundary-continuity");
    expect(gate.blockers.join(" ")).toContain("validation artifact failed");
  });

  it("treats patterned vector source-order production blockers as failed gate evidence", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const sourceOrderBlocker = createFieldResidualArtifact({
      id: "patterned-li-source-order-blocker",
      label: "Patterned Li source order blocker",
      solverKind: "rigorous-rcwa",
      residualKind: "flux-balance",
      metrics: [{
        id: "vector-li-biorthogonal-source-driven-order-patterned-production-blocker",
        label: "Patterned Li source order blocker",
        value: 1,
        tolerance: 0
      }],
      diagnostics: [diagnostics]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      fieldResidualArtifacts: [sourceOrderBlocker]
    });

    expect(sourceOrderBlocker.status).toBe("fail");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-order-fields")?.status).toBe("available");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-order-fields")?.evidence[0]?.artifactStatus).toBe("fail");
    expect(gate.blockers.join(" ")).toContain("Failed RCWA validation benchmark evidence: vector-2d-source-order-fields");
    expect(gate.blockers.join(" ")).toContain("validation artifact failed");
  });

  it("derives direct source-chain evidence from source-driven power-port amplitude residual metrics", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const powerPortSourceChain = createFieldResidualArtifact({
      id: "vector-power-port-source-chain",
      label: "Vector power-port source chain",
      solverKind: "rigorous-rcwa",
      residualKind: "flux-balance",
      metrics: [{
        id: "vector-biorthogonal-source-driven-order-direct-power-port-amplitude-residual",
        label: "Vector inherited direct power-port source-chain amplitude",
        value: 0,
        tolerance: 1e-8
      }],
      diagnostics: [diagnostics]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      fieldResidualArtifacts: [powerPortSourceChain]
    });

    expect(powerPortSourceChain.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-power-port-source-chain")?.evidence[0]?.artifactId).toBe("vector-power-port-source-chain");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-order-fields")?.evidence).toHaveLength(0);
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-power-port-source-chain")?.evidence).toHaveLength(0);
  });

  it("derives Li source-chain evidence from inherited reference/direct power-port amplitude residual metrics", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const liPowerPortSourceChain = createFieldResidualArtifact({
      id: "vector-li-power-port-source-chain",
      label: "Vector Li power-port source chain",
      solverKind: "rigorous-rcwa",
      residualKind: "flux-balance",
      metrics: [{
        id: "vector-li-biorthogonal-source-driven-order-reference-direct-power-port-amplitude-residual",
        label: "Vector Li inherited reference direct power-port source-chain amplitude",
        value: 0,
        tolerance: 1e-8
      }],
      diagnostics: [diagnostics]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      fieldResidualArtifacts: [liPowerPortSourceChain]
    });

    expect(liPowerPortSourceChain.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-power-port-source-chain")?.evidence[0]?.artifactId).toBe("vector-li-power-port-source-chain");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-order-fields")?.evidence).toHaveLength(0);
  });

  it("derives source-driven planar Jones evidence from direct and Li inherited residual metrics", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const sourcePlanarJones = createFieldResidualArtifact({
      id: "vector-source-planar-jones",
      label: "Vector source planar Jones",
      solverKind: "rigorous-rcwa",
      residualKind: "flux-balance",
      metrics: [
        {
          id: "vector-source-driven-order-planar-jones-power-residual",
          label: "Vector source planar Jones power",
          value: 0,
          tolerance: 1e-8
        },
        {
          id: "vector-li-biorthogonal-source-driven-order-planar-jones-field-residual",
          label: "Vector Li inherited planar Jones field",
          value: 0,
          tolerance: 1e-8
        }
      ],
      diagnostics: [diagnostics]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      fieldResidualArtifacts: [sourcePlanarJones]
    });

    expect(sourcePlanarJones.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-planar-jones")?.evidence[0]?.artifactId).toBe("vector-source-planar-jones");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-order-fields")?.evidence).toHaveLength(0);
  });

  it("derives source-order evidence from actual order-field residual metrics", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const sourceOrderFields = createFieldResidualArtifact({
      id: "vector-source-order-fields",
      label: "Vector source order fields",
      solverKind: "rigorous-rcwa",
      residualKind: "flux-balance",
      metrics: [{
        id: "vector-biorthogonal-source-driven-order-direct-field-residual",
        label: "Vector biorthogonal direct complex order-field residual",
        value: 0,
        tolerance: 1e-8
      }],
      diagnostics: [diagnostics]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      fieldResidualArtifacts: [sourceOrderFields]
    });

    expect(sourceOrderFields.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-order-fields")?.evidence[0]?.artifactId).toBe("vector-source-order-fields");
  });

  it("does not derive vector near-field sample evidence from boundary-only placeholders", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const boundaryOnlyNearField = createFieldResidualArtifact({
      id: "vector-near-field-boundary-only",
      label: "Vector near field boundary only",
      solverKind: "rigorous-rcwa",
      residualKind: "field-equation",
      metrics: [{
        id: "vector-2d-near-field-boundary-residual",
        label: "Vector near field boundary placeholder",
        value: 0,
        tolerance: 1e-8
      }],
      diagnostics: [diagnostics]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      fieldResidualArtifacts: [boundaryOnlyNearField]
    });

    expect(boundaryOnlyNearField.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-samples")?.evidence).toHaveLength(0);
  });

  it("does not derive vector interface-matching evidence from condition-number-only diagnostics", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const directConditionOnly = createFieldResidualArtifact({
      id: "vector-interface-condition-only",
      label: "Vector interface condition-only",
      solverKind: "rigorous-rcwa",
      residualKind: "boundary-continuity",
      metrics: [{
        id: "vector-interface-system-condition-number",
        label: "Vector interface condition number",
        value: 1,
        tolerance: 1e6
      }],
      diagnostics: [diagnostics]
    });
    const biorthogonalConditionOnly = createFieldResidualArtifact({
      id: "vector-biorthogonal-interface-condition-only",
      label: "Vector biorthogonal interface condition-only",
      solverKind: "rigorous-rcwa",
      residualKind: "boundary-continuity",
      metrics: [{
        id: "vector-biorthogonal-interface-left-system-condition-number",
        label: "Vector biorthogonal interface condition number",
        value: 1,
        tolerance: 1e6
      }],
      diagnostics: [diagnostics]
    });
    const liConditionOnly = createFieldResidualArtifact({
      id: "vector-li-biorthogonal-interface-condition-only",
      label: "Vector Li biorthogonal interface condition-only",
      solverKind: "rigorous-rcwa",
      residualKind: "boundary-continuity",
      metrics: [{
        id: "vector-li-biorthogonal-interface-direct-reference-condition-number",
        label: "Vector Li biorthogonal interface condition number",
        value: 1,
        tolerance: 1e6
      }],
      diagnostics: [diagnostics]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      fieldResidualArtifacts: [directConditionOnly, biorthogonalConditionOnly, liConditionOnly]
    });

    expect(directConditionOnly.status).toBe("pass");
    expect(biorthogonalConditionOnly.status).toBe("pass");
    expect(liConditionOnly.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-interface-matching")?.evidence).toHaveLength(0);
  });

  it("derives vector port-normalization evidence from direct and Li stack power-port residual metrics", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const stackPowerPort = createFieldResidualArtifact({
      id: "vector-power-port-stack",
      label: "Vector power-port stack",
      solverKind: "rigorous-rcwa",
      residualKind: "flux-balance",
      metrics: [{
        id: "vector-power-port-stack-left-unit-power-residual",
        label: "Vector power-port stack left unit power",
        value: 0,
        tolerance: 1e-8
      }],
      diagnostics: [diagnostics]
    });
    const liStackPowerPort = createFieldResidualArtifact({
      id: "vector-power-port-li-stack",
      label: "Vector Li power-port stack",
      solverKind: "rigorous-rcwa",
      residualKind: "flux-balance",
      metrics: [{
        id: "vector-power-port-li-stack-left-unit-power-residual",
        label: "Vector Li power-port stack left unit power",
        value: 0,
        tolerance: 1e-8
      }],
      diagnostics: [diagnostics]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      fieldResidualArtifacts: [stackPowerPort, liStackPowerPort]
    });
    const evidence = gate.benchmarkPlan.find((item) => item.id === "vector-2d-port-normalization")?.evidence.map((item) => item.artifactId) ?? [];

    expect(evidence).toContain("vector-power-port-stack");
    expect(evidence).toContain("vector-power-port-li-stack");
  });

  it("derives vector port-normalization convergence evidence from power-port harmonic observables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const portConvergence = createConvergenceReport({
      id: "vector-2d-power-port-harmonic",
      label: "Vector 2D power-port harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "vector-2d-power-port-stack-left-unit-power-residual", label: "Vector port", kind: "poynting-flux", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "vector-2d-power-port-stack-left-unit-power-residual", label: "Vector port", kind: "poynting-flux", value: 0 }], diagnostics }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [portConvergence]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-port-normalization-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-power-port-harmonic");
  });

  it("derives vector interface-matching convergence evidence from interface harmonic observables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const interfaceConvergence = createConvergenceReport({
      id: "vector-2d-interface-matching-harmonic",
      label: "Vector 2D interface matching harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "vector-2d-interface-matching-max-equation-residual", label: "Vector interface", kind: "geometry-residual", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "vector-2d-interface-matching-max-equation-residual", label: "Vector interface", kind: "geometry-residual", value: 0 }], diagnostics }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [interfaceConvergence]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-interface-matching-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-interface-matching-harmonic");
  });

  it("derives vector mode-tracking convergence evidence from mode-tracking harmonic observables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const modeTrackingConvergence = createConvergenceReport({
      id: "vector-2d-mode-tracking-harmonic",
      label: "Vector 2D mode tracking harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "vector-2d-mode-tracking-max-overlap-deficit", label: "Vector mode tracking", kind: "geometry-residual", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "vector-2d-mode-tracking-max-overlap-deficit", label: "Vector mode tracking", kind: "geometry-residual", value: 0 }], diagnostics }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [modeTrackingConvergence]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-mode-tracking-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-mode-tracking-harmonic");
  });

  it("does not derive convergence evidence from production-blocked patterned reports", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const blockedLayerConvergence = createConvergenceReport({
      id: "vector-2d-layer-smatrix-patterned-harmonic",
      label: "Vector 2D patterned layer harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      warnings: ["Patterned layer S-matrix convergence is diagnostic-only until external 2D benchmarks validate patterned layers."],
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "vector-2d-layer-smatrix-self-residual", label: "Vector layer self residual", kind: "geometry-residual", value: 0 },
            { id: "vector-2d-layer-smatrix-patterned-production-blocker", label: "Vector layer production blocker", kind: "geometry-residual", value: 1 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "vector-2d-layer-smatrix-self-residual", label: "Vector layer self residual", kind: "geometry-residual", value: 0 },
            { id: "vector-2d-layer-smatrix-patterned-production-blocker", label: "Vector layer production blocker", kind: "geometry-residual", value: 1 }
          ],
          diagnostics
        }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [blockedLayerConvergence]
    });

    expect(blockedLayerConvergence.status).toBe("warning");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-layer-smatrix-convergence")?.evidence).toHaveLength(0);
    expect(gate.benchmarkPlan.find((item) => item.id === "harmonic-convergence")?.evidence).toHaveLength(0);
    expect(gate.warnings.join(" ")).toContain("Ignored production-blocked RCWA convergence reports");
    expect(gate.blockers.join(" ")).toContain("Missing RCWA validation benchmark: vector-2d-layer-smatrix-convergence");
  });

  it("derives vector source-projection convergence evidence from source-projection harmonic observables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const sourceProjectionConvergence = createConvergenceReport({
      id: "vector-2d-source-projection-harmonic",
      label: "Vector 2D source projection harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "vector-2d-li-source-projection-combined-boundary-projection-residual", label: "Vector source projection", kind: "complex-field", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "vector-2d-li-source-projection-combined-boundary-projection-residual", label: "Vector source projection", kind: "complex-field", value: 0 }], diagnostics }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [sourceProjectionConvergence]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-projection-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-source-projection-harmonic");
  });

  it("derives direct source convergence evidence from power-port amplitude harmonic observables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const directPowerPortSourceChainConvergence = createConvergenceReport({
      id: "vector-2d-power-port-source-chain-harmonic",
      label: "Vector 2D power-port source-chain harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "power-port-amplitude-residual", label: "Power-port source chain", kind: "complex-field", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "power-port-amplitude-residual", label: "Power-port source chain", kind: "complex-field", value: 0 }], diagnostics }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [directPowerPortSourceChainConvergence]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-power-port-source-chain-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-power-port-source-chain-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-power-port-source-chain-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-power-port-source-chain-convergence")?.evidence).toHaveLength(0);
  });

  it("derives Li source-chain convergence evidence from power-port amplitude harmonic observables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const liPowerPortSourceChainConvergence = createConvergenceReport({
      id: "vector-2d-li-power-port-source-chain-harmonic",
      label: "Vector 2D Li power-port source-chain harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "reference-direct-power-port-amplitude-residual", label: "Inherited direct source chain", kind: "complex-field", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "reference-direct-power-port-amplitude-residual", label: "Inherited direct source chain", kind: "complex-field", value: 0 }], diagnostics }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [liPowerPortSourceChainConvergence]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-power-port-source-chain-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-li-power-port-source-chain-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-power-port-source-chain-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-li-power-port-source-chain-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-li-power-port-source-chain-harmonic");
  });

  it("derives source-driven planar Jones convergence evidence from direct, biorthogonal, and Li planar residual observables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const directPlanarJonesConvergence = createConvergenceReport({
      id: "vector-2d-source-planar-jones-harmonic",
      label: "Vector 2D source planar Jones harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "planar-jones-power-residual", label: "Planar Jones power", kind: "diffraction-order-power", value: 0 },
            { id: "planar-jones-field-residual", label: "Planar Jones field", kind: "complex-field", value: 0 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "planar-jones-power-residual", label: "Planar Jones power", kind: "diffraction-order-power", value: 0 },
            { id: "planar-jones-field-residual", label: "Planar Jones field", kind: "complex-field", value: 0 }
          ],
          diagnostics
        }
      ]
    });
    const biorthogonalPlanarJonesConvergence = createConvergenceReport({
      id: "vector-2d-biorthogonal-source-planar-jones-harmonic",
      label: "Vector 2D biorthogonal source planar Jones harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "direct-planar-jones-power-residual", label: "Direct planar Jones power", kind: "diffraction-order-power", value: 0 },
            { id: "direct-planar-jones-field-residual", label: "Direct planar Jones field", kind: "complex-field", value: 0 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "direct-planar-jones-power-residual", label: "Direct planar Jones power", kind: "diffraction-order-power", value: 0 },
            { id: "direct-planar-jones-field-residual", label: "Direct planar Jones field", kind: "complex-field", value: 0 }
          ],
          diagnostics
        }
      ]
    });
    const liPlanarJonesConvergence = createConvergenceReport({
      id: "vector-2d-li-source-planar-jones-harmonic",
      label: "Vector 2D Li source planar Jones harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "reference-planar-jones-power-residual", label: "Reference planar Jones power", kind: "diffraction-order-power", value: 0 },
            { id: "reference-planar-jones-field-residual", label: "Reference planar Jones field", kind: "complex-field", value: 0 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "reference-planar-jones-power-residual", label: "Reference planar Jones power", kind: "diffraction-order-power", value: 0 },
            { id: "reference-planar-jones-field-residual", label: "Reference planar Jones field", kind: "complex-field", value: 0 }
          ],
          diagnostics
        }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [directPlanarJonesConvergence, biorthogonalPlanarJonesConvergence, liPlanarJonesConvergence]
    });
    const artifactIds = gate.benchmarkPlan
      .find((item) => item.id === "vector-2d-source-planar-jones-convergence")
      ?.evidence.map((item) => item.artifactId);

    expect(artifactIds).toEqual([
      "vector-2d-source-planar-jones-harmonic",
      "vector-2d-biorthogonal-source-planar-jones-harmonic",
      "vector-2d-li-source-planar-jones-harmonic"
    ]);
  });

  it("derives vector source convergence evidence from nonzero order-power observables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const orderPowerConvergence = createConvergenceReport({
      id: "vector-source-order-power-convergence",
      label: "Vector source order-power convergence",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-4,
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "reflected-order-m1-n0", label: "R10", kind: "diffraction-order-power", value: 0.2 },
            { id: "transmitted-order-m0-n0", label: "T00", kind: "diffraction-order-power", value: 0.8 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "reflected-order-m1-n0", label: "R10", kind: "diffraction-order-power", value: 0.2 },
            { id: "transmitted-order-m0-n0", label: "T00", kind: "diffraction-order-power", value: 0.8 }
          ],
          diagnostics
        }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [orderPowerConvergence]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-convergence")?.evidence[0]?.artifactId).toBe("vector-source-order-power-convergence");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-field-convergence")?.evidence).toHaveLength(0);
  });

  it("does not derive vector source convergence evidence from zero-order-only order-power observables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const orderPowerConvergence = createConvergenceReport({
      id: "vector-source-order-power-zero-order-only-convergence",
      label: "Vector source order-power zero-order-only convergence",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-4,
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "reflected-order-m0-n0", label: "R00", kind: "diffraction-order-power", value: 0.2 },
            { id: "transmitted-order-m0-n0", label: "T00", kind: "diffraction-order-power", value: 0.8 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "reflected-order-m0-n0", label: "R00", kind: "diffraction-order-power", value: 0.2 },
            { id: "transmitted-order-m0-n0", label: "T00", kind: "diffraction-order-power", value: 0.8 }
          ],
          diagnostics
        }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [orderPowerConvergence]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-convergence")?.evidence).toHaveLength(0);
  });

  it("does not derive vector source convergence evidence from all-zero order-power-only observables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const orderPowerConvergence = createConvergenceReport({
      id: "vector-source-order-power-zero-convergence",
      label: "Vector source order-power zero convergence",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-4,
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "reflected-order-m0-n0", label: "R00", kind: "diffraction-order-power", value: 0 },
            { id: "transmitted-order-m0-n0", label: "T00", kind: "diffraction-order-power", value: 0 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "reflected-order-m0-n0", label: "R00", kind: "diffraction-order-power", value: 0 },
            { id: "transmitted-order-m0-n0", label: "T00", kind: "diffraction-order-power", value: 0 }
          ],
          diagnostics
        }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [orderPowerConvergence]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-convergence")?.evidence).toHaveLength(0);
  });

  it("derives vector source-field convergence evidence from complex E/H component observables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const fieldConvergence = createConvergenceReport({
      id: "vector-source-field-convergence",
      label: "Vector source field convergence",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-4,
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "reflected-order-m0-n0-electric-field-x-re", label: "E", kind: "complex-field", value: 0.7 },
            { id: "reflected-order-m0-n0-magnetic-field-y-re", label: "H", kind: "complex-field", value: 0.3 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "reflected-order-m0-n0-electric-field-x-re", label: "E", kind: "complex-field", value: 0.7 },
            { id: "reflected-order-m0-n0-magnetic-field-y-re", label: "H", kind: "complex-field", value: 0.3 }
          ],
          diagnostics
        }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [fieldConvergence]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-convergence")?.evidence[0]?.artifactId).toBe("vector-source-field-convergence");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-field-convergence")?.evidence[0]?.artifactId).toBe("vector-source-field-convergence");
  });

  it("does not derive vector source-field convergence evidence from all-zero complex E/H component observables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const fieldConvergence = createConvergenceReport({
      id: "vector-source-field-zero-convergence",
      label: "Vector source field zero convergence",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-4,
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "source-projection-residual", label: "Source projection", kind: "complex-field", value: 0 },
            { id: "reflected-order-m0-n0-electric-field-x-re", label: "E", kind: "complex-field", value: 0 },
            { id: "reflected-order-m0-n0-magnetic-field-y-re", label: "H", kind: "complex-field", value: 0 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "source-projection-residual", label: "Source projection", kind: "complex-field", value: 0 },
            { id: "reflected-order-m0-n0-electric-field-x-re", label: "E", kind: "complex-field", value: 0 },
            { id: "reflected-order-m0-n0-magnetic-field-y-re", label: "H", kind: "complex-field", value: 0 }
          ],
          diagnostics
        }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [fieldConvergence]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-convergence")?.evidence[0]?.artifactId).toBe("vector-source-field-zero-convergence");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-field-convergence")?.evidence).toHaveLength(0);
  });

  it("does not derive vector source-field convergence evidence when nonzero E/H components are split across orders", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const fieldConvergence = createConvergenceReport({
      id: "vector-source-field-split-order-convergence",
      label: "Vector source field split-order convergence",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-4,
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "source-projection-residual", label: "Source projection", kind: "complex-field", value: 0 },
            { id: "reflected-order-m0-n0-electric-field-x-re", label: "E", kind: "complex-field", value: 0.7 },
            { id: "transmitted-order-m0-n0-magnetic-field-y-re", label: "H", kind: "complex-field", value: 0.3 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "source-projection-residual", label: "Source projection", kind: "complex-field", value: 0 },
            { id: "reflected-order-m0-n0-electric-field-x-re", label: "E", kind: "complex-field", value: 0.7 },
            { id: "transmitted-order-m0-n0-magnetic-field-y-re", label: "H", kind: "complex-field", value: 0.3 }
          ],
          diagnostics
        }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [fieldConvergence]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-convergence")?.evidence[0]?.artifactId).toBe("vector-source-field-split-order-convergence");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-field-convergence")?.evidence).toHaveLength(0);
  });

  it("derives vector near-field sample and convergence evidence from 2D vector near-field metrics", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const vectorNearField = createFieldResidualArtifact({
      id: "vector-2d-near-field",
      label: "Vector 2D near field",
      solverKind: "rigorous-rcwa",
      residualKind: "field-equation",
      metrics: [{
        id: "vector-2d-near-field-electric-transversality-residual",
        label: "Vector 2D near-field electric transversality residual",
        value: 0,
        tolerance: 1e-8
      }],
      diagnostics: [diagnostics]
    });
    const vectorNearFieldConvergence = createConvergenceReport({
      id: "vector-2d-near-field-harmonic",
      label: "Vector 2D near-field harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-4,
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "vector-2d-near-field-electric-intensity", label: "Vector NF E", kind: "complex-field", value: 1.2 },
            { id: "vector-2d-near-field-magnetic-intensity", label: "Vector NF H", kind: "complex-field", value: 0.9 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "vector-2d-near-field-electric-intensity", label: "Vector NF E", kind: "complex-field", value: 1.2 },
            { id: "vector-2d-near-field-magnetic-intensity", label: "Vector NF H", kind: "complex-field", value: 0.9 }
          ],
          diagnostics
        }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [vectorNearFieldConvergence],
      fieldResidualArtifacts: [vectorNearField]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-samples")?.evidence[0]?.artifactId).toBe("vector-2d-near-field");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-near-field-harmonic");
  });

  it("does not derive vector near-field convergence evidence from all-zero E/H intensity observables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const vectorNearFieldConvergence = createConvergenceReport({
      id: "vector-2d-near-field-zero-harmonic",
      label: "Vector 2D near-field zero harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-4,
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "vector-2d-near-field-electric-intensity", label: "Vector NF E", kind: "complex-field", value: 0 },
            { id: "vector-2d-near-field-magnetic-intensity", label: "Vector NF H", kind: "complex-field", value: 0 },
            { id: "vector-2d-near-field-flux-consistency-residual", label: "Vector NF residual", kind: "poynting-flux", value: 0 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "vector-2d-near-field-electric-intensity", label: "Vector NF E", kind: "complex-field", value: 0 },
            { id: "vector-2d-near-field-magnetic-intensity", label: "Vector NF H", kind: "complex-field", value: 0 },
            { id: "vector-2d-near-field-flux-consistency-residual", label: "Vector NF residual", kind: "poynting-flux", value: 0 }
          ],
          diagnostics
        }
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      convergenceReports: [vectorNearFieldConvergence]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-convergence")?.evidence).toHaveLength(0);
  });

  it("does not derive external 2D near-field reference evidence from intensity-only samples", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const intensityOnlyReference = createSolverComparisonArtifact({
      id: "published-vector-2d-near-field-intensity-only",
      label: "Published vector 2D near field intensity only",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "vector-2d-near-field-reference-sample-0-electric-intensity", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-sample-0-poynting-flux-z", candidateValue: 0.8, referenceValue: 0.8, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector near-field reference source: published-reference (Published near-field table); hash intensity-only; citation Published near-field table.",
        "External 2D vector near-field sample grid: zSamples 1; xSampleCount 1; ySampleCount 1; samples 1.",
        "External 2D vector near-field candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [intensityOnlyReference]
    });

    expect(intensityOnlyReference.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-reference")?.status).toBe("missing");
  });

  it("does not derive external 2D near-field reference evidence from partial complex E/H sample coverage", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const partialFieldReference = createSolverComparisonArtifact({
      id: "published-vector-2d-near-field-partial-fields",
      label: "Published vector 2D near field partial fields",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "vector-2d-near-field-reference-sample-0-electric-field", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-sample-0-magnetic-field", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-sample-1-electric-intensity", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-sample-1-poynting-flux-z", candidateValue: 0.8, referenceValue: 0.8, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector near-field reference source: published-reference (Published near-field table); hash partial-fields; citation Published near-field table.",
        "External 2D vector near-field sample grid: zSamples 1; xSampleCount 2; ySampleCount 1; samples 2.",
        "External 2D vector near-field candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [partialFieldReference]
    });

    expect(partialFieldReference.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-reference")?.status).toBe("missing");
  });

  it("does not derive external 2D near-field reference evidence from all-zero complex E/H samples", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const zeroFieldReference = createSolverComparisonArtifact({
      id: "published-vector-2d-near-field-zero-fields",
      label: "Published vector 2D near field zero fields",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "vector-2d-near-field-reference-sample-0-electric-field", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-sample-0-magnetic-field", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        ...vector2dNearFieldDiagnosticResidualMetrics
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector near-field reference source: published-reference (Published near-field table); hash zero-fields; citation Published near-field table.",
        "External 2D vector near-field sample grid: zSamples 1; xSampleCount 1; ySampleCount 1; samples 1.",
        "External 2D vector near-field candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [zeroFieldReference]
    });

    expect(zeroFieldReference.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-reference")?.status).toBe("missing");
  });

  it("derives external 2D near-field reference evidence from paired nonzero E/H sample components", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const componentFieldReference = createSolverComparisonArtifact({
      id: "published-vector-2d-near-field-component-fields",
      label: "Published vector 2D near field component fields",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "vector-2d-near-field-reference-sample-0-electric-field-x-re", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-sample-0-magnetic-field-y-im", candidateValue: -0.5, referenceValue: -0.5, residual: 0, tolerance: 1e-4 },
        ...vector2dNearFieldDiagnosticResidualMetrics
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector near-field reference source: published-reference (Published near-field table); hash component-fields; citation Published near-field table.",
        "External 2D vector near-field sample grid: zSamples 1; xSampleCount 1; ySampleCount 1; samples 1.",
        "External 2D vector near-field candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [componentFieldReference]
    });

    expect(componentFieldReference.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-reference")?.status).toBe("available");
  });

  it("does not derive external 2D near-field reference evidence when nonzero E/H components are split across samples", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const splitFieldReference = createSolverComparisonArtifact({
      id: "published-vector-2d-near-field-split-components",
      label: "Published vector 2D near field split components",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "vector-2d-near-field-reference-sample-0-electric-field-x-re", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-sample-0-magnetic-field-y-im", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-sample-1-electric-field-x-re", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-sample-1-magnetic-field-y-im", candidateValue: -0.5, referenceValue: -0.5, residual: 0, tolerance: 1e-4 },
        ...vector2dNearFieldDiagnosticResidualMetrics
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector near-field reference source: published-reference (Published near-field table); hash split-components; citation Published near-field table.",
        "External 2D vector near-field sample grid: zSamples 1; xSampleCount 2; ySampleCount 1; samples 2.",
        "External 2D vector near-field candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [splitFieldReference]
    });

    expect(splitFieldReference.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-reference")?.status).toBe("missing");
  });

  it("does not derive external 2D order-reference evidence from zero-order-only patterned comparisons", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const zeroOnlyReference = createSolverComparisonArtifact({
      id: "published-vector-2d-zero-order-only",
      label: "Published vector 2D zero order only",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-m0-n0", candidateValue: 0.1, referenceValue: 0.1, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n0", candidateValue: 0.8, referenceValue: 0.8, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m0-n0-electric-field", candidateValue: 0.2, referenceValue: 0.2, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m0-n0-magnetic-field", candidateValue: 0.3, referenceValue: 0.3, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector RCWA reference source: published-reference (Published table); hash zero-only; citation Published order table.",
        "External 2D vector RCWA candidate path: li-biorthogonal-source-driven.",
        "External 2D vector RCWA candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [zeroOnlyReference]
    });

    expect(zeroOnlyReference.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-order-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-field-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-order-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-field-reference")?.status).toBe("missing");
  });

  it("does not derive external 2D order-reference evidence from zero-valued nonzero-order rows", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const zeroValuedNonzeroOrderReference = createSolverComparisonArtifact({
      id: "published-vector-2d-zero-valued-nonzero-orders",
      label: "Published vector 2D zero-valued nonzero orders",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-m1-n0", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n-1", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector RCWA reference source: published-reference (Published table); hash zero-valued-nonzero; citation Published order table.",
        "External 2D vector RCWA candidate path: li-biorthogonal-source-driven.",
        "External 2D vector RCWA candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [zeroValuedNonzeroOrderReference]
    });

    expect(zeroValuedNonzeroOrderReference.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-order-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-order-reference")?.status).toBe("missing");
  });

  it("does not derive external 2D field-reference evidence from zero-valued paired nonzero E/H order fields", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const zeroValuedFieldReference = createSolverComparisonArtifact({
      id: "published-vector-2d-zero-valued-field-orders",
      label: "Published vector 2D zero-valued field orders",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-m1-n0", candidateValue: 0.02, referenceValue: 0.02, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0-electric-field", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0-magnetic-field", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        ...liVector2dExternalOrderClosureMetrics
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector RCWA reference source: published-reference (Published table); hash zero-valued-fields; citation Published field table.",
        "External 2D vector RCWA candidate path: li-biorthogonal-source-driven.",
        "External 2D vector RCWA candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [zeroValuedFieldReference]
    });

    expect(zeroValuedFieldReference.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-order-reference")?.status).toBe("available");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-field-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-order-reference")?.status).toBe("available");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-field-reference")?.status).toBe("missing");
  });

  it("does not derive external 2D field-reference evidence from unpaired nonzero E/H order metrics", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const splitFieldReference = createSolverComparisonArtifact({
      id: "published-vector-2d-split-field-orders",
      label: "Published vector 2D split field orders",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-m1-n0", candidateValue: 0.02, referenceValue: 0.02, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n-1", candidateValue: 0.03, referenceValue: 0.03, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0-electric-field", candidateValue: 0.05, referenceValue: 0.05, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n-1-magnetic-field", candidateValue: 0.04, referenceValue: 0.04, residual: 0, tolerance: 1e-4 },
        ...directVector2dExternalOrderClosureMetrics
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector RCWA reference source: published-reference (Published table); hash split-field; citation Published field table.",
        "External 2D vector RCWA candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [splitFieldReference]
    });

    expect(splitFieldReference.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-order-reference")?.status).toBe("available");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-field-reference")?.status).toBe("missing");
  });

  it("derives external 2D field-reference evidence from paired nonzero E/H order components", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const componentFieldReference = createSolverComparisonArtifact({
      id: "published-vector-2d-component-field-orders",
      label: "Published vector 2D component field orders",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-m1-n0", candidateValue: 0.02, referenceValue: 0.02, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0-electric-field-x-re", candidateValue: 0.05, referenceValue: 0.05, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0-magnetic-field-y-im", candidateValue: -0.04, referenceValue: -0.04, residual: 0, tolerance: 1e-4 },
        ...directVector2dExternalOrderClosureMetrics
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector RCWA reference source: published-reference (Published table); hash component-field; citation Published field table.",
        "External 2D vector RCWA candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [componentFieldReference]
    });

    expect(componentFieldReference.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-order-reference")?.status).toBe("available");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-field-reference")?.status).toBe("available");
  });

  it("does not derive 1D external reference evidence from zero-order-only production tables", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const zeroOnlyBinaryReference = createSolverComparisonArtifact({
      id: "published-binary-zero-order-only",
      label: "Published binary zero order only",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-0", candidateValue: 0.1, referenceValue: 0.1, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-0", candidateValue: 0.8, referenceValue: 0.8, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: ["External RCWA reference source: published-reference (Published table); hash zero-order-only; citation Published 1D table."]
    });
    const zeroOnlyLossyTmReference = createSolverComparisonArtifact({
      id: "published-lossy-tm-zero-order-only",
      label: "Published lossy TM zero order only",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-0", candidateValue: 0.12, referenceValue: 0.12, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-0", candidateValue: 0.65, referenceValue: 0.65, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External RCWA reference source: published-reference (Published lossy TM table); hash lossy-zero-order-only; citation Published lossy TM table.",
        "External RCWA lossy TM grating reference: polarization TM; nontrivial dutyCycle; lossy material present."
      ]
    });
    const zeroOnlySidewallReference = createSolverComparisonArtifact({
      id: "published-sidewall-zero-order-only",
      label: "Published sidewall zero order only",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-0", candidateValue: 0.08, referenceValue: 0.08, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-0", candidateValue: 0.82, referenceValue: 0.82, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: ["External RCWA sidewall reference source: published-reference (Published sidewall table); hash sidewall-zero-order-only; citation Published sidewall table."]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [zeroOnlyBinaryReference, zeroOnlyLossyTmReference, zeroOnlySidewallReference]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "binary-grating-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "lossy-tm-grating-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "sidewall-zslice-reference")?.status).toBe("missing");
  });

  it("does not derive 1D external reference evidence from zero-valued nonzero diffraction orders", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const zeroValuedBinaryReference = createSolverComparisonArtifact({
      id: "published-binary-zero-valued-nonzero-order",
      label: "Published binary zero-valued nonzero order",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-1", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-0", candidateValue: 0.8, referenceValue: 0.8, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: ["External RCWA reference source: published-reference (Published table); hash zero-valued-nonzero-order; citation Published 1D table."]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [zeroValuedBinaryReference]
    });

    expect(zeroValuedBinaryReference.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "binary-grating-reference")?.status).toBe("missing");
  });

  it("derives benchmark availability from matching validation artifacts", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      energyResidual: 0,
      boundaryResidual: 0,
      warnings: [],
      approximationLabels: []
    });
    const flat = createSolverComparisonArtifact({
      id: "flat",
      label: "Flat",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "planar-tmm",
      metrics: [
        { observableId: "reflectance", candidateValue: 0.1, referenceValue: 0.1, residual: 0, tolerance: 1e-8 },
        { observableId: "transmittance", candidateValue: 0.9, referenceValue: 0.9, residual: 0, tolerance: 1e-8 },
        { observableId: "absorbance", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-8 }
      ],
      diagnostics: [diagnostics]
    });
    const lossless = createSolverComparisonArtifact({
      id: "lossless",
      label: "Lossless",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "analytic",
      metrics: [
        { observableId: "energy-closure", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-8 },
        { observableId: "nonnegative-absorbance", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-8 }
      ],
      diagnostics: [diagnostics]
    });
    const lossy = createSolverComparisonArtifact({
      id: "lossy",
      label: "Lossy",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "analytic",
      metrics: [
        { observableId: "energy-closure", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-8 },
        { observableId: "nonnegative-absorbance", candidateValue: 0.2, referenceValue: 0.2, residual: 0, tolerance: 1e-8 }
      ],
      diagnostics: [diagnostics]
    });
    const binaryReference = createSolverComparisonArtifact({
      id: "published-binary",
      label: "Published binary",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-1", candidateValue: 0.1, referenceValue: 0.1, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-0", candidateValue: 0.8, referenceValue: 0.8, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: ["External RCWA reference source: published-reference (Published table); hash abc; citation Published 1D table."]
    });
    const vectorReference = createSolverComparisonArtifact({
      id: "published-vector-2d",
      label: "Published vector 2D",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-m0-n0", candidateValue: 0.1, referenceValue: 0.1, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n0", candidateValue: 0.8, referenceValue: 0.8, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0", candidateValue: 0.02, referenceValue: 0.02, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n-1", candidateValue: 0.03, referenceValue: 0.03, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m0-n0-electric-field", candidateValue: 0.2, referenceValue: 0.2, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m0-n0-magnetic-field", candidateValue: 0.3, referenceValue: 0.3, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n0-electric-field", candidateValue: 0.9, referenceValue: 0.9, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n0-magnetic-field", candidateValue: 0.7, referenceValue: 0.7, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0-electric-field", candidateValue: 0.05, referenceValue: 0.05, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0-magnetic-field", candidateValue: 0.04, referenceValue: 0.04, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-order-reference-stack-mode-sorting-permutation-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-order-reference-stack-mode-sorting-eigen-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-order-reference-direct-source-projection-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-order-reference-direct-power-port-amplitude-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-order-reference-direct-transversality-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector RCWA reference source: published-reference (Published table); hash def; citation Published 2D order-field table.",
        "External 2D vector RCWA candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const vectorLiReference = createSolverComparisonArtifact({
      id: "published-vector-2d-li",
      label: "Published vector 2D Li source-driven",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-m0-n0", candidateValue: 0.1, referenceValue: 0.1, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n0", candidateValue: 0.8, referenceValue: 0.8, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0", candidateValue: 0.02, referenceValue: 0.02, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n-1", candidateValue: 0.03, referenceValue: 0.03, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m0-n0-electric-field", candidateValue: 0.2, referenceValue: 0.2, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m0-n0-magnetic-field", candidateValue: 0.3, referenceValue: 0.3, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n0-electric-field", candidateValue: 0.9, referenceValue: 0.9, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n0-magnetic-field", candidateValue: 0.7, referenceValue: 0.7, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0-electric-field", candidateValue: 0.05, referenceValue: 0.05, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0-magnetic-field", candidateValue: 0.04, referenceValue: 0.04, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-order-reference-li-source-projection-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-order-reference-li-power-port-amplitude-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-order-reference-li-reference-direct-power-port-amplitude-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-order-reference-li-transversality-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-order-reference-li-reference-order-power-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-order-reference-li-reference-order-field-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector RCWA reference source: published-reference (Published table); hash jkl; citation Published 2D Li order-field table.",
        "External 2D vector RCWA candidate path: li-biorthogonal-source-driven.",
        "External 2D vector RCWA candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const vectorNearFieldReference = createSolverComparisonArtifact({
      id: "published-vector-2d-near-field",
      label: "Published vector 2D near field",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "vector-2d-near-field-reference-sample-0-electric-field", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-sample-0-magnetic-field", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-sample-0-poynting-flux-z", candidateValue: 0.8, referenceValue: 0.8, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-electric-transversality-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-magnetic-transversality-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-finite-field-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-flux-consistency-residual", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector near-field reference source: published-reference (Published near-field table); hash mno; citation Published 2D near-field table.",
        "External 2D vector near-field sample grid: zSamples 1; xSampleCount 1; ySampleCount 1; samples 1.",
        "External 2D vector near-field candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const lossyTmReference = createSolverComparisonArtifact({
      id: "published-lossy-tm",
      label: "Published lossy TM",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-1", candidateValue: 0.12, referenceValue: 0.12, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-0", candidateValue: 0.65, referenceValue: 0.65, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External RCWA reference source: published-reference (Published lossy TM table); hash pqr; citation Published lossy TM table.",
        "External RCWA lossy TM grating reference: polarization TM; nontrivial dutyCycle; lossy material present."
      ]
    });
    const sidewallReference = createSolverComparisonArtifact({
      id: "published-sidewall-zslice",
      label: "Published sidewall z-slice",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-1", candidateValue: 0.08, referenceValue: 0.08, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-0", candidateValue: 0.82, referenceValue: 0.82, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: ["External RCWA sidewall reference source: published-reference (Published sidewall table); hash ghi; citation Published sidewall table."]
    });
    const vectorPlanar = createSolverComparisonArtifact({
      id: "vector-planar",
      label: "Vector planar",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "planar-tmm",
      metrics: [
        { observableId: "reflectance", candidateValue: 0.1, referenceValue: 0.1, residual: 0, tolerance: 1e-8 },
        { observableId: "transmittance", candidateValue: 0.9, referenceValue: 0.9, residual: 0, tolerance: 1e-8 },
        { observableId: "absorbance", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-8 },
        { observableId: "nonzero-planar-order-power", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-8 }
      ],
      diagnostics: [diagnostics]
    });
    const vectorJonesPlanar = createSolverComparisonArtifact({
      id: "vector-jones-planar",
      label: "Vector Jones planar",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "planar-tmm",
      metrics: [
        { observableId: "jones-reflectance", candidateValue: 0.1, referenceValue: 0.1, residual: 0, tolerance: 1e-8 },
        { observableId: "jones-transmittance", candidateValue: 0.9, referenceValue: 0.9, residual: 0, tolerance: 1e-8 },
        { observableId: "jones-absorbance", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-8 },
        { observableId: "planar-cross-polarization-leakage", candidateValue: 0, referenceValue: 0, residual: 0, tolerance: 1e-8 }
      ],
      diagnostics: [diagnostics]
    });
    const harmonic = createConvergenceReport({
      id: "harmonic",
      label: "Harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-4,
      rows: [
        { parameter: "harmonicCount", value: 3, observables: [{ id: "reflectance", label: "R", kind: "reflectance", value: 0.1 }], diagnostics },
        { parameter: "harmonicCount", value: 5, observables: [{ id: "reflectance", label: "R", kind: "reflectance", value: 0.1 }], diagnostics }
      ]
    });
    const stackNearFieldConvergence = createConvergenceReport({
      id: "stack-near-field-harmonic",
      label: "Stack near-field harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-4,
      rows: [
        { parameter: "harmonicCount", value: 3, observables: [{ id: "stack-near-field-interface-residual", label: "Stack NF", kind: "geometry-residual", value: 0 }], diagnostics },
        { parameter: "harmonicCount", value: 5, observables: [{ id: "stack-near-field-interface-residual", label: "Stack NF", kind: "geometry-residual", value: 0 }], diagnostics }
      ]
    });
    const vectorNearFieldConvergence = createConvergenceReport({
      id: "vector-2d-near-field-harmonic",
      label: "Vector 2D near-field harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-4,
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "vector-2d-near-field-electric-intensity", label: "Vector NF E", kind: "complex-field", value: 1.2 },
            { id: "vector-2d-near-field-magnetic-intensity", label: "Vector NF H", kind: "complex-field", value: 0.9 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "vector-2d-near-field-electric-intensity", label: "Vector NF E", kind: "complex-field", value: 1.2 },
            { id: "vector-2d-near-field-magnetic-intensity", label: "Vector NF H", kind: "complex-field", value: 0.9 }
          ],
          diagnostics
        }
      ]
    });
    const vectorEigensystemConvergence = createConvergenceReport({
      id: "vector-2d-eigensystem-harmonic",
      label: "Vector 2D eigensystem harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "vector-2d-eigensystem-eigenpair-residual", label: "Vector eigen", kind: "geometry-residual", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "vector-2d-eigensystem-eigenpair-residual", label: "Vector eigen", kind: "geometry-residual", value: 0 }], diagnostics }
      ]
    });
    const vectorModeTrackingConvergence = createConvergenceReport({
      id: "vector-2d-mode-tracking-harmonic",
      label: "Vector 2D mode tracking harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "vector-2d-mode-tracking-max-overlap-deficit", label: "Vector mode tracking", kind: "geometry-residual", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "vector-2d-mode-tracking-max-overlap-deficit", label: "Vector mode tracking", kind: "geometry-residual", value: 0 }], diagnostics }
      ]
    });
    const vectorLayerSMatrixConvergence = createConvergenceReport({
      id: "vector-2d-layer-smatrix-harmonic",
      label: "Vector 2D layer S-matrix harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "vector-2d-layer-smatrix-max-interface-residual", label: "Vector layer", kind: "geometry-residual", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "vector-2d-layer-smatrix-max-interface-residual", label: "Vector layer", kind: "geometry-residual", value: 0 }], diagnostics }
      ]
    });
    const vectorInterfaceMatchingConvergence = createConvergenceReport({
      id: "vector-2d-interface-matching-harmonic",
      label: "Vector 2D interface matching harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "vector-2d-interface-matching-max-equation-residual", label: "Vector interface", kind: "geometry-residual", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "vector-2d-interface-matching-max-equation-residual", label: "Vector interface", kind: "geometry-residual", value: 0 }], diagnostics }
      ]
    });
    const vectorStackSMatrixConvergence = createConvergenceReport({
      id: "vector-2d-stack-smatrix-harmonic",
      label: "Vector 2D stack S-matrix harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "vector-2d-stack-smatrix-cascade-associativity-residual", label: "Vector stack", kind: "geometry-residual", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "vector-2d-stack-smatrix-cascade-associativity-residual", label: "Vector stack", kind: "geometry-residual", value: 0 }], diagnostics }
      ]
    });
    const vectorPortNormalizationConvergence = createConvergenceReport({
      id: "vector-2d-power-port-harmonic",
      label: "Vector 2D power-port harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "vector-2d-power-port-stack-left-unit-power-residual", label: "Vector port", kind: "poynting-flux", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "vector-2d-power-port-stack-left-unit-power-residual", label: "Vector port", kind: "poynting-flux", value: 0 }], diagnostics }
      ]
    });
    const vectorSourceProjectionConvergence = createConvergenceReport({
      id: "vector-2d-source-projection-harmonic",
      label: "Vector 2D source projection harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "vector-2d-li-source-projection-combined-boundary-projection-residual", label: "Vector source projection", kind: "complex-field", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "vector-2d-li-source-projection-combined-boundary-projection-residual", label: "Vector source projection", kind: "complex-field", value: 0 }], diagnostics }
      ]
    });
    const vectorLiPowerPortSourceChainConvergence = createConvergenceReport({
      id: "vector-2d-li-power-port-source-chain-harmonic",
      label: "Vector 2D Li power-port source-chain harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-6,
      rows: [
        { parameter: "harmonicCountXY", value: 1, observables: [{ id: "li-power-port-amplitude-residual", label: "Vector Li source chain", kind: "complex-field", value: 0 }], diagnostics },
        { parameter: "harmonicCountXY", value: 3, observables: [{ id: "li-power-port-amplitude-residual", label: "Vector Li source chain", kind: "complex-field", value: 0 }], diagnostics }
      ]
    });
    const slice = createConvergenceReport({
      id: "slice",
      label: "Slice",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-4,
      rows: [
        { parameter: "sliceCount", value: 1, observables: [{ id: "vertical-slice-equivalence-residual", label: "Slice", kind: "geometry-residual", value: 0 }], diagnostics },
        { parameter: "sliceCount", value: 3, observables: [{ id: "vertical-slice-equivalence-residual", label: "Slice", kind: "geometry-residual", value: 0 }], diagnostics }
      ]
    });
    const vectorSourceConvergence = createConvergenceReport({
      id: "vector-source-driven-harmonic",
      label: "Vector source-driven harmonic",
      solverKind: "rigorous-rcwa",
      tolerance: 1e-4,
      rows: [
        {
          parameter: "harmonicCountXY",
          value: 1,
          observables: [
            { id: "source-projection-residual", label: "Source projection", kind: "complex-field", value: 0 },
            { id: "power-port-amplitude-residual", label: "Power-port source chain", kind: "complex-field", value: 0 },
            { id: "planar-jones-field-residual", label: "Planar Jones field", kind: "complex-field", value: 0 },
            { id: "reflected-order-m0-n0", label: "R00", kind: "diffraction-order-power", value: 0 },
            { id: "reflected-order-m0-n0-electric-field-x-re", label: "E00", kind: "complex-field", value: 0.6 },
            { id: "reflected-order-m0-n0-magnetic-field-y-re", label: "H00", kind: "complex-field", value: 0.4 }
          ],
          diagnostics
        },
        {
          parameter: "harmonicCountXY",
          value: 3,
          observables: [
            { id: "source-projection-residual", label: "Source projection", kind: "complex-field", value: 0 },
            { id: "power-port-amplitude-residual", label: "Power-port source chain", kind: "complex-field", value: 0 },
            { id: "planar-jones-field-residual", label: "Planar Jones field", kind: "complex-field", value: 0 },
            { id: "reflected-order-m0-n0", label: "R00", kind: "diffraction-order-power", value: 0 },
            { id: "reflected-order-m0-n0-electric-field-x-re", label: "E00", kind: "complex-field", value: 0.6 },
            { id: "reflected-order-m0-n0-magnetic-field-y-re", label: "H00", kind: "complex-field", value: 0.4 }
          ],
          diagnostics
        }
      ]
    });
    const boundary = createFieldResidualArtifact({
      id: "boundary",
      label: "Boundary",
      solverKind: "rigorous-rcwa",
      residualKind: "boundary-continuity",
      metrics: [{ id: "max", label: "Max", value: 0, tolerance: 1e-6 }],
      diagnostics: [diagnostics]
    });
    const orderFields = createFieldResidualArtifact({
      id: "order-fields",
      label: "Order fields",
      solverKind: "rigorous-rcwa",
      residualKind: "flux-balance",
      metrics: [{ id: "rcwa-1d-order-field-power-residual", label: "Order fields", value: 0, tolerance: 1e-9 }],
      diagnostics: [diagnostics]
    });
    const nearField = createFieldResidualArtifact({
      id: "near-field",
      label: "Near field",
      solverKind: "rigorous-rcwa",
      residualKind: "field-equation",
      metrics: [{ id: "rcwa-1d-near-field-left-boundary-primary-residual", label: "Near field", value: 0, tolerance: 1e-8 }],
      diagnostics: [diagnostics]
    });
    const stackNearField = createFieldResidualArtifact({
      id: "stack-near-field",
      label: "Stack near field",
      solverKind: "rigorous-rcwa",
      residualKind: "field-equation",
      metrics: [{ id: "rcwa-1d-stack-near-field-interface-primary-residual", label: "Stack near field", value: 0, tolerance: 1e-8 }],
      diagnostics: [diagnostics]
    });
    const vectorNearField = createFieldResidualArtifact({
      id: "vector-2d-near-field",
      label: "Vector 2D near field",
      solverKind: "rigorous-rcwa",
      residualKind: "field-equation",
      metrics: [{ id: "vector-2d-near-field-electric-transversality-residual", label: "Vector 2D near field", value: 0, tolerance: 1e-8 }],
      diagnostics: [diagnostics]
    });
    const vectorEigensystem = createFieldResidualArtifact({
      id: "vector-eigensystem",
      label: "Vector eigensystem",
      solverKind: "rigorous-rcwa",
      residualKind: "field-equation",
      metrics: [{ id: "vector-operator-eigenpair-residual", label: "Vector eigensystem", value: 0, tolerance: 1e-8 }],
      diagnostics: [diagnostics]
    });
    const vectorLiFactorization = createFieldResidualArtifact({
      id: "vector-li-factorization",
      label: "Vector Li factorization",
      solverKind: "rigorous-rcwa",
      residualKind: "field-equation",
      metrics: [{ id: "vector-li-direct-inverse-rule-residual", label: "Vector Li factorization", value: 0, tolerance: 1e-8 }],
      diagnostics: [diagnostics]
    });
    const vectorLiModeBasis = createFieldResidualArtifact({
      id: "vector-li-mode-basis",
      label: "Vector Li mode basis",
      solverKind: "rigorous-rcwa",
      residualKind: "field-equation",
      metrics: [{ id: "vector-li-admittance-qw-vkz-residual", label: "Vector Li admittance", value: 0, tolerance: 1e-8 }],
      diagnostics: [diagnostics]
    });
    const vectorModeTracking = createFieldResidualArtifact({
      id: "vector-mode-tracking",
      label: "Vector mode tracking",
      solverKind: "rigorous-rcwa",
      residualKind: "field-equation",
      metrics: [{ id: "vector-li-biorthogonal-mode-tracking-permutation-residual", label: "Vector Li mode tracking", value: 0, tolerance: 0 }],
      diagnostics: [diagnostics]
    });
    const vectorInterface = createFieldResidualArtifact({
      id: "vector-interface",
      label: "Vector interface",
      solverKind: "rigorous-rcwa",
      residualKind: "boundary-continuity",
      metrics: [{ id: "vector-li-biorthogonal-interface-left-projected-residual", label: "Vector Li interface", value: 0, tolerance: 1e-8 }],
      diagnostics: [diagnostics]
    });
    const vectorLayer = createFieldResidualArtifact({
      id: "vector-layer",
      label: "Vector layer",
      solverKind: "rigorous-rcwa",
      residualKind: "boundary-continuity",
      metrics: [{ id: "vector-layer-left-interface-residual", label: "Vector layer", value: 0, tolerance: 1e-8 }],
      diagnostics: [diagnostics]
    });
    const vectorStack = createFieldResidualArtifact({
      id: "vector-stack",
      label: "Vector stack",
      solverKind: "rigorous-rcwa",
      residualKind: "boundary-continuity",
      metrics: [{ id: "vector-stack-redheffer-associativity-residual", label: "Vector stack", value: 0, tolerance: 1e-8 }],
      diagnostics: [diagnostics]
    });
    const vectorPort = createFieldResidualArtifact({
      id: "vector-port",
      label: "Vector port",
      solverKind: "rigorous-rcwa",
      residualKind: "flux-balance",
      metrics: [{ id: "vector-power-port-left-unit-power-residual", label: "Vector port", value: 0, tolerance: 1e-8 }],
      diagnostics: [diagnostics]
    });
    const vectorLiSourceProjection = createFieldResidualArtifact({
      id: "vector-li-source-projection",
      label: "Vector Li source projection",
      solverKind: "rigorous-rcwa",
      residualKind: "field-equation",
      metrics: [{ id: "vector-li-source-projection-electric-residual", label: "Vector Li source projection", value: 0, tolerance: 1e-8 }],
      diagnostics: [diagnostics]
    });
    const vectorLiPowerPortSourceChain = createFieldResidualArtifact({
      id: "vector-li-power-port-source-chain",
      label: "Vector Li power-port source chain",
      solverKind: "rigorous-rcwa",
      residualKind: "flux-balance",
      metrics: [{ id: "vector-li-biorthogonal-source-driven-order-power-port-amplitude-residual", label: "Vector Li source chain", value: 0, tolerance: 1e-8 }],
      diagnostics: [diagnostics]
    });
    const vectorSourceOrders = createFieldResidualArtifact({
      id: "vector-source-orders",
      label: "Vector source orders",
      solverKind: "rigorous-rcwa",
      residualKind: "flux-balance",
      metrics: [
        { id: "vector-source-driven-order-power-port-amplitude-residual", label: "Vector source chain", value: 0, tolerance: 1e-8 },
        { id: "vector-source-driven-order-planar-jones-field-residual", label: "Vector source planar Jones", value: 0, tolerance: 1e-8 },
        { id: "vector-source-driven-order-transversality-residual", label: "Vector source orders", value: 0, tolerance: 1e-8 }
      ],
      diagnostics: [diagnostics]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [
        flat,
        lossless,
        lossy,
        binaryReference,
        lossyTmReference,
        vectorReference,
        vectorLiReference,
        vectorNearFieldReference,
        sidewallReference,
        vectorPlanar,
        vectorJonesPlanar
      ],
      convergenceReports: [
        harmonic,
        stackNearFieldConvergence,
        vectorNearFieldConvergence,
        vectorEigensystemConvergence,
        vectorModeTrackingConvergence,
        vectorInterfaceMatchingConvergence,
        vectorLayerSMatrixConvergence,
        vectorStackSMatrixConvergence,
        vectorPortNormalizationConvergence,
        vectorSourceProjectionConvergence,
        vectorSourceConvergence,
        vectorLiPowerPortSourceChainConvergence,
        slice
      ],
      fieldResidualArtifacts: [
        boundary,
        orderFields,
        nearField,
        stackNearField,
        vectorNearField,
        vectorLiFactorization,
        vectorEigensystem,
        vectorLiModeBasis,
        vectorModeTracking,
        vectorInterface,
        vectorLayer,
        vectorStack,
        vectorPort,
        vectorLiSourceProjection,
        vectorSourceOrders,
        vectorLiPowerPortSourceChain
      ]
    });

    expect(gate.benchmarkPlan.every((item) => item.status === "available")).toBe(true);
    expect(gate.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "binary-grating-reference")?.evidence[0]?.source).toBe("solver-comparison");
    expect(gate.benchmarkPlan.find((item) => item.id === "complex-order-fields")?.evidence[0]?.artifactId).toBe("order-fields");
    expect(gate.benchmarkPlan.find((item) => item.id === "near-field-samples")?.evidence[0]?.artifactId).toBe("near-field");
    expect(gate.benchmarkPlan.find((item) => item.id === "stack-near-field-samples")?.evidence[0]?.artifactId).toBe("stack-near-field");
    expect(gate.benchmarkPlan.find((item) => item.id === "stack-near-field-convergence")?.evidence[0]?.artifactId).toBe("stack-near-field-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-samples")?.evidence[0]?.artifactId).toBe("vector-2d-near-field");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-near-field-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-factorization")?.evidence[0]?.artifactId).toBe("vector-li-factorization");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-eigensystem")?.evidence[0]?.artifactId).toBe("vector-eigensystem");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-eigensystem-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-eigensystem-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-mode-basis")?.evidence[0]?.artifactId).toBe("vector-li-mode-basis");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-mode-tracking")?.evidence[0]?.artifactId).toBe("vector-mode-tracking");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-mode-tracking-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-mode-tracking-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-interface-matching")?.evidence[0]?.artifactId).toBe("vector-interface");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-interface-matching-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-interface-matching-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-layer-smatrix")?.evidence[0]?.artifactId).toBe("vector-layer");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-layer-smatrix-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-layer-smatrix-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-stack-smatrix")?.evidence[0]?.artifactId).toBe("vector-stack");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-stack-smatrix-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-stack-smatrix-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-port-normalization")?.evidence[0]?.artifactId).toBe("vector-port");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-port-normalization-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-power-port-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-source-projection")?.evidence[0]?.artifactId).toBe("vector-li-source-projection");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-projection-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-source-projection-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-power-port-source-chain")?.evidence[0]?.artifactId).toBe("vector-source-orders");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-power-port-source-chain-convergence")?.evidence[0]?.artifactId).toBe("vector-source-driven-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-power-port-source-chain")?.evidence[0]?.artifactId).toBe("vector-li-power-port-source-chain");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-power-port-source-chain-convergence")?.evidence[0]?.artifactId).toBe("vector-2d-li-power-port-source-chain-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-planar-jones")?.evidence[0]?.artifactId).toBe("vector-source-orders");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-planar-jones-convergence")?.evidence[0]?.artifactId).toBe("vector-source-driven-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-order-fields")?.evidence[0]?.artifactId).toBe("vector-source-orders");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-convergence")?.evidence[0]?.artifactId).toBe("vector-source-driven-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-source-field-convergence")?.evidence[0]?.artifactId).toBe("vector-source-driven-harmonic");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-planar-tmm")?.evidence[0]?.artifactId).toBe("vector-planar");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-jones-planar")?.evidence[0]?.artifactId).toBe("vector-jones-planar");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-order-reference")?.evidence[0]?.artifactId).toBe("published-vector-2d");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-field-reference")?.evidence[0]?.artifactId).toBe("published-vector-2d");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-reference")?.evidence[0]?.artifactId).toBe("published-vector-2d-near-field");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-order-reference")?.evidence[0]?.artifactId).toBe("published-vector-2d-li");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-field-reference")?.evidence[0]?.artifactId).toBe("published-vector-2d-li");
    expect(gate.benchmarkPlan.find((item) => item.id === "lossy-tm-grating-reference")?.evidence[0]?.artifactId).toBe("published-lossy-tm");
    expect(gate.benchmarkPlan.find((item) => item.id === "sidewall-zslice-reference")?.evidence[0]?.artifactId).toBe("published-sidewall-zslice");
    expect(gate.warnings.join(" ")).not.toContain("explicit override");
  });

  it("does not treat synthetic external-reference fixtures as production benchmark evidence", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const syntheticVectorReference = createSolverComparisonArtifact({
      id: "synthetic-vector-reference",
      label: "Synthetic vector reference",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "transmitted-order-m0-n0", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n0-electric-field", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-m0-n0-magnetic-field", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: ["This fixture exercises the 2D import path; it is not production external evidence."]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "flat",
          label: "Flat",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [syntheticVectorReference]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-order-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-field-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-order-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-field-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "sidewall-zslice-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "lossy-tm-grating-reference")?.status).toBe("missing");
    expect(gate.blockers.join(" ")).toContain("vector-2d-order-reference");
    expect(gate.blockers.join(" ")).toContain("vector-2d-field-reference");
    expect(gate.blockers.join(" ")).toContain("vector-2d-near-field-reference");
    expect(gate.blockers.join(" ")).toContain("vector-2d-li-order-reference");
    expect(gate.blockers.join(" ")).toContain("vector-2d-li-field-reference");
  });

  it("does not derive 2D external order evidence without source-chain closure metrics", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const closureFreeReference = createSolverComparisonArtifact({
      id: "published-2d-without-source-chain-closure",
      label: "Published 2D without source-chain closure",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-m1-n0", candidateValue: 0.02, referenceValue: 0.02, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0-electric-field", candidateValue: 0.05, referenceValue: 0.05, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0-magnetic-field", candidateValue: 0.04, referenceValue: 0.04, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector RCWA reference source: published-reference (Published table); hash missing-source-chain; citation Published 2D table.",
        "External 2D vector RCWA candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "grating",
          label: "Grating",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [closureFreeReference]
    });

    expect(closureFreeReference.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-order-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-field-reference")?.status).toBe("missing");
  });

  it("does not derive 2D external near-field evidence without reconstruction residual metrics", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const residualFreeNearFieldReference = createSolverComparisonArtifact({
      id: "published-2d-near-field-without-diagnostic-residuals",
      label: "Published 2D near field without diagnostic residuals",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "vector-2d-near-field-reference-sample-0-electric-field", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-sample-0-magnetic-field", candidateValue: 1, referenceValue: 1, residual: 0, tolerance: 1e-4 },
        { observableId: "vector-2d-near-field-reference-sample-0-poynting-flux-z", candidateValue: 0.8, referenceValue: 0.8, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector near-field reference source: published-reference (Published near-field table); hash missing-residuals; citation Published 2D near-field table.",
        "External 2D vector near-field sample grid: zSamples 1; xSampleCount 1; ySampleCount 1; samples 1.",
        "External 2D vector near-field candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "grating",
          label: "Grating",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [residualFreeNearFieldReference]
    });

    expect(residualFreeNearFieldReference.status).toBe("pass");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-reference")?.status).toBe("missing");
  });

  it("does not derive 1D external-reference evidence without importer provenance", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const provenanceFreeReference = createSolverComparisonArtifact({
      id: "published-1d-without-importer-provenance",
      label: "Published 1D without importer provenance",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-1", candidateValue: 0.1, referenceValue: 0.1, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-0", candidateValue: 0.8, referenceValue: 0.8, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: ["Manual published table without the external-reference importer provenance warning."]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "grating",
          label: "Grating",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [provenanceFreeReference]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "binary-grating-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "lossy-tm-grating-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "sidewall-zslice-reference")?.status).toBe("missing");
  });

  it("does not derive external-reference evidence from citation-free published importer warnings", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const citationFreeReference = createSolverComparisonArtifact({
      id: "published-2d-without-source-citation",
      label: "Published 2D without source citation",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-m1-n0", candidateValue: 0.02, referenceValue: 0.02, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0-electric-field-x-re", candidateValue: 0.05, referenceValue: 0.05, residual: 0, tolerance: 1e-4 },
        { observableId: "reflected-order-m1-n0-magnetic-field-y-im", candidateValue: -0.04, referenceValue: -0.04, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: [
        "External 2D vector RCWA reference source: published-reference (Published table); hash citation-free.",
        "External 2D vector RCWA candidate stack kind: patterned-or-truncated-stack."
      ]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "grating",
          label: "Grating",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [citationFreeReference]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-order-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-field-reference")?.status).toBe("missing");
  });

  it("derives external-reference evidence from S4 importer warnings with run IDs", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: "test",
      warnings: [],
      approximationLabels: []
    });
    const s4Reference = createSolverComparisonArtifact({
      id: "s4-1d-reference-with-run-id",
      label: "S4 1D reference with run ID",
      candidateSolver: "rigorous-rcwa",
      referenceSolver: "published-reference",
      metrics: [
        { observableId: "reflected-order-1", candidateValue: 0.1, referenceValue: 0.1, residual: 0, tolerance: 1e-4 },
        { observableId: "transmitted-order-0", candidateValue: 0.8, referenceValue: 0.8, residual: 0, tolerance: 1e-4 }
      ],
      diagnostics: [diagnostics],
      warnings: ["External RCWA reference source: s4 (S4 production run); hash s4-run-hash; runId s4-run-001."]
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "grating",
          label: "Grating",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: [s4Reference]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "binary-grating-reference")?.evidence[0]?.artifactId).toBe("s4-1d-reference-with-run-id");
  });
});
