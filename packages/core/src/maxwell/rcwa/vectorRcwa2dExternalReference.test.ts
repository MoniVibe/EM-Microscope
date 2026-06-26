import { describe, expect, it } from "vitest";
import { complex } from "../complex";
import { l4MaterialSamples } from "../materials";
import { createRcwaValidationGateReport } from "../rcwaValidationGate";
import { createRigorousRcwaHandoff } from "../rigorousRcwaHandoff";
import {
  createVectorRcwa2dExternalOrderReferenceComparison,
  parseVectorRcwa2dExternalOrderReference,
  type VectorRcwa2dExternalOrderReference
} from "./vectorRcwa2dExternalReference";
import {
  diagnoseVectorRcwa2dSourceDrivenOrderFields,
  type VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec
} from "./vectorRcwa2dSourceDrivenOrderFields";
import type { VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec } from "./vectorRcwa2dLiBiorthogonalSourceDrivenOrderFields";

const heavyExternalReferenceTestTimeoutMs = 30000;

const homogeneousExterior = {
  id: "vector-2d-external-reference-exterior",
  label: "Vector 2D external reference exterior",
  wavelengthM: 550e-9,
  periodXM: 1.1e-6,
  periodYM: 900e-9,
  thetaRad: 0.12,
  phiRad: 0.35,
  harmonicCountX: 3,
  harmonicCountY: 3,
  superstrate: l4MaterialSamples.air,
  inclusionMaterial: l4MaterialSamples.bk7,
  backgroundMaterial: l4MaterialSamples.air,
  fillFactorX: 1,
  fillFactorY: 1,
  thicknessM: 0,
  tolerance: 1e-10,
  admittanceTolerance: 1e-10
};

const spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec = {
  id: "vector-2d-external-reference-candidate",
  label: "Vector 2D external reference candidate",
  leftExterior: homogeneousExterior,
  layers: [
    {
      ...homogeneousExterior,
      id: "vector-2d-external-reference-layer-a",
      label: "Vector 2D external reference layer A",
      thicknessM: 80e-9
    },
    {
      ...homogeneousExterior,
      id: "vector-2d-external-reference-layer-b",
      label: "Vector 2D external reference layer B",
      thicknessM: 40e-9
    }
  ],
  rightExterior: homogeneousExterior,
  incidentJones: {
    s: complex(0.8, 0.1),
    p: complex(0.25, -0.2)
  },
  sourceDrivenOrderFieldTolerance: 1e-9
};

const liSpec: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec = {
  ...spec,
  id: "vector-2d-li-external-reference-candidate",
  label: "Vector 2D Li external reference candidate",
  leftExterior: {
    ...spec.leftExterior,
    liFactorizationTolerance: 1e-10,
    liOperatorTolerance: 1e-10
  },
  layers: spec.layers.map((layer) => ({
    ...layer,
    liFactorizationTolerance: 1e-10,
    liOperatorTolerance: 1e-10
  })),
  rightExterior: {
    ...spec.rightExterior,
    liFactorizationTolerance: 1e-10,
    liOperatorTolerance: 1e-10
  },
  liSourceDrivenOrderFieldTolerance: 1e-9
};

const patternedExterior = {
  ...homogeneousExterior,
  id: "vector-2d-external-reference-patterned-exterior",
  label: "Vector 2D external reference patterned exterior",
  harmonicCountX: 3,
  harmonicCountY: 3,
  thetaRad: 0.08,
  phiRad: 0.3,
  tolerance: 1e-6,
  admittanceTolerance: 1e-6,
  liFactorizationTolerance: 1e-6,
  liOperatorTolerance: 1e-6,
  eigensolverTolerance: 1e-8,
  maxIterations: 1000
};

const patternedSpec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec = {
  ...spec,
  id: "vector-2d-patterned-external-reference-candidate",
  label: "Vector 2D patterned external reference candidate",
  leftExterior: patternedExterior,
  layers: [{
    ...patternedExterior,
    id: "vector-2d-patterned-external-reference-layer",
    label: "Vector 2D patterned external reference layer",
    inclusionMaterial: l4MaterialSamples.sio2,
    backgroundMaterial: l4MaterialSamples.air,
    fillFactorX: 0.4,
    fillFactorY: 0.6,
    thicknessM: 80e-9
  }],
  rightExterior: patternedExterior,
  incidentJones: {
    s: complex(1),
    p: complex(0.2, 0.1)
  },
  sourceDrivenOrderFieldTolerance: 1e-6
};

