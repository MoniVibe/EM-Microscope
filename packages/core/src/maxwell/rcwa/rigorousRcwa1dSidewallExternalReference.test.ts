import { describe, expect, it } from "vitest";
import { createRigorousRcwaHandoff } from "../rigorousRcwaHandoff";
import { createRcwaValidationGateReport } from "../rcwaValidationGate";
import { l4MaterialSamples } from "../materials";
import type { RigorousRcwa1dSpec } from "./rigorousRcwa1d";
import {
  createRigorousRcwa1dSidewallExternalReferenceComparison,
  createSidewallStackSpec,
  parseRcwaExternalSidewallReference,
  type RcwaExternalSidewallReference
} from "./rigorousRcwa1dSidewallExternalReference";
import { runRigorousRcwa1dStack } from "./rigorousRcwa1dStack";

describe("rigorous 1D RCWA external sidewall reference comparison", () => {
  const spec: RigorousRcwa1dSpec = {
    id: "external-sidewall-reference-candidate",
    label: "External sidewall reference candidate",
    wavelengthM: 550e-9,
    periodM: 1.2e-6,
    dutyCycle: 0.5,
    thicknessM: 160e-9,
    angleRad: 0,
    polarization: "TE",
    harmonicCount: 5,
    superstrate: l4MaterialSamples.air,
    gratingMaterial: l4MaterialSamples.sio2,
    backgroundMaterial: l4MaterialSamples.air,
    substrate: l4MaterialSamples.air,
    tolerance: 1e-6
  };

  it("parses and hashes imported sidewall reference payloads", () => {
    const reference = parseRcwaExternalSidewallReference(JSON.stringify(referenceFromCandidate(spec)));

    expect(reference.schema).toBe("emmicro.maxwell.rcwa.externalSidewallReference.v1");
    expect(reference.referenceHash).toMatch(/^[0-9a-f]+$/);
    expect(reference.topDutyCycle).toBe(0.4);
    expect(reference.bottomDutyCycle).toBe(0.6);
    expect(reference.sliceCount).toBe(4);
    expect(reference.orders?.some((order) => order.order === 0)).toBe(true);
  });

  it("emits a published-reference comparison artifact with sidewall totals and order residuals", () => {
    const artifact = createRigorousRcwa1dSidewallExternalReferenceComparison({
      id: "rcwa-sidewall-external-reference",
      label: "RCWA sidewall external reference",
      spec,
      reference: referenceFromCandidate(spec),
      tolerance: 1e-10
    });

    expect(artifact.referenceSolver).toBe("published-reference");
    expect(artifact.status).toBe("pass");
    expect(artifact.metrics.map((metric) => metric.observableId)).toContain("transmitted-order-0");
    expect(artifact.metrics.every((metric) => metric.residual <= 1e-10)).toBe(true);
    expect(artifact.warnings.join(" ")).toContain("External RCWA sidewall reference source");
  });

  it("rejects imported sidewall references with duplicate order entries", () => {
    const reference = referenceFromCandidate(spec);
    const duplicateOrder = reference.orders![0]!;

    expect(() => parseRcwaExternalSidewallReference({
      ...reference,
      orders: [duplicateOrder, { ...duplicateOrder }]
    })).toThrow(/duplicated/);
  });

  it("rejects imported sidewall orders outside the candidate harmonic truncation", () => {
    const reference = referenceFromCandidate(spec);

    expect(() => createRigorousRcwa1dSidewallExternalReferenceComparison({
      id: "out-of-basis-sidewall-reference",
      label: "Out-of-basis sidewall reference",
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

  it("rejects imported sidewall references whose order powers do not sum to total observables", () => {
    const reference = referenceFromCandidate(spec);
    const firstOrder = reference.orders![0]!;

    expect(() => createRigorousRcwa1dSidewallExternalReferenceComparison({
      id: "inconsistent-sidewall-order-total-reference",
      label: "Inconsistent sidewall order total reference",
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

  it("rejects references whose fabrication metadata does not match the candidate spec", () => {
    const reference = {
      ...referenceFromCandidate(spec),
      gratingMaterialId: "wrong-material"
    };

    expect(() => createRigorousRcwa1dSidewallExternalReferenceComparison({
      id: "bad-sidewall-reference",
      label: "Bad sidewall reference",
      spec,
      reference
    })).toThrow(/gratingMaterialId/);
  });

  it("does not mark synthetic sidewall fixtures as production gate evidence", () => {
    const artifact = createRigorousRcwa1dSidewallExternalReferenceComparison({
      id: "gate-sidewall-external-reference",
      label: "Gate sidewall external reference",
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
          id: "sidewall",
          label: "Sidewall",
          latticeA1M: [1.2e-6, 0],
          latticeA2M: [0, 1.2e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "air",
          layers: []
        }
      }),
      comparisonArtifacts: [artifact]
    });

    expect(gate.benchmarkPlan.find((item) => item.id === "sidewall-zslice-reference")?.status).toBe("missing");
    expect(gate.blockers.join(" ")).toContain("sidewall-zslice-reference");
  });
});

function referenceFromCandidate(
  spec: RigorousRcwa1dSpec,
  topDutyCycle = 0.4,
  bottomDutyCycle = 0.6,
  sliceCount = 4
): RcwaExternalSidewallReference {
  const referenceShell: RcwaExternalSidewallReference = {
    schema: "emmicro.maxwell.rcwa.externalSidewallReference.v1",
    id: "synthetic-sidewall-s4-style-reference",
    label: "Synthetic sidewall S4-style unit-test reference",
    source: {
      kind: "s4",
      label: "Unit test fixture shaped like an imported sidewall S4 order table",
      runId: "unit-test-sidewall",
      notes: ["This fixture exercises the sidewall import path; it is not production external evidence."]
    },
    wavelengthM: spec.wavelengthM,
    periodM: spec.periodM,
    angleRad: spec.angleRad,
    polarization: spec.polarization,
    harmonicCount: spec.harmonicCount,
    superstrateMaterialId: spec.superstrate.id,
    substrateMaterialId: spec.substrate.id,
    gratingMaterialId: spec.gratingMaterial.id,
    backgroundMaterialId: spec.backgroundMaterial.id,
    thicknessM: spec.thicknessM,
    topDutyCycle,
    bottomDutyCycle,
    sliceCount,
    observables: {
      reflectance: 0,
      transmittance: 0,
      absorbance: 0
    },
    orders: [],
    tolerance: 1e-10,
    referenceHash: ""
  };
  const candidate = runRigorousRcwa1dStack(createSidewallStackSpec(spec, referenceShell));
  if (candidate.status !== "computed") throw new Error("expected computed sidewall stack");
  return {
    ...referenceShell,
    observables: {
      reflectance: candidate.totalReflectance,
      transmittance: candidate.totalTransmittance,
      absorbance: candidate.totalAbsorbance
    },
    orders: candidate.orders.map((order) => ({
      order: order.order,
      reflectedPower: order.reflectedPower,
      transmittedPower: order.transmittedPower
    }))
  };
}
