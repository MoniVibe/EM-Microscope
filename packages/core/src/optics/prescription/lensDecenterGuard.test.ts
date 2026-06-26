import { describe, expect, it } from "vitest";
import {
  assertPhysicalLensDecenterReady,
  createLensPrescriptionHandoff,
  physicalLensDecenterBoundary
} from "./lensDecenterGuard";

describe("physical lens decenter guard", () => {
  it("records decenter as a prescription-level scaffold, not a final image shift", () => {
    const handoff = createLensPrescriptionHandoff({
      id: "objective",
      label: "Objective",
      surfaces: [
        {
          id: "s1",
          label: "Surface 1",
          radiusM: 10e-3,
          materialAfterId: "glass",
          apertureRadiusM: 2e-3,
          localPose: { translationM: [0, 0, 0], rotationRad: [0, 0, 0] },
          thicknessToNextM: 2e-3
        }
      ],
      tolerances: [{ kind: "surface-decenter", surfaceId: "s1", dxM: 10e-6, dyM: 0 }]
    });

    expect(handoff.status).toBe("scaffold-only");
    expect(handoff.toleranceKinds).toEqual(["surface-decenter"]);
    expect(handoff.requiredOutputs).toContain("field- and wavelength-dependent OPD");
    expect(handoff.warnings).toContain(physicalLensDecenterBoundary);
    expect(() => assertPhysicalLensDecenterReady(handoff)).toThrow(/Physical lens decenter requires/);
  });
});