const patternedLiSpec: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec = {
  ...patternedSpec,
  id: "vector-2d-patterned-li-external-reference-candidate",
  label: "Vector 2D patterned Li external reference candidate",
  liSourceDrivenOrderFieldTolerance: 1e-6
};

describe("2D vector RCWA external order reference comparison", () => {
  it("parses and hashes imported 2D vector reference payloads", () => {
    const reference = parseVectorRcwa2dExternalOrderReference(JSON.stringify(referenceFromCandidate(spec)));

    expect(reference.schema).toBe("emmicro.maxwell.rcwa.externalVector2dOrderReference.v1");
    expect(reference.referenceHash).toMatch(/^[0-9a-f]+$/);
    expect(reference.orders?.some((order) => order.m === 0 && order.n === 0)).toBe(true);
  }, heavyExternalReferenceTestTimeoutMs);

  it("rejects imported order tables outside the declared harmonic lattice", () => {
    const reference = {
      ...referenceFromCandidate(spec),
      orders: [{ m: 2, n: 0, reflectedPower: 0 }]
    };

    expect(() => parseVectorRcwa2dExternalOrderReference(reference)).toThrow(/outside the declared harmonic lattice/);
  });

  it("rejects imported order tables with duplicate diffraction-order entries", () => {
    const reference = {
      ...referenceFromCandidate(spec),
      orders: [
        { m: 0, n: 0, reflectedPower: 0 },
        { m: 0, n: 0, transmittedPower: 1 }
      ]
    };

    expect(() => parseVectorRcwa2dExternalOrderReference(reference)).toThrow(/duplicated/);
  });

  it("rejects imported 2D references whose order powers do not sum to total observables", () => {
    const reference = referenceFromCandidate(spec);
    const zeroOrder = reference.orders!.find((order) => order.m === 0 && order.n === 0)!;

    expect(() => parseVectorRcwa2dExternalOrderReference({
      ...reference,
      orders: reference.orders!.map((order) => (
        order === zeroOrder
          ? { ...order, transmittedPower: Math.max(0, (order.transmittedPower ?? 0) - 0.25) }
          : order
      ))
    })).toThrow(/transmitted order powers do not sum to transmittance/);
  });

  it("emits a published-reference comparison artifact with total and 2D order residuals", () => {
    const artifact = createVectorRcwa2dExternalOrderReferenceComparison({
      id: "vector-2d-external-reference",
      label: "Vector 2D external reference",
      spec,
      reference: referenceFromCandidate(spec),
      tolerance: 1e-10
    });

    expect(artifact.referenceSolver).toBe("published-reference");
    expect(artifact.status).toBe("pass");
    const metricIds = artifact.metrics.map((metric) => metric.observableId);
    expect(metricIds).toContain("transmitted-order-m0-n0");
    expect(metricIds).toContain("vector-2d-order-reference-stack-mode-sorting-permutation-residual");
    expect(metricIds).toContain("vector-2d-order-reference-stack-mode-sorting-eigen-residual");
    expect(metricIds).toContain("vector-2d-order-reference-direct-source-projection-residual");
    expect(metricIds).toContain("vector-2d-order-reference-direct-power-port-amplitude-residual");
    expect(metricIds).toContain("vector-2d-order-reference-direct-transversality-residual");
    expect(artifact.metrics.every((metric) => metric.residual <= 1e-10)).toBe(true);
    expect(artifact.warnings.join(" ")).toContain("External 2D vector RCWA reference source");
  });

  it("compares optional complex E/H order fields from external references", () => {
    const reference = referenceWithComplexFieldsFromCandidate(spec);
    const parsed = parseVectorRcwa2dExternalOrderReference(JSON.stringify(reference));
    const parsedZeroOrder = parsed.orders?.find((order) => order.m === 0 && order.n === 0);
    const artifact = createVectorRcwa2dExternalOrderReferenceComparison({
      id: "vector-2d-external-reference-complex-fields",
      label: "Vector 2D external reference complex fields",
      spec,
      reference: parsed,
      tolerance: 1e-10
    });
    const metricIds = artifact.metrics.map((metric) => metric.observableId);
    const aggregateFieldMetrics = artifact.metrics.filter((metric) => metric.observableId.endsWith("-field"));
    const componentFieldMetrics = artifact.metrics.filter((metric) => /-(electric|magnetic)-field-[xyz]-(re|im)$/.test(metric.observableId));

    expect(parsedZeroOrder?.transmittedElectricField?.[0].re).toEqual(expect.any(Number));
    expect(parsedZeroOrder?.transmittedMagneticField?.[2].im).toEqual(expect.any(Number));
    expect(artifact.status).toBe("pass");
    expect(metricIds).toContain("reflected-order-m0-n0-electric-field");
    expect(metricIds).toContain("reflected-order-m0-n0-magnetic-field");
    expect(metricIds).toContain("transmitted-order-m0-n0-electric-field");
    expect(metricIds).toContain("transmitted-order-m0-n0-magnetic-field");
    expect(metricIds).toContain("reflected-order-m0-n0-electric-field-x-re");
    expect(metricIds).toContain("reflected-order-m0-n0-magnetic-field-y-re");
    expect(metricIds).toContain("transmitted-order-m0-n0-electric-field-x-re");
    expect(metricIds).toContain("transmitted-order-m0-n0-magnetic-field-y-re");
    expect(aggregateFieldMetrics).toHaveLength(4);
    expect(componentFieldMetrics).toHaveLength(24);
    expect([...aggregateFieldMetrics, ...componentFieldMetrics].every((metric) => metric.residual <= 1e-10)).toBe(true);
    expect(componentFieldMetrics.some((metric) => metric.referenceValue !== 0)).toBe(true);
  });

  it("can compare the biorthogonal source-driven candidate against the same external order reference", () => {
    const artifact = createVectorRcwa2dExternalOrderReferenceComparison({
      id: "vector-2d-biorthogonal-external-reference",
      label: "Vector 2D biorthogonal external reference",
      candidateKind: "biorthogonal-source-driven",
      spec: {
        ...spec,
        biorthogonalSourceDrivenOrderFieldTolerance: 1e-9
      },
      reference: referenceFromCandidate(spec),
      tolerance: 1e-10
    });
    const metricIds = artifact.metrics.map((metric) => metric.observableId);

    expect(artifact.referenceSolver).toBe("published-reference");
    expect(artifact.status).toBe("pass");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-biorthogonal-source-driven-order-fields-diagnostic.v0");
    expect(metricIds).toContain("transmitted-order-m0-n0");
    expect(metricIds).toContain("vector-2d-order-reference-biorthogonal-source-projection-residual");
    expect(metricIds).toContain("vector-2d-order-reference-biorthogonal-transversality-residual");
    expect(metricIds).toContain("vector-2d-order-reference-biorthogonal-direct-power-port-amplitude-residual");
    expect(metricIds).toContain("vector-2d-order-reference-biorthogonal-direct-order-power-residual");
    expect(metricIds).toContain("vector-2d-order-reference-biorthogonal-direct-order-field-residual");
    expect(artifact.metrics.every((metric) => metric.residual <= 1e-10)).toBe(true);
    expect(artifact.warnings.join(" ")).toContain("candidate path: biorthogonal-source-driven");
  }, heavyExternalReferenceTestTimeoutMs);

  it("can compare the Li biorthogonal source-driven candidate against the same external order reference", () => {
    const artifact = createVectorRcwa2dExternalOrderReferenceComparison({
      id: "vector-2d-li-biorthogonal-external-reference",
      label: "Vector 2D Li biorthogonal external reference",
      candidateKind: "li-biorthogonal-source-driven",
      spec: liSpec,
      reference: referenceFromCandidate(spec),
      tolerance: 1e-10
    });
    const metricIds = artifact.metrics.map((metric) => metric.observableId);

    expect(artifact.referenceSolver).toBe("published-reference");
    expect(artifact.status).toBe("pass");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-biorthogonal-source-driven-order-fields-diagnostic.v0");
    expect(metricIds).toContain("transmitted-order-m0-n0");
    expect(metricIds).toContain("vector-2d-order-reference-li-source-projection-residual");
    expect(metricIds).toContain("vector-2d-order-reference-li-power-port-amplitude-residual");
    expect(metricIds).toContain("vector-2d-order-reference-li-reference-direct-power-port-amplitude-residual");
    expect(metricIds).toContain("vector-2d-order-reference-li-transversality-residual");
    expect(metricIds).toContain("vector-2d-order-reference-li-reference-order-power-residual");
    expect(metricIds).toContain("vector-2d-order-reference-li-reference-order-field-residual");
    expect(artifact.metrics.every((metric) => metric.residual <= 1e-10)).toBe(true);
    expect(artifact.warnings.join(" ")).toContain("candidate path: li-biorthogonal-source-driven");
  }, heavyExternalReferenceTestTimeoutMs);

  it("rejects references whose metadata does not match the candidate spec", () => {
    const reference = {
      ...referenceFromCandidate(spec),
      periodXM: spec.leftExterior.periodXM * 1.01
    };

    expect(() => createVectorRcwa2dExternalOrderReferenceComparison({
      id: "bad-vector-2d-reference",
      label: "Bad vector 2D reference",
      spec,
      reference
    })).toThrow(/periodXM/);
  });

  it("rejects references whose layer geometry does not match the candidate spec", () => {
    const base = referenceFromCandidate(spec);
    const reference = {
      ...base,
      layers: [{
        ...base.layers[0]!,
        fillFactorX: 0.5
      }, base.layers[1]!]
    };

    expect(() => createVectorRcwa2dExternalOrderReferenceComparison({
      id: "bad-vector-2d-layer-reference",
      label: "Bad vector 2D layer reference",
      spec,
      reference
    })).toThrow(/layers\[0\]\.fillFactorX/);
  });

  it("does not mark synthetic 2D vector order-reference fixtures as production gate evidence", () => {
    const artifact = createVectorRcwa2dExternalOrderReferenceComparison({
      id: "gate-vector-2d-reference",
      label: "Gate vector 2D reference",
      spec,
      reference: referenceWithComplexFieldsFromCandidate(spec),
      tolerance: 1e-10
    });
    const gate = createRcwaValidationGateReport({
      id: "vector-2d-gate",
      label: "Vector 2D gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa-vector-2d",
        label: "RCWA vector 2D",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "crossed-grating",
          label: "Crossed grating",
          latticeA1M: [spec.leftExterior.periodXM, 0],
          latticeA2M: [0, spec.leftExterior.periodYM],
          superstrateMaterialId: "air",
          substrateMaterialId: "air",
          layers: []
        }
      }),
      comparisonArtifacts: [artifact]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-order-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-field-reference")?.status).toBe("missing");
    expect(gate.blockers.join(" ")).toContain("binary-grating-reference");
    expect(gate.blockers.join(" ")).toContain("vector-2d-order-reference");
    expect(gate.blockers.join(" ")).toContain("vector-2d-field-reference");
    expect(gate.blockers.join(" ")).toContain("flat-layer-vs-tmm");
  });

  it("does not mark production-labeled homogeneous Li comparisons as patterned 2D external evidence", () => {
    const artifact = createVectorRcwa2dExternalOrderReferenceComparison({
      id: "gate-vector-2d-li-reference",
      label: "Gate vector 2D Li reference",
      candidateKind: "li-biorthogonal-source-driven",
      spec: liSpec,
      reference: productionLikeReferenceWithComplexFieldsFromCandidate(spec),
      tolerance: 1e-10
    });
    const gate = createRcwaValidationGateReport({
      id: "vector-2d-li-gate",
      label: "Vector 2D Li gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa-vector-2d",
        label: "RCWA vector 2D",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "crossed-grating",
          label: "Crossed grating",
          latticeA1M: [spec.leftExterior.periodXM, 0],
          latticeA2M: [0, spec.leftExterior.periodYM],
          superstrateMaterialId: "air",
          substrateMaterialId: "air",
          layers: []
        }
      }),
      comparisonArtifacts: [artifact]
    });

    expect(artifact.warnings.join(" ")).toContain("candidate path: li-biorthogonal-source-driven");
    expect(artifact.warnings.join(" ")).toContain("candidate stack kind: homogeneous-self-stack");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-order-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-field-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-order-reference")?.status).toBe("missing");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-field-reference")?.status).toBe("missing");
  }, heavyExternalReferenceTestTimeoutMs);

  it("does not mark mislabeled direct comparisons as Li-specific external evidence", () => {
    const artifact = createVectorRcwa2dExternalOrderReferenceComparison({
      id: "gate-vector-2d-mislabeled-li-reference",
      label: "Gate vector 2D Li biorthogonal source-driven direct reference",
      spec: patternedSpec,
      reference: productionLikeReferenceWithComplexFieldsFromCandidate(patternedSpec),
      tolerance: 1e-6
    });
    const gate = createRcwaValidationGateReport({
      id: "vector-2d-mislabeled-li-gate",
      label: "Vector 2D mislabeled Li gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa-vector-2d-patterned",
        label: "RCWA vector 2D patterned",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "crossed-grating",
          label: "Crossed grating",
          latticeA1M: [patternedSpec.leftExterior.periodXM, 0],
          latticeA2M: [0, patternedSpec.leftExterior.periodYM],
          superstrateMaterialId: "air",
          substrateMaterialId: "air",
          layers: []
        }
      }),
      comparisonArtifacts: [artifact]
    });

    expect(artifact.warnings.join(" ")).toContain("candidate path: direct-source-driven");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-source-driven-order-fields-diagnostic.v0");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-order-reference")?.evidence[0]?.artifactId).toBe("gate-vector-2d-mislabeled-li-reference");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-field-reference")?.evidence[0]?.artifactId).toBe("gate-vector-2d-mislabeled-li-reference");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-order-reference")?.evidence).toHaveLength(0);
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-field-reference")?.evidence).toHaveLength(0);
  }, heavyExternalReferenceTestTimeoutMs);

  it("classifies production-labeled patterned Li comparisons as external evidence but fails closed on the patterned blocker", () => {
    const artifact = createVectorRcwa2dExternalOrderReferenceComparison({
      id: "gate-vector-2d-patterned-li-reference",
      label: "Gate vector 2D patterned Li reference",
      candidateKind: "li-biorthogonal-source-driven",
      spec: patternedLiSpec,
      reference: productionLikeReferenceWithComplexFieldsFromCandidate(patternedSpec),
      tolerance: 1e-6
    });
    const gate = createRcwaValidationGateReport({
      id: "vector-2d-patterned-li-gate",
      label: "Vector 2D patterned Li gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa-vector-2d-patterned",
        label: "RCWA vector 2D patterned",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "crossed-grating",
          label: "Crossed grating",
          latticeA1M: [patternedSpec.leftExterior.periodXM, 0],
          latticeA2M: [0, patternedSpec.leftExterior.periodYM],
          superstrateMaterialId: "air",
          substrateMaterialId: "air",
          layers: []
        }
      }),
      comparisonArtifacts: [artifact]
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.warnings.join(" ")).toContain("candidate stack kind: patterned-or-truncated-stack");
    expect(artifact.metrics.map((metric) => metric.observableId)).toContain("vector-2d-order-reference-patterned-production-blocker");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-order-reference")?.evidence[0]?.artifactId).toBe("gate-vector-2d-patterned-li-reference");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-field-reference")?.evidence[0]?.artifactId).toBe("gate-vector-2d-patterned-li-reference");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-order-reference")?.evidence[0]?.artifactId).toBe("gate-vector-2d-patterned-li-reference");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-li-field-reference")?.evidence[0]?.artifactId).toBe("gate-vector-2d-patterned-li-reference");
    expect(gate.blockers.join(" ")).toContain("validation artifact failed");
  }, heavyExternalReferenceTestTimeoutMs);
});

