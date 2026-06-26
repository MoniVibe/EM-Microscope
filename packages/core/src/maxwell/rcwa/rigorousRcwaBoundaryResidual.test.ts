import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { runRigorousRcwa1dBoundaryResidual } from "./rigorousRcwaBoundaryResidual";

describe("rigorous 1D RCWA boundary residual artifact", () => {
  it("emits a passing field-residual artifact from the boundary equations", () => {
    const result = runRigorousRcwa1dBoundaryResidual({
      id: "rcwa-boundary-residual",
      label: "RCWA boundary residual",
      tolerance: 1e-8,
      spec: {
        id: "rcwa-boundary-residual-base",
        label: "RCWA boundary residual base",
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
      }
    });

    expect(result.schema).toBe("emmicro.maxwell.rcwa.boundaryResidual.v1");
    expect(result.status).toBe("pass");
    expect(result.artifact.schema).toBe("emmicro.validation.fieldResidual.v1");
    expect(result.artifact.residualKind).toBe("boundary-continuity");
    expect(result.maxRelativeResidual).toBeLessThan(1e-8);
    expect(result.artifact.diagnostics[0]?.boundaryResidual).toBeLessThan(1e-8);
    expect(result.limitations.join(" ")).toContain("sidewall z-slicing");
  });
});
