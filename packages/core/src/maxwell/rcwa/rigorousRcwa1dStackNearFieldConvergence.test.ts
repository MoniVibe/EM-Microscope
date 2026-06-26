import { describe, expect, it } from "vitest";
import { createRigorousRcwaHandoff } from "../rigorousRcwaHandoff";
import { createRcwaValidationGateReport } from "../rcwaValidationGate";
import { l4MaterialSamples } from "../materials";
import { runRigorousRcwa1dStackNearFieldHarmonicConvergence } from "./rigorousRcwa1dStackNearFieldConvergence";
import type { RigorousRcwa1dStackSpec } from "./rigorousRcwa1dStack";

describe("rigorous 1D RCWA stack near-field harmonic convergence", () => {
  const spec: RigorousRcwa1dStackSpec = {
    id: "rcwa-stack-near-field-convergence-base",
    label: "RCWA stack near-field convergence base",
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

  it("emits per-monitor stack near-field convergence observables", () => {
    const convergence = runRigorousRcwa1dStackNearFieldHarmonicConvergence({
      id: "rcwa-stack-near-field-convergence",
      label: "RCWA stack near-field convergence",
      spec,
      harmonicCounts: [3, 5],
      monitorPlanes: [{ layerId: "bottom", zOffsetM: spec.layers[1]!.thicknessM / 2 }],
      xSampleCount: 3,
      tolerance: 10
    });
    const finalRow = convergence.report.rows.at(-1);

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.stackNearFieldHarmonicConvergence.v1");
    expect(convergence.status).not.toBe("fail");
    expect(convergence.harmonicCounts).toEqual([3, 5]);
    expect(convergence.monitorPlanes.some((plane) => plane.layerId === "bottom" && plane.zOffsetM === spec.layers[1]!.thicknessM / 2)).toBe(true);
    expect(convergence.xSampleCount).toBe(3);
    expect(convergence.runs).toHaveLength(2);
    expect(convergence.runs.every((run) => run.maxFiniteFieldResidual === 0)).toBe(true);
    expect(convergence.runs.every((run) => run.maxInterfaceResidual < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => run.stackOrderAmplitudeResidual < 1e-8)).toBe(true);
    expect(finalRow?.observables.map((observable) => observable.id)).toContain("max-electric-intensity");
    expect(finalRow?.observables.map((observable) => observable.id)).toContain("stack-near-field-interface-residual");
    expect(finalRow?.observables.map((observable) => observable.id)).toContain("stack-near-field-order-amplitude-residual");
    expect(finalRow?.observables.map((observable) => observable.id)).toContain("electric-intensity-l0-z1-x1");
    expect(finalRow?.observables.map((observable) => observable.id)).toContain("poynting-flux-z-l0-z1-x1");
    expect(convergence.report.maxDeltaByObservable.some((observable) => observable.observableId === "electric-intensity-l0-z1-x1")).toBe(true);
  });

  it("emits convergence evidence for spacer-separated Redheffer stack near-field monitors", () => {
    const spacerSpec: RigorousRcwa1dStackSpec = {
      ...spec,
      id: "rcwa-stack-near-field-spacer-convergence-base",
      label: "RCWA stack near-field spacer convergence base",
      layers: [
        { kind: "patterned-layer", id: "top", label: "Top", dutyCycle: 0.45, thicknessM: 90e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air },
        { kind: "homogeneous-spacer", id: "gap", label: "Gap", material: l4MaterialSamples.air, thicknessM: 120e-9 },
        { kind: "patterned-layer", id: "bottom", label: "Bottom", dutyCycle: 0.55, thicknessM: 80e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air }
      ]
    };
    const convergence = runRigorousRcwa1dStackNearFieldHarmonicConvergence({
      id: "rcwa-stack-near-field-spacer-convergence",
      label: "RCWA stack near-field spacer convergence",
      spec: spacerSpec,
      harmonicCounts: [3, 5],
      monitorPlanes: [{ layerId: "gap", zOffsetM: spacerSpec.layers[1]!.thicknessM / 2 }],
      xSampleCount: 3,
      tolerance: 10
    });
    const finalRow = convergence.report.rows.at(-1);

    expect(convergence.status).not.toBe("fail");
    expect(convergence.runs.every((run) => run.layerCount === 3)).toBe(true);
    expect(convergence.runs.every((run) => run.maxInterfaceResidual < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => run.stackOrderAmplitudeResidual < 1e-8)).toBe(true);
    expect(finalRow?.observables.map((observable) => observable.id)).toContain("stack-near-field-order-amplitude-residual");
  });

  it("feeds the harmonic-convergence validation gate evidence path", () => {
    const convergence = runRigorousRcwa1dStackNearFieldHarmonicConvergence({
      id: "rcwa-stack-near-field-gate-convergence",
      label: "RCWA stack near-field gate convergence",
      spec,
      harmonicCounts: [3, 5],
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
    expect(gate.benchmarkPlan.find((item) => item.id === "stack-near-field-convergence")?.status).toBe("available");
  });
});