function referenceFromCandidate(candidateSpec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec): VectorRcwa2dExternalOrderReference {
  const candidate = diagnoseVectorRcwa2dSourceDrivenOrderFields(candidateSpec);
  return {
    schema: "emmicro.maxwell.rcwa.externalVector2dOrderReference.v1",
    id: "synthetic-2d-s4-style-reference",
    label: "Synthetic 2D S4-style unit-test reference",
    source: {
      kind: "s4",
      label: "Unit test fixture shaped like an imported 2D S4 order table",
      runId: "unit-test-2d",
      notes: ["This fixture exercises the 2D import path; it is not production external evidence."]
    },
    wavelengthM: candidateSpec.leftExterior.wavelengthM,
    periodXM: candidateSpec.leftExterior.periodXM,
    periodYM: candidateSpec.leftExterior.periodYM,
    thetaRad: candidateSpec.leftExterior.thetaRad,
    phiRad: candidateSpec.leftExterior.phiRad,
    harmonicCountX: candidateSpec.leftExterior.harmonicCountX,
    harmonicCountY: candidateSpec.leftExterior.harmonicCountY ?? candidateSpec.leftExterior.harmonicCountX,
    incidentJones: candidateSpec.incidentJones,
    leftExterior: referenceMediumFrom(candidateSpec.leftExterior),
    layers: candidateSpec.layers.map(referenceMediumFrom),
    rightExterior: referenceMediumFrom(candidateSpec.rightExterior),
    observables: {
      reflectance: candidate.totals.reflectedPower,
      transmittance: candidate.totals.transmittedPower,
      absorbance: Math.max(0, candidate.totals.rawAbsorbance)
    },
    orders: candidate.reflectedOrders.map((reflectedOrder) => {
      const transmittedOrder = candidate.transmittedOrders.find((order) => order.m === reflectedOrder.m && order.n === reflectedOrder.n)!;
      return {
        m: reflectedOrder.m,
        n: reflectedOrder.n,
        reflectedPower: reflectedOrder.powerFraction,
        transmittedPower: transmittedOrder.powerFraction
      };
    }),
    tolerance: 1e-10,
    referenceHash: ""
  };
}

