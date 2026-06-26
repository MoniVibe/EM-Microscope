import { describe, expect, it } from "vitest";
import { traceSequentialPrescription } from "./sequentialRayTrace";
import { physicalLensDecenterBoundary } from "./lensDecenterGuard";

describe("sequential prescription ray tracing scaffold", () => {
  it("traces through posed sequential surfaces and records optical path", () => {
    const trace = traceSequentialPrescription({
      id: "trace",
      label: "Trace",
      ray: {
        id: "chief",
        originM: [0, 0, -1e-3],
        direction: [0, 0, 1],
        wavelengthM: 550e-9,
        mediumId: "air"
      },
      materialIndices: { air: 1, glass: 1.5 },
      surfaces: [
        {
          id: "s1",
          label: "Surface 1",
          radiusM: "plane",
          materialAfterId: "glass",
          apertureRadiusM: 1e-3,
          localPose: { translationM: [0, 0, 0], rotationRad: [0, 0, 0] }
        }
      ]
    });

    expect(trace.status).toBe("trace-computed");
    expect(trace.hits).toHaveLength(1);
    expect(trace.hits[0]?.pointM[2]).toBeCloseTo(0, 15);
    expect(trace.outputRay?.mediumId).toBe("glass");
    expect(trace.outputRay?.opticalPathLengthM).toBeGreaterThan(0);
  });

  it("records physical decenter boundary when a surface pose is decentered", () => {
    const trace = traceSequentialPrescription({
      id: "decentered",
      label: "Decentered trace",
      ray: {
        id: "chief",
        originM: [0, 0, -1e-3],
        direction: [0, 0, 1],
        wavelengthM: 550e-9,
        mediumId: "air"
      },
      materialIndices: { air: 1, glass: 1.5 },
      surfaces: [
        {
          id: "s1",
          label: "Surface 1",
          radiusM: "plane",
          materialAfterId: "glass",
          apertureRadiusM: 1e-3,
          localPose: { translationM: [100e-6, 0, 0], rotationRad: [0, 0, 0] }
        }
      ]
    });

    expect(trace.hits[0]?.localPointM[0]).toBeCloseTo(-100e-6, 18);
    expect(trace.warnings).toContain(physicalLensDecenterBoundary);
  });
});
