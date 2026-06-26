import { describe, expect, it } from "vitest";
import { compilePhysicalSourceToCoherentModes, kHatFromDirectionCosines } from "./sourceModel";

describe("Stage 1 physical source contracts", () => {
  it("compiles a monochromatic laser into one complex vector coherent mode", () => {
    const compiled = compilePhysicalSourceToCoherentModes({
      kind: "monochromatic-laser",
      id: "laser",
      label: "Laser",
      referencePlaneId: "sample",
      wavelengthM: 532e-9,
      powerW: 1e-3,
      polarization: { kind: "linear", angleRad: 0 },
      kHat: [0, 0, 1]
    });
    const mode = compiled.modes[0];
    if (!mode) throw new Error("missing mode");

    expect(compiled.coherence.kind).toBe("mutually-coherent");
    expect(mode.wavelengthM).toBe(532e-9);
    expect(mode.normalization).toBe("absolute-power-w");
    expect(mode.magneticField).toBeDefined();
    expect(mode.statisticalModeIndex).toBe(0);
  });

  it("labels Kohler source-angle and polarization averages as incoherent statistical modes", () => {
    const compiled = compilePhysicalSourceToCoherentModes({
      kind: "kohler-illumination",
      id: "kohler",
      label: "Kohler",
      referencePlaneId: "sample",
      wavelengthM: 550e-9,
      sourceNA: 0.35,
      sampleCount: 3,
      polarization: { kind: "unpolarized" }
    });

    expect(compiled.coherence.kind).toBe("mutually-incoherent");
    expect(compiled.coherence.averageAxes).toEqual(["source-angle", "polarization"]);
    expect(compiled.modes).toHaveLength(6);
    expect(new Set(compiled.modes.map((mode) => mode.statisticalModeIndex)).size).toBe(6);
  });

  it("keeps Gaussian angular spectrum samples mutually coherent", () => {
    const compiled = compilePhysicalSourceToCoherentModes({
      kind: "gaussian-beam",
      id: "gaussian",
      label: "Gaussian",
      referencePlaneId: "waist",
      wavelengthM: 633e-9,
      waistM: 10e-6,
      focusPositionM: [0, 0, 0],
      angularSampleCount: 5,
      polarization: { kind: "linear", angleRad: Math.PI / 4 }
    });

    expect(compiled.modes.length).toBeGreaterThan(1);
    expect(new Set(compiled.modes.map((mode) => mode.statisticalModeIndex))).toEqual(new Set([0]));
    expect(compiled.warnings.join(" ")).toContain("Stage 1 contract approximation");
  });

  it("normalizes direction cosines into a forward k-vector", () => {
    const kHat = kHatFromDirectionCosines(0.3, 0.4);
    expect(Math.hypot(...kHat)).toBeCloseTo(1, 14);
    expect(kHat[2]).toBeGreaterThan(0);
  });
});
