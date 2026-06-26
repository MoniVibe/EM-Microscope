import { describe, expect, it } from "vitest";
import { createRigorousRcwaHandoff } from "../rigorousRcwaHandoff";
import { createRcwaValidationGateReport } from "../rcwaValidationGate";
import { l4MaterialSamples } from "../materials";
import {
  createRigorousRcwa1dStackExternalReferenceComparison,
  parseRcwaExternalStackReference,
  type RcwaExternalStackLayerReference,
  type RcwaExternalStackReference
} from "./rigorousRcwa1dStackExternalReference";
import { runRigorousRcwa1dStack, type RigorousRcwa1dStackLayer, type RigorousRcwa1dStackSpec } from "./rigorousRcwa1dStack";

describe("rigorous 1D RCWA external stack reference comparison", () => {
  const spec: RigorousRcwa1dStackSpec = {
    id: "external-stack-reference-candidate",
    label: "External stack reference candidate",
    wavelengthM: 550e-9,
    periodM: 1.2e-6,
    angleRad: 0,
    polarization: "TE",
    harmonicCount: 5,
    superstrate: l4MaterialSamples.air,
    substrate: l4MaterialSamples.air,
    layers: [
      { kind: "patterned-layer", id: "top", label: "Top", dutyCycle: 0.45, thicknessM: 90e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air },
      { kind: "patterned-layer", id: "bottom", label: "Bottom", dutyCycle: 0.55, thicknessM: 80e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air }
    ],
    tolerance: 1e-6
  };

  it("parses and hashes imported stack reference payloads", () => {
    const reference = parseRcwaExternalStackReference(JSON.stringify(referenceFromCandidate(spec)));

    expect(reference.schema).toBe("emmicro.maxwell.rcwa.externalStackReference.v1");
    expect(reference.referenceHash).toMatch(/^[0-9a-f]+$/);
    expect(reference.layers).toHaveLength(2);
    expect(reference.orders?.some((order) => order.order === 0)).toBe(true);
  });

  it("emits a published-reference comparison artifact with stack totals and order residuals", () => {
    const artifact = createRigorousRcwa1dStackExternalReferenceComparison({
      id: "rcwa-stack-external-reference",
      label: "RCWA stack external reference",
      spec,
      reference: referenceFromCandidate(spec),
      tolerance: 1e-10
    });

    expect(artifact.referenceSolver).toBe("published-reference");
    expect(artifact.status).toBe("pass");
    expect(artifact.metrics.map((metric) => metric.observableId)).toContain("transmitted-order-0");
    expect(artifact.metrics.every((metric) => metric.residual <= 1e-10)).toBe(true);
    expect(artifact.warnings.join(" ")).toContain("External RCWA stack reference source");
  });

  it("rejects imported stack references with duplicate order entries", () => {
    const reference = referenceFromCandidate(spec);
    const duplicateOrder = reference.orders![0]!;

    expect(() => parseRcwaExternalStackReference({
      ...reference,
      orders: [duplicateOrder, { ...duplicateOrder }]
    })).toThrow(/duplicated/);
  });

  it("rejects imported stack orders outside the candidate harmonic truncation", () => {
    const reference = referenceFromCandidate(spec);

    expect(() => createRigorousRcwa1dStackExternalReferenceComparison({
      id: "out-of-basis-stack-reference",
      label: "Out-of-basis stack reference",
      spec,
      reference: {
        ...reference,
        orders: [
          ...reference.orders!,
          { order: 3, reflectedPower: 0, transmittedPower: 0 }
        ]
      }
    })).toThrow(/outside harmonic truncation/);
  });

  it("rejects imported stack references whose order powers do not sum to total observables", () => {
    const reference = referenceFromCandidate(spec);
    const firstOrder = reference.orders![0]!;

    expect(() => createRigorousRcwa1dStackExternalReferenceComparison({
      id: "inconsistent-stack-order-total-reference",
      label: "Inconsistent stack order total reference",
      spec,
      reference: {
        ...reference,
        orders: [
          { ...firstOrder, transmittedPower: Math.min(1, (firstOrder.transmittedPower ?? 0) + 0.05) },
          ...reference.orders!.slice(1)
        ]
      }
    })).toThrow(/transmitted order powers do not sum to transmittance/);
  });

  it("rejects references whose stack metadata does not match the candidate spec", () => {
    const reference = {
      ...referenceFromCandidate(spec),
      layers: [
        { ...referenceFromCandidate(spec).layers[0]!, dutyCycle: 0.5 },
        referenceFromCandidate(spec).layers[1]!
      ]
    };

    expect(() => createRigorousRcwa1dStackExternalReferenceComparison({
      id: "bad-stack-reference",
      label: "Bad stack reference",
      spec,
      reference
    })).toThrow(/dutyCycle/);
  });

  it("does not mark synthetic stack fixtures as production gate evidence", () => {
    const artifact = createRigorousRcwa1dStackExternalReferenceComparison({
      id: "gate-stack-external-reference",
      label: "Gate stack external reference",
      spec,
      reference: referenceFromCandidate(spec),
      tolerance: 1e-10
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "stack",
          label: "Stack",
          latticeA1M: [1.2e-6, 0],
          latticeA2M: [0, 1.2e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "air",
          layers: []
        }
      }),
      comparisonArtifacts: [artifact]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "binary-grating-reference")?.status).toBe("missing");
    expect(gate.blockers.join(" ")).toContain("binary-grating-reference");
  });
});

function referenceFromCandidate(spec: RigorousRcwa1dStackSpec): RcwaExternalStackReference {
  const candidate = runRigorousRcwa1dStack(spec);
  if (candidate.status !== "computed") throw new Error("expected computed stack");
  return {
    schema: "emmicro.maxwell.rcwa.externalStackReference.v1",
    id: "synthetic-stack-s4-style-reference",
    label: "Synthetic stack S4-style unit-test reference",
    source: {
      kind: "s4",
      label: "Unit test fixture shaped like an imported stack S4 order table",
      runId: "unit-test-stack",
      notes: ["This fixture exercises the stack import path; it is not production external evidence."]
    },
    wavelengthM: spec.wavelengthM,
    periodM: spec.periodM,
    angleRad: spec.angleRad,
    polarization: spec.polarization,
    harmonicCount: spec.harmonicCount,
    superstrateMaterialId: spec.superstrate.id,
    substrateMaterialId: spec.substrate.id,
    layers: spec.layers.map(layerReference),
    observables: {
      reflectance: candidate.totalReflectance,
      transmittance: candidate.totalTransmittance,
      absorbance: candidate.totalAbsorbance
    },
    orders: candidate.orders.map((order) => ({
      order: order.order,
      reflectedPower: order.reflectedPower,
      transmittedPower: order.transmittedPower
    })),
    tolerance: 1e-10,
    referenceHash: ""
  };
}

function layerReference(layer: RigorousRcwa1dStackLayer): RcwaExternalStackLayerReference {
  if (layer.kind === "homogeneous-spacer") {
    return {
      kind: layer.kind,
      id: layer.id,
      thicknessM: layer.thicknessM,
      materialId: layer.material.id
    };
  }
  return {
    kind: layer.kind,
    id: layer.id,
    dutyCycle: layer.dutyCycle,
    thicknessM: layer.thicknessM,
    gratingMaterialId: layer.gratingMaterial.id,
    backgroundMaterialId: layer.backgroundMaterial.id
  };
}
