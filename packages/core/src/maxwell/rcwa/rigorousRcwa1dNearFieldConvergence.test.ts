import { describe, expect, it } from "vitest";
import { createRigorousRcwaHandoff } from "../rigorousRcwaHandoff";
import { createRcwaValidationGateReport } from "../rcwaValidationGate";
import { l4MaterialSamples } from "../materials";
import { runRigorousRcwa1dNearFieldHarmonicConvergence } from "./rigorousRcwa1dNearFieldConvergence";
import type { RigorousRcwa1dSpec } from "./rigorousRcwa1d";

describe("rigorous 1D RCWA near-field harmonic convergence", () => {
  const spec: RigorousRcwa1dSpec = {
    id: "rcwa-near-field-convergence-base",
    label: "RCWA near-field convergence base",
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

  it("emits per-monitor near-field convergence observables", () => {
    const convergence = runRigorousRcwa1dNearFieldHarmonicConvergence({
      id: "rcwa-near-field-convergence",
      label: "RCWA near-field convergence",
      spec,
      harmonicCounts: [3, 5],
      zSamplesM: [spec.thicknessM / 2],
      xSampleCount: 3,
      tolerance: 10
    });
    const finalRow = convergence.report.rows.at(-1);

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.nearFieldHarmonicConvergence.v1");
    expect(convergence.status).not.toBe("fail");
    expect(convergence.harmonicCounts).toEqual([3, 5]);
    expect(convergence.zSamplesM).toEqual([0, spec.thicknessM / 2, spec.thicknessM]);
    expect(convergence.xSampleCount).toBe(3);
    expect(convergence.runs).toHaveLength(2);
    expect(convergence.runs.every((run) => run.maxFiniteFieldResidual === 0)).toBe(true);
    expect(finalRow?.observables.map((observable) => observable.id)).toContain("max-electric-intensity");
    expect(finalRow?.observables.map((observable) => observable.id)).toContain("electric-intensity-z1-x1");
    expect(finalRow?.observables.map((observable) => observable.id)).toContain("poynting-flux-z-z1-x1");
    expect(convergence.report.maxDeltaByObservable.some((observable) => observable.observableId === "electric-intensity-z1-x1")).toBe(true);
  });

  it("feeds the harmonic-convergence validation gate evidence path", () => {
    const convergence = runRigorousRcwa1dNearFieldHarmonicConvergence({
      id: "rcwa-near-field-gate-convergence",
      label: "RCWA near-field gate convergence",
      spec,
      harmonicCounts: [3, 5],
      zSamplesM: [spec.thicknessM / 2],
      xSampleCount: 3,
      tolerance: 10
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
      convergenceReports: [convergence.report]
    });

    expect(convergence.report.solverKind).toBe("rigorous-rcwa");
    expect(gate.benchmarkPlan.find((item) => item.id === "harmonic-convergence")?.status).toBe("available");
  });
});
