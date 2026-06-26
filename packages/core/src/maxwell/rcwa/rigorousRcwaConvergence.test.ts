import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { runRigorousRcwa1dHarmonicConvergence } from "./rigorousRcwaConvergence";

describe("rigorous 1D RCWA harmonic convergence", () => {
  it("emits a passing convergence report for a homogeneous planar limit", () => {
    const report = runRigorousRcwa1dHarmonicConvergence({
      id: "rcwa-planar-convergence",
      label: "RCWA planar convergence",
      harmonicCounts: [3, 5, 7],
      tolerance: 1e-8,
      spec: {
        id: "rcwa-planar-convergence-base",
        label: "RCWA planar convergence base",
        wavelengthM: 550e-9,
        periodM: 1.2e-6,
        dutyCycle: 1,
        thicknessM: 120e-9,
        angleRad: 0.1,
        polarization: "TE",
        harmonicCount: 7,
        superstrate: l4MaterialSamples.air,
        gratingMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        substrate: l4MaterialSamples.bk7,
        tolerance: 1e-9
      }
    });

    expect(report.schema).toBe("emmicro.maxwell.rcwa.harmonicConvergence.v1");
    expect(report.status).toBe("pass");
    expect(report.report.schema).toBe("emmicro.validation.convergenceReport.v1");
    expect(report.report.solverKind).toBe("rigorous-rcwa");
    expect(report.report.rows).toHaveLength(3);
    expect(report.report.maxDeltaByObservable.find((item) => item.observableId === "reflectance")?.maxDelta).toBeLessThan(1e-8);
    expect(report.runs.every((run) => run.planarLimitResidual !== undefined && run.planarLimitResidual < 1e-8)).toBe(true);
  });

  it("tracks diffraction-order powers across harmonic truncation for patterned gratings", () => {
    const report = runRigorousRcwa1dHarmonicConvergence({
      id: "rcwa-patterned-convergence",
      label: "RCWA patterned convergence",
      harmonicCounts: [3, 5, 7],
      tolerance: 0.5,
      spec: {
        id: "rcwa-patterned-convergence-base",
        label: "RCWA patterned convergence base",
        wavelengthM: 550e-9,
        periodM: 1.2e-6,
        dutyCycle: 0.5,
        thicknessM: 150e-9,
        angleRad: 0,
        polarization: "TE",
        harmonicCount: 7,
        superstrate: l4MaterialSamples.air,
        gratingMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        substrate: l4MaterialSamples.air,
        tolerance: 1e-6
      }
    });
    const finalRow = report.report.rows.at(-1);
    const orderPowerIds = finalRow?.observables.filter((observable) => observable.kind === "diffraction-order-power").map((observable) => observable.id) ?? [];

    expect(report.harmonicCounts).toEqual([3, 5, 7]);
    expect(report.status).not.toBe("fail");
    expect(orderPowerIds).toContain("reflected-order--1");
    expect(orderPowerIds).toContain("transmitted-order-1");
    expect(report.report.maxDeltaByObservable.some((item) => item.observableId.startsWith("transmitted-order-"))).toBe(true);
    expect(report.limitations.join(" ")).toContain("sidewall z-slice convergence");
  });
});