function referenceMediumFrom(medium: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec["leftExterior"]) {
  return {
    id: medium.id,
    thicknessM: medium.thicknessM,
    superstrateMaterialId: medium.superstrate.id,
    inclusionMaterialId: medium.inclusionMaterial.id,
    backgroundMaterialId: medium.backgroundMaterial.id,
    fillFactorX: medium.fillFactorX,
    fillFactorY: medium.fillFactorY
  };
}

function referenceWithComplexFieldsFromCandidate(candidateSpec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec): VectorRcwa2dExternalOrderReference {
  const candidate = diagnoseVectorRcwa2dSourceDrivenOrderFields(candidateSpec);
  const reference = referenceFromCandidate(candidateSpec);
  return {
    ...reference,
    id: "synthetic-2d-complex-field-reference",
    label: "Synthetic 2D complex-field unit-test reference",
    orders: reference.orders?.map((order) => {
      if (order.m !== 0 || order.n !== 0) return order;
      const reflectedOrder = candidate.reflectedOrders.find((candidateOrder) => candidateOrder.m === order.m && candidateOrder.n === order.n);
      const transmittedOrder = candidate.transmittedOrders.find((candidateOrder) => candidateOrder.m === order.m && candidateOrder.n === order.n);
      if (!reflectedOrder || !transmittedOrder) throw new Error("zero-order candidate fields missing");
      return {
        ...order,
        reflectedElectricField: reflectedOrder.electricField,
        reflectedMagneticField: reflectedOrder.magneticField,
        transmittedElectricField: transmittedOrder.electricField,
        transmittedMagneticField: transmittedOrder.magneticField
      };
    }),
    referenceHash: ""
  };
}

