import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { runRigorousRcwa1dZSliceConvergence } from "./rigorousRcwaSliceConvergence";

describe("rigorous 1D RCWA z-slice convergence gate", () => {
  const baseSpec = {
    id: "rcwa-slice-convergence-base",
    label: "RCWA slice convergence base",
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
    tolerance: 1e-8
  } as const;

  it("emits a passing convergence report for vertical sidewall no-op slicing", () => {
    const result = runRigorousRcwa1dZSliceConvergence({
      id: "rcwa-vertical-slices",
      label: "RCWA vertical slices",
      spec: baseSpec,
      profile: { kind: "vertical" },
      sliceCounts: [1, 2, 4, 8],
      tolerance: 1e-8
    });

    expect(result.schema).toBe("emmicro.maxwell.rcwa.zSliceConvergence.v1");
    expect(result.status).toBe("pass");
    expect(result.report?.schema).toBe("emmicro.validation.convergenceReport.v1");
    expect(result.report?.rows).toHaveLength(4);
    expect(result.report?.maxDeltaByObservable.find((item) => item.observableId === "vertical-slice-equivalence-residual")?.maxDelta).toBe(0);
    expect(result.runs.every((run) => run.sliceEquivalenceResidual === 0)).toBe(true);
  });

  it("emits a convergence report for tapered sidewall z-slicing", () => {
    const result = runRigorousRcwa1dZSliceConvergence({
      id: "rcwa-tapered-slices",
      label: "RCWA tapered slices",
      spec: baseSpec,
      profile: { kind: "linear-sidewall", topDutyCycle: 0.4, bottomDutyCycle: 0.6 },
      sliceCounts: [2, 4, 8]
    });

    expect(result.status).not.toBe("blocked");
    expect(result.blockers).toHaveLength(0);
    expect(result.report?.schema).toBe("emmicro.validation.convergenceReport.v1");
    expect(result.report?.rows).toHaveLength(3);
    expect(result.runs.every((run) => typeof run.stackResultHash === "string")).toBe(true);
    expect(result.runs.every((run) => (run.boundaryResidual ?? 1) < 1e-8)).toBe(true);
    expect(result.runs.every((run) => (run.patternedInterfaceCascadeResidual ?? 1) < 1e-8)).toBe(true);
    expect(result.report?.maxDeltaByObservable.find((item) => item.observableId === "patterned-interface-cascade-residual")?.maxDelta).toBeLessThan(1e-8);
    expect(result.limitations.join(" ")).toContain("midpoint lamellar z-slices");
  });
});
