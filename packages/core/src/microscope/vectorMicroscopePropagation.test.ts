import { describe, expect, it } from "vitest";
import { compileSourceProgram } from "../sources/coherentModeCompiler";
import { createSyntheticVectorPupilModel } from "../optics/pupil/vectorPupil";
import { defaultPupilSampling, propagateSourceProgramThroughVectorPupil } from "./vectorMicroscopePropagation";

describe("vector microscope propagation scaffold", () => {
  it("propagates compiled coherent modes through vector pupil samples", () => {
    const sourceProgram = compileSourceProgram({
      id: "laser-program",
      label: "Laser program",
      sources: [
        {
          source: {
            kind: "monochromatic-laser",
            id: "laser",
            label: "Laser",
            referencePlaneId: "sample",
            wavelengthM: 500e-9,
            polarization: { kind: "linear", angleRad: 0 }
          }
        }
      ]
    });
    const pupil = createSyntheticVectorPupilModel({
      id: "pupil",
      label: "Pupil",
      zernikeTerms: [{ n: 2, m: 0, angular: "none", coefficientM: 50e-9, normalization: "osa-ansi", referenceWavelengthM: 500e-9 }]
    });
    const result = propagateSourceProgramThroughVectorPupil({
      id: "prop",
      label: "Propagation",
      sourceProgram,
      pupil,
      pupilSamples: defaultPupilSampling(3)
    });

    expect(result.modeCount).toBe(1);
    expect(result.sampleCount).toBe(3);
    expect(result.fieldSamples).toHaveLength(3);
    expect(result.accumulation.totalIntensity).toBeGreaterThan(0);
    expect(result.approximationLabels).toContain("pupil-plane-vector-field-contract");
    expect(result.warnings.join(" ")).toContain("not a validated Debye-Wolf");
  });

  it("preserves labelled incoherent source averaging through the pupil", () => {
    const sourceProgram = compileSourceProgram({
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
            sourceNA: 0.1,
            sampleCount: 2,
            polarization: { kind: "unpolarized" }
          }
        }
      ]
    });
    const result = propagateSourceProgramThroughVectorPupil({
      id: "prop",
      label: "Propagation",
      sourceProgram,
      pupil: createSyntheticVectorPupilModel({ id: "pupil", label: "Pupil" }),
      pupilSamples: [{ id: "center", rho: 0, phiRad: 0, weight: 1 }]
    });

    expect(result.accumulation.averageAxes).toEqual(["polarization", "source-angle"]);
    expect(result.accumulation.groups.length).toBeGreaterThan(1);
  });
});