function productionLikeReferenceWithComplexFieldsFromCandidate(candidateSpec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec): VectorRcwa2dExternalOrderReference {
  return {
    ...referenceWithAllComplexFieldsFromCandidate(candidateSpec),
    id: "published-2d-li-field-reference",
    label: "Published 2D Li source-driven field reference",
    source: {
      kind: "published-reference",
      label: "Published 2D crossed-grating order and field table",
      citation: "Published 2D crossed-grating complex order-field table"
    },
    referenceHash: "published-2d-li-field-reference-hash"
  };
}

function referenceWithAllComplexFieldsFromCandidate(candidateSpec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec): VectorRcwa2dExternalOrderReference {
  const candidate = diagnoseVectorRcwa2dSourceDrivenOrderFields(candidateSpec);
  const reference = referenceFromCandidate(candidateSpec);
  return {
    ...reference,
    orders: reference.orders?.map((order) => {
      const reflectedOrder = candidate.reflectedOrders.find((candidateOrder) => candidateOrder.m === order.m && candidateOrder.n === order.n);
      const transmittedOrder = candidate.transmittedOrders.find((candidateOrder) => candidateOrder.m === order.m && candidateOrder.n === order.n);
      if (!reflectedOrder || !transmittedOrder) throw new Error(`candidate fields missing for order (${order.m}, ${order.n})`);
      return {
        ...order,
        reflectedElectricField: reflectedOrder.electricField,
        reflectedMagneticField: reflectedOrder.magneticField,
        transmittedElectricField: transmittedOrder.electricField,
        transmittedMagneticField: transmittedOrder.magneticField
      };
    }),
    referenceHash: ""
  };
}
