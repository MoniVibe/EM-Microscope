import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { runRigorousRcwa1dStackHarmonicConvergence } from "./rigorousRcwa1dStackConvergence";

describe("rigorous 1D RCWA stack harmonic convergence", () => {
  it("emits convergence evidence for a spacer-separated Redheffer stack", () => {
    const convergence = runRigorousRcwa1dStackHarmonicConvergence({
      id: "stack-convergence-spacer",
      label: "Stack convergence spacer",
      harmonicCounts: [3, 5],
      tolerance: 0.5,
      spec: {
        id: "stack-convergence-spacer-base",
        label: "Stack convergence spacer base",
        wavelengthM: 550e-9,
        periodM: 1.2e-6,
        angleRad: 0,
        polarization: "TE",
        harmonicCount: 5,
        superstrate: l4MaterialSamples.air,
        substrate: l4MaterialSamples.air,
        layers: [
          { kind: "patterned-layer", id: "top", label: "Top grating", dutyCycle: 0.45, thicknessM: 90e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air },
          { kind: "homogeneous-spacer", id: "gap", label: "Air gap", material: l4MaterialSamples.air, thicknessM: 120e-9 },
          { kind: "patterned-layer", id: "bottom", label: "Bottom grating", dutyCycle: 0.55, thicknessM: 80e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air }
        ],
        tolerance: 1e-6
      }
    });

    const finalRow = convergence.report?.rows.at(-1);
    const reflectedZero = convergence.report?.maxDeltaByObservable.find((item) => item.observableId === "reflected-order-0");

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.stackHarmonicConvergence.v1");
    expect(convergence.status).not.toBe("fail");
    expect(convergence.report?.schema).toBe("emmicro.validation.convergenceReport.v1");
    expect(convergence.harmonicCounts).toEqual([3, 5]);
    expect(convergence.runs).toHaveLength(2);
    expect(convergence.runs.every((run) => run.stackMethod === "redheffer-star-product")).toBe(true);
    expect(convergence.runs.every((run) => run.boundaryResidual < 1e-6)).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "stack-boundary-residual")).toBe(true);
    expect(reflectedZero?.maxDelta).toBeLessThan(0.5);
  });

  it("emits direct-boundary convergence evidence for directly touching patterned layers", () => {
    const convergence = runRigorousRcwa1dStackHarmonicConvergence({
      id: "stack-convergence-adjacent",
      label: "Stack convergence adjacent",
      harmonicCounts: [3, 5],
      tolerance: 0.5,
      spec: {
        id: "stack-convergence-adjacent-base",
        label: "Stack convergence adjacent base",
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
      }
    });

    const boundaryResidual = convergence.report?.maxDeltaByObservable.find((item) => item.observableId === "stack-boundary-residual");
    const cascadeResidual = convergence.report?.maxDeltaByObservable.find((item) => item.observableId === "patterned-interface-cascade-residual");

    expect(convergence.status).toBe("warning");
    expect(convergence.report?.status).toBe("warning");
    expect(convergence.runs).toHaveLength(2);
    expect(convergence.runs.every((run) => run.stackMethod === "direct-global-boundary-solve")).toBe(true);
    expect(convergence.runs.every((run) => run.boundaryResidual < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => (run.patternedInterfaceCascadeResidual ?? 1) < 1e-8)).toBe(true);
    expect(boundaryResidual?.maxDelta).toBeLessThan(1e-8);
    expect(cascadeResidual?.maxDelta).toBeLessThan(1e-8);
    expect(convergence.report?.warnings.join(" ")).toContain("Direct global modal-boundary stack convergence");
    expect(convergence.limitations.join(" ")).toContain("directly touching patterned layers");
  });
});
