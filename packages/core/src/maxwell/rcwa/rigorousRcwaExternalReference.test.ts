import { describe, expect, it } from "vitest";
import { createRigorousRcwaHandoff } from "../rigorousRcwaHandoff";
import { createRcwaValidationGateReport } from "../rcwaValidationGate";
import { l4MaterialSamples } from "../materials";
import {
  createRigorousRcwa1dExternalBinaryGratingComparison,
  parseRcwaExternalBinaryGratingReference,
  type RcwaExternalBinaryGratingReference
} from "./rigorousRcwaExternalReference";
import { runRigorousRcwa1d, type RigorousRcwa1dSpec } from "./rigorousRcwa1d";

describe("rigorous 1D RCWA external binary-grating reference comparison", () => {
  const spec: RigorousRcwa1dSpec = {
    id: "external-reference-candidate",
    label: "External reference candidate",
    wavelengthM: 550e-9,
    periodM: 1.2e-6,
    dutyCycle: 0.5,
    thicknessM: 150e-9,
    angleRad: 0,
    polarization: "TE",
    harmonicCount: 5,
    superstrate: l4MaterialSamples.air,
    gratingMaterial: l4MaterialSamples.sio2,
    backgroundMaterial: l4MaterialSamples.air,
    substrate: l4MaterialSamples.air,
    tolerance: 1e-6
  };

  it("parses and hashes imported reference payloads", () => {
    const reference = parseRcwaExternalBinaryGratingReference(JSON.stringify(referenceFromCandidate(spec)));

    expect(reference.schema).toBe("emmicro.maxwell.rcwa.externalBinaryGratingReference.v1");
    expect(reference.referenceHash).toMatch(/^[0-9a-f]+$/);
    expect(reference.orders?.some((order) => order.order === 1)).toBe(true);
  });

  it("emits a published-reference comparison artifact with total and order residuals", () => {
    const artifact = createRigorousRcwa1dExternalBinaryGratingComparison({
      id: "rcwa-external-reference",
      label: "RCWA external reference",
      spec,
      reference: referenceFromCandidate(spec),
      tolerance: 1e-10
    });

    expect(artifact.referenceSolver).toBe("published-reference");
    expect(artifact.status).toBe("pass");
    expect(artifact.metrics.map((metric) => metric.observableId)).toContain("reflected-order-1");
    expect(artifact.metrics.every((metric) => metric.residual <= 1e-10)).toBe(true);
    expect(artifact.warnings.join(" ")).toContain("External RCWA reference source");
  });

  it("rejects imported binary-grating references with duplicate order entries", () => {
    const reference = referenceFromCandidate(spec);
    const duplicateOrder = reference.orders![0]!;

    expect(() => parseRcwaExternalBinaryGratingReference({
      ...reference,
      orders: [duplicateOrder, { ...duplicateOrder }]
    })).toThrow(/duplicated/);
  });

  it("rejects imported binary-grating orders outside the candidate harmonic truncation", () => {
    const reference = {
      ...referenceFromCandidate(spec),
      orders: [
        ...referenceFromCandidate(spec).orders!,
        { order: 3, reflectedPower: 0, transmittedPower: 0 }
      ]
    };

    expect(() => createRigorousRcwa1dExternalBinaryGratingComparison({
      id: "out-of-basis-reference",
      label: "Out-of-basis reference",
      spec,
      reference
    })).toThrow(/outside harmonic truncation/);
  });

  it("rejects imported binary-grating references whose order powers do not sum to total observables", () => {
    const reference = referenceFromCandidate(spec);
    const firstOrder = reference.orders![0]!;

    expect(() => createRigorousRcwa1dExternalBinaryGratingComparison({
      id: "inconsistent-order-total-reference",
      label: "Inconsistent order total reference",
      spec,
      reference: {
        ...reference,
        orders: [
          { ...firstOrder, reflectedPower: Math.min(1, (firstOrder.reflectedPower ?? 0) + 0.05) },
          ...reference.orders!.slice(1)
        ]
      }
    })).toThrow(/reflected order powers do not sum to reflectance/);
  });

  it("tags nontrivial lossy TM external references for the dedicated validation gate", () => {
    const lossyTmSpec: RigorousRcwa1dSpec = {
      ...spec,
      id: "external-lossy-tm-reference-candidate",
      label: "External lossy TM reference candidate",
      dutyCycle: 0.45,
      thicknessM: 80e-9,
      polarization: "TM",
      gratingMaterial: l4MaterialSamples.chromiumLossy
    };
    const reference: RcwaExternalBinaryGratingReference = {
      ...referenceFromCandidate(lossyTmSpec),
      id: "published-lossy-tm-reference",
      label: "Published lossy TM reference",
      source: {
        kind: "published-reference",
        label: "Published lossy TM order table",
        citation: "Published lossy TM order table"
      },
      referenceHash: "published-lossy-tm-hash"
    };
    const artifact = createRigorousRcwa1dExternalBinaryGratingComparison({
      id: "rcwa-lossy-tm-external-reference",
      label: "RCWA lossy TM external reference",
      spec: lossyTmSpec,
      reference,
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
          id: "grating",
          label: "Grating",
          latticeA1M: [1.2e-6, 0],
          latticeA2M: [0, 1.2e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "air",
          layers: []
        }
      }),
      comparisonArtifacts: [artifact]
    });

    expect(artifact.warnings.join(" ")).toContain("External RCWA lossy TM grating reference");
    expect(gate.benchmarkPlan.find((item) => item.id === "binary-grating-reference")?.status).toBe("available");
    expect(gate.benchmarkPlan.find((item) => item.id === "lossy-tm-grating-reference")?.status).toBe("available");
  });

  it("rejects references whose metadata does not match the candidate spec", () => {
    const reference = {
      ...referenceFromCandidate(spec),
      polarization: "TM" as const
    };

    expect(() => createRigorousRcwa1dExternalBinaryGratingComparison({
      id: "bad-reference",
      label: "Bad reference",
      spec,
      reference
    })).toThrow(/polarization/);
  });

  it("does not mark synthetic binary-grating fixtures as production gate evidence", () => {
    const artifact = createRigorousRcwa1dExternalBinaryGratingComparison({
      id: "gate-external-reference",
      label: "Gate external reference",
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
          id: "grating",
          label: "Grating",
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
    expect(gate.blockers.join(" ")).toContain("flat-layer-vs-tmm");
    expect(gate.blockers.join(" ")).toContain("binary-grating-reference");
  });
});

function referenceFromCandidate(spec: RigorousRcwa1dSpec): RcwaExternalBinaryGratingReference {
  const candidate = runRigorousRcwa1d(spec);
  return {
    schema: "emmicro.maxwell.rcwa.externalBinaryGratingReference.v1",
    id: "synthetic-s4-style-reference",
    label: "Synthetic S4-style unit-test reference",
    source: {
      kind: "s4",
      label: "Unit test fixture shaped like an imported S4 order table",
      runId: "unit-test",
      notes: ["This fixture exercises the import path; it is not production external evidence."]
    },
    wavelengthM: spec.wavelengthM,
    periodM: spec.periodM,
    dutyCycle: spec.dutyCycle,
    thicknessM: spec.thicknessM,
    angleRad: spec.angleRad,
    polarization: spec.polarization,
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
