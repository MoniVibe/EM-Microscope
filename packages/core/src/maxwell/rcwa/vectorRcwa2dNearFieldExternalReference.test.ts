import { describe, expect, it } from "vitest";
import { complex } from "../complex";
import { l4MaterialSamples } from "../materials";
import { createRcwaValidationGateReport } from "../rcwaValidationGate";
import { createRigorousRcwaHandoff } from "../rigorousRcwaHandoff";
import {
  createVectorRcwa2dExternalNearFieldReferenceComparison,
  parseVectorRcwa2dExternalNearFieldReference,
  type VectorRcwa2dExternalNearFieldReference
} from "./vectorRcwa2dNearFieldExternalReference";
import {
  diagnoseVectorRcwa2dNearField,
  type VectorRcwa2dNearFieldInput
} from "./vectorRcwa2dNearField";

const homogeneousExterior = {
  id: "vector-2d-near-field-reference-exterior",
  label: "Vector 2D near-field reference exterior",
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

const spec: VectorRcwa2dNearFieldInput["spec"] = {
  id: "vector-2d-near-field-reference-candidate",
  label: "Vector 2D near-field reference candidate",
  leftExterior: homogeneousExterior,
  layers: [
    {
      ...homogeneousExterior,
      id: "vector-2d-near-field-reference-layer-a",
      label: "Vector 2D near-field reference layer A",
      thicknessM: 80e-9
    },
    {
      ...homogeneousExterior,
      id: "vector-2d-near-field-reference-layer-b",
      label: "Vector 2D near-field reference layer B",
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

const patternedExterior = {
  ...homogeneousExterior,
  id: "vector-2d-near-field-reference-patterned-exterior",
  label: "Vector 2D near-field reference patterned exterior",
  harmonicCountX: 1,
  harmonicCountY: 1,
  thetaRad: 0.08,
  phiRad: 0.3,
  tolerance: 1e-6,
  admittanceTolerance: 1e-6,
  eigensolverTolerance: 1e-8,
  maxIterations: 1000
};

const patternedSpec: VectorRcwa2dNearFieldInput["spec"] = {
  ...spec,
  id: "vector-2d-near-field-reference-patterned-candidate",
  label: "Vector 2D near-field reference patterned candidate",
  leftExterior: patternedExterior,
  layers: [{
    ...patternedExterior,
    id: "vector-2d-near-field-reference-patterned-layer",
    label: "Vector 2D near-field reference patterned layer",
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

describe("2D vector RCWA external near-field reference comparison", () => {
  it("parses and hashes imported near-field monitor payloads", () => {
    const reference = parseVectorRcwa2dExternalNearFieldReference(JSON.stringify(referenceFromCandidate(spec)));

    expect(reference.schema).toBe("emmicro.maxwell.rcwa.externalVector2dNearFieldReference.v1");
    expect(reference.referenceHash).toMatch(/^[0-9a-f]+$/);
    expect(reference.samples.length).toBeGreaterThan(0);
  });

  it("emits a published-reference artifact with sample-level complex E/H and flux residuals", () => {
    const artifact = createVectorRcwa2dExternalNearFieldReferenceComparison({
      id: "vector-2d-near-field-reference",
      label: "Vector 2D near-field reference",
      spec,
      reference: referenceFromCandidate(spec),
      tolerance: 1e-10
    });
    const metricIds = artifact.metrics.map((metric) => metric.observableId);
    const aggregateFieldMetrics = artifact.metrics.filter((metric) => /-field$/.test(metric.observableId));
    const componentFieldMetrics = artifact.metrics.filter((metric) => /-(electric|magnetic)-field-[xyz]-(re|im)$/.test(metric.observableId));

    expect(artifact.referenceSolver).toBe("published-reference");
    expect(artifact.status).toBe("pass");
    expect(metricIds).toContain("vector-2d-near-field-reference-sample-0-electric-field");
    expect(metricIds).toContain("vector-2d-near-field-reference-sample-0-magnetic-field");
    expect(metricIds).toContain("vector-2d-near-field-reference-sample-0-electric-field-x-re");
    expect(metricIds).toContain("vector-2d-near-field-reference-sample-0-magnetic-field-y-re");
    expect(metricIds).toContain("vector-2d-near-field-reference-sample-0-poynting-flux-z");
    expect(metricIds).toContain("vector-2d-near-field-reference-sample-0-electric-intensity");
    expect(metricIds).toContain("vector-2d-near-field-reference-electric-transversality-residual");
    expect(metricIds).toContain("vector-2d-near-field-reference-magnetic-transversality-residual");
    expect(metricIds).toContain("vector-2d-near-field-reference-finite-field-residual");
    expect(metricIds).toContain("vector-2d-near-field-reference-flux-consistency-residual");
    expect(metricIds).toContain("vector-2d-near-field-reference-output-order-field-residual");
    expect(aggregateFieldMetrics.length).toBeGreaterThan(0);
    expect(componentFieldMetrics.length).toBe(aggregateFieldMetrics.length * 6);
    expect(artifact.metrics.every((metric) => metric.residual <= 1e-10)).toBe(true);
    expect(artifact.warnings.join(" ")).toContain("External 2D vector near-field reference source");
  });

  it("rejects near-field references whose metadata does not match the candidate spec", () => {
    const reference = {
      ...referenceFromCandidate(spec),
      totalThicknessM: 200e-9
    };

    expect(() => createVectorRcwa2dExternalNearFieldReferenceComparison({
      id: "bad-vector-2d-near-field-reference",
      label: "Bad vector 2D near-field reference",
      spec,
      reference
    })).toThrow(/totalThicknessM/);
  });

  it("rejects near-field references whose layer signature does not match the candidate spec", () => {
    const base = referenceFromCandidate(spec);
    const reference = {
      ...base,
      layers: [{
        ...base.layers[0]!,
        inclusionMaterialId: l4MaterialSamples.sio2.id
      }, base.layers[1]!]
    };

    expect(() => createVectorRcwa2dExternalNearFieldReferenceComparison({
      id: "bad-vector-2d-near-field-layer-reference",
      label: "Bad vector 2D near-field layer reference",
      spec,
      reference
    })).toThrow(/layers\[0\]\.inclusionMaterialId/);
  });

  it("rejects near-field references that do not cover the full declared sample grid", () => {
    const base = referenceFromCandidate(spec);
    const reference = {
      ...base,
      samples: base.samples.slice(0, -1)
    };

    expect(() => createVectorRcwa2dExternalNearFieldReferenceComparison({
      id: "bad-vector-2d-near-field-missing-sample-reference",
      label: "Bad vector 2D near-field missing sample reference",
      spec,
      reference
    })).toThrow(/does not cover the declared candidate grid/);
  });

  it("rejects near-field references with duplicate sample coordinates", () => {
    const base = referenceFromCandidate(spec);
    const reference = {
      ...base,
      samples: [base.samples[0]!, ...base.samples.slice(1, -1), base.samples[0]!]
    };

    expect(() => createVectorRcwa2dExternalNearFieldReferenceComparison({
      id: "bad-vector-2d-near-field-duplicate-sample-reference",
      label: "Bad vector 2D near-field duplicate sample reference",
      spec,
      reference
    })).toThrow(/duplicates candidate grid sample/);
  });

  it("does not mark synthetic near-field fixtures as production gate evidence", () => {
    const artifact = createVectorRcwa2dExternalNearFieldReferenceComparison({
      id: "gate-vector-2d-near-field-reference",
      label: "Gate vector 2D near-field reference",
      spec,
      reference: referenceFromCandidate(spec),
      tolerance: 1e-10
    });
    const gate = createRcwaValidationGateReport({
      id: "vector-2d-near-field-gate",
      label: "Vector 2D near-field gate",
      handoff: vector2dHandoff(),
      comparisonArtifacts: [artifact]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-reference")?.status).toBe("missing");
    expect(gate.blockers.join(" ")).toContain("vector-2d-near-field-reference");
  });

  it("does not mark production-labeled homogeneous near-field comparisons as patterned external evidence", () => {
    const artifact = createVectorRcwa2dExternalNearFieldReferenceComparison({
      id: "gate-vector-2d-production-near-field-reference",
      label: "Gate vector 2D production near-field reference",
      spec,
      reference: productionLikeReferenceFromCandidate(spec),
      tolerance: 1e-10
    });
    const gate = createRcwaValidationGateReport({
      id: "vector-2d-production-near-field-gate",
      label: "Vector 2D production near-field gate",
      handoff: vector2dHandoff(),
      comparisonArtifacts: [artifact]
    });

    expect(artifact.warnings.join(" ")).toContain("candidate stack kind: homogeneous-self-stack");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-reference")?.status).toBe("missing");
  });

  it("classifies production-labeled patterned near-field comparisons as external evidence but fails closed on the patterned blocker", () => {
    const artifact = createVectorRcwa2dExternalNearFieldReferenceComparison({
      id: "gate-vector-2d-patterned-near-field-reference",
      label: "Gate vector 2D patterned near-field reference",
      spec: patternedSpec,
      reference: productionLikeReferenceFromCandidate(patternedSpec),
      tolerance: 1e-6
    });
    const gate = createRcwaValidationGateReport({
      id: "vector-2d-patterned-near-field-gate",
      label: "Vector 2D patterned near-field gate",
      handoff: vector2dHandoff(),
      comparisonArtifacts: [artifact]
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.warnings.join(" ")).toContain("candidate stack kind: patterned-or-truncated-stack");
    expect(artifact.metrics.map((metric) => metric.observableId)).toContain("vector-2d-near-field-reference-patterned-production-blocker");
    expect(gate.benchmarkPlan.find((item) => item.id === "vector-2d-near-field-reference")?.evidence[0]?.artifactId).toBe("gate-vector-2d-patterned-near-field-reference");
    expect(gate.blockers.join(" ")).toContain("validation artifact failed");
  });

  it("passes external near-field comparisons for TMM-backed homogeneous non-self planar stacks", () => {
    const nonSelfSpec = supportedPlanarNonSelfStackSpec();
    const artifact = createVectorRcwa2dExternalNearFieldReferenceComparison({
      id: "vector-2d-supported-nonself-near-field-reference",
      label: "Vector 2D supported non-self near-field reference",
      spec: nonSelfSpec,
      reference: productionLikeReferenceFromCandidate(nonSelfSpec),
      tolerance: 1e-10
    });
    const metricIds = artifact.metrics.map((metric) => metric.observableId);

    expect(artifact.status).toBe("pass");
    expect(metricIds).toContain("vector-2d-near-field-reference-sample-0-electric-field");
    expect(metricIds).toContain("vector-2d-near-field-reference-sample-0-magnetic-field");
    expect(metricIds).toContain("vector-2d-near-field-reference-sample-0-poynting-flux-z");
    expect(metricIds).not.toContain("vector-2d-near-field-reference-nonself-stack-production-blocker");
    expect(artifact.metrics.every((metric) => metric.residual <= 1e-10)).toBe(true);
  });

  it("fails external near-field comparisons for unsupported homogeneous non-self stacks", () => {
    const nonSelfSpec = unsupportedNonSelfStackSpec();
    const artifact = createVectorRcwa2dExternalNearFieldReferenceComparison({
      id: "vector-2d-nonself-near-field-reference",
      label: "Vector 2D non-self near-field reference",
      spec: nonSelfSpec,
      reference: productionLikeReferenceFromCandidate(nonSelfSpec),
      tolerance: 1e-10
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.observableId)).toContain("vector-2d-near-field-reference-nonself-stack-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("homogeneous non-self stacks");
  });
});

function referenceFromCandidate(candidateSpec: VectorRcwa2dNearFieldInput["spec"]): VectorRcwa2dExternalNearFieldReference {
  const candidate = diagnoseVectorRcwa2dNearField({
    id: "synthetic-vector-2d-near-field-reference-candidate",
    label: "Synthetic vector 2D near-field reference candidate",
    spec: candidateSpec,
    xSampleCount: 1,
    ySampleCount: 1,
    tolerance: 1e-10
  });
  return {
    schema: "emmicro.maxwell.rcwa.externalVector2dNearFieldReference.v1",
    id: "synthetic-2d-near-field-reference",
    label: "Synthetic 2D near-field unit-test reference",
    source: {
      kind: "s4",
      label: "Unit test fixture shaped like imported 2D near-field monitor samples",
      runId: "unit-test-2d-near-field",
      notes: ["This fixture exercises the 2D near-field import path; it is not production external evidence."]
    },
    wavelengthM: candidateSpec.leftExterior.wavelengthM,
    periodXM: candidateSpec.leftExterior.periodXM,
    periodYM: candidateSpec.leftExterior.periodYM,
    thetaRad: candidateSpec.leftExterior.thetaRad,
    phiRad: candidateSpec.leftExterior.phiRad,
    harmonicCountX: candidateSpec.leftExterior.harmonicCountX,
    harmonicCountY: candidateSpec.leftExterior.harmonicCountY ?? candidateSpec.leftExterior.harmonicCountX,
    totalThicknessM: candidate.totalThicknessM,
    incidentJones: candidateSpec.incidentJones,
    leftExterior: referenceMediumFrom(candidateSpec.leftExterior),
    layers: candidateSpec.layers.map(referenceMediumFrom),
    rightExterior: referenceMediumFrom(candidateSpec.rightExterior),
    zSamplesM: candidate.zSamplesM,
    xSampleCount: candidate.xSampleCount,
    ySampleCount: candidate.ySampleCount,
    samples: candidate.planes.flatMap((plane) => plane.spatialSamples.map((sample) => ({
      xM: sample.xM,
      yM: sample.yM,
      zM: sample.zM,
      electricField: sample.electricField,
      magneticField: sample.magneticField,
      poyntingFluxZ: sample.poyntingFluxZ,
      electricIntensity: sample.electricField.reduce((sum, value) => sum + value.re * value.re + value.im * value.im, 0),
      magneticIntensity: sample.magneticField.reduce((sum, value) => sum + value.re * value.re + value.im * value.im, 0)
    }))),
    tolerance: 1e-10,
    referenceHash: ""
  };
}

function referenceMediumFrom(medium: VectorRcwa2dNearFieldInput["spec"]["leftExterior"]) {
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

function productionLikeReferenceFromCandidate(candidateSpec: VectorRcwa2dNearFieldInput["spec"]): VectorRcwa2dExternalNearFieldReference {
  return {
    ...referenceFromCandidate(candidateSpec),
    id: "published-2d-near-field-reference",
    label: "Published 2D near-field reference",
    source: {
      kind: "published-reference",
      label: "Published 2D crossed-grating near-field monitor table",
      citation: "Published 2D crossed-grating near-field monitor table"
    },
    referenceHash: "published-2d-near-field-reference-hash"
  };
}

function vector2dHandoff() {
  return createRigorousRcwaHandoff({
    id: "rcwa-vector-2d-near-field",
    label: "RCWA vector 2D near field",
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
  });
}

function supportedPlanarNonSelfStackSpec(): VectorRcwa2dNearFieldInput["spec"] {
  const airExterior = {
    ...homogeneousExterior,
    id: "vector-2d-near-field-reference-air-exterior",
    label: "Vector 2D near-field reference air exterior",
    superstrate: l4MaterialSamples.air,
    inclusionMaterial: l4MaterialSamples.air,
    backgroundMaterial: l4MaterialSamples.air,
    fillFactorX: 1,
    fillFactorY: 1
  };
  return {
    ...spec,
    id: "vector-2d-near-field-reference-planar-nonself-candidate",
    label: "Vector 2D near-field reference planar non-self candidate",
    leftExterior: airExterior,
    layers: [{
      ...spec.layers[0]!,
      id: "vector-2d-near-field-reference-sio2-film",
      label: "Vector 2D near-field reference SiO2 film",
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.sio2,
      fillFactorX: 1,
      fillFactorY: 1
    }],
    rightExterior: airExterior,
    sourceDrivenOrderFieldTolerance: 1e-8
  };
}

function unsupportedNonSelfStackSpec(): VectorRcwa2dNearFieldInput["spec"] {
  return {
    ...spec,
    id: "vector-2d-near-field-reference-nonself-candidate",
    label: "Vector 2D near-field reference non-self candidate",
    layers: [{
      ...spec.layers[0]!,
      id: "vector-2d-near-field-reference-nonself-layer",
      label: "Vector 2D near-field reference non-self layer",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.sio2,
      fillFactorX: 1,
      fillFactorY: 1
    }]
  };
}
