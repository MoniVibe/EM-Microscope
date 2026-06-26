import { describe, expect, it } from "vitest";
import { compileSourceProgram, sourceProgramContributions } from "./coherentModeCompiler";

describe("coherent source program compiler", () => {
  it("keeps explicitly grouped lasers mutually coherent", () => {
    const program = compileSourceProgram({
      id: "two-lasers",
      label: "Two phase-locked lasers",
      sources: [
        {
          coherenceGroupId: "locked",
          source: {
            kind: "monochromatic-laser",
            id: "laser-a",
            label: "Laser A",
            referencePlaneId: "sample",
            wavelengthM: 532e-9,
            polarization: { kind: "linear", angleRad: 0 }
          }
        },
        {
          coherenceGroupId: "locked",
          source: {
            kind: "monochromatic-laser",
            id: "laser-b",
            label: "Laser B",
            referencePlaneId: "sample",
            wavelengthM: 532e-9,
            polarization: { kind: "linear", angleRad: 0 }
          }
        }
      ]
    });

    expect(program.modes).toHaveLength(2);
    expect(new Set(program.modes.map((mode) => mode.statisticalModeIndex))).toEqual(new Set([0]));
    expect(program.averageAxes).toEqual([]);
  });

  it("labels independent source groups for detector-exposure averaging", () => {
    const program = compileSourceProgram({
      id: "independent",
      label: "Independent lasers",
      sources: [
        {
          source: {
            kind: "monochromatic-laser",
            id: "laser-a",
            label: "Laser A",
            referencePlaneId: "sample",
            wavelengthM: 532e-9,
            polarization: { kind: "linear", angleRad: 0 }
          }
        },
        {
          source: {
            kind: "monochromatic-laser",
            id: "laser-b",
            label: "Laser B",
            referencePlaneId: "sample",
            wavelengthM: 633e-9,
            polarization: { kind: "linear", angleRad: 0 }
          }
        }
      ]
    });

    expect(new Set(program.modes.map((mode) => mode.statisticalModeIndex)).size).toBe(2);
    expect(program.averageAxes).toEqual(["detector-exposure"]);
    expect(program.warnings.join(" ")).toContain("detector-exposure");
    expect(sourceProgramContributions(program)).toHaveLength(2);
  });

  it("preserves Kohler source-angle and polarization average labels", () => {
    const program = compileSourceProgram({
      id: "kohler-program",
      label: "Kohler program",
      sources: [
        {
          source: {
            kind: "kohler-illumination",
            id: "kohler",
            label: "Kohler",
            referencePlaneId: "sample",
            wavelengthM: 550e-9,
            sourceNA: 0.2,
            sampleCount: 2,
            polarization: { kind: "unpolarized" }
          }
        }
      ]
    });

    expect(program.averageAxes).toEqual(["polarization", "source-angle"]);
    expect(program.modes).toHaveLength(4);
  });
});
