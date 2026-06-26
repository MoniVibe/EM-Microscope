import { describe, expect, it } from "vitest";
import { compileSourceProgram } from "../../sources/coherentModeCompiler";
import { createSyntheticVectorPupilModel } from "../pupil/vectorPupil";
import { defaultPupilSampling, propagateSourceProgramThroughVectorPupil } from "../../microscope/vectorMicroscopePropagation";
import { directionCosinesFromPupil, propagateVectorPupilToImagePlane } from "./vectorDebyeWolf";

describe("vector Debye-Wolf propagation scaffold", () => {
  it("propagates complex pupil samples to image-plane vector fields", () => {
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
    const pupilSamples = defaultPupilSampling(5);
    const pupilField = propagateSourceProgramThroughVectorPupil({
      id: "pupil-field",
      label: "Pupil field",
      sourceProgram,
      pupil: createSyntheticVectorPupilModel({ id: "pupil", label: "Pupil" }),
      pupilSamples
    });
    const image = propagateVectorPupilToImagePlane({
      id: "image",
      label: "Image",
      pupilFieldSamples: pupilField.fieldSamples,
      pupilSamples,
      imagePoints: [
        { id: "center", xM: 0, yM: 0 },
        { id: "off-axis", xM: 250e-9, yM: 0 }
      ],
      objectiveNA: 0.7,
      immersionRefractiveIndex: 1,
      averageAxes: sourceProgram.averageAxes
    });

    expect(image.imagePoints).toHaveLength(2);
    expect(image.imagePoints[0]?.intensity).toBeGreaterThan(0);
    expect(image.approximationLabels).toContain("sampled-vector-debye-wolf-scaffold");
    expect(image.warnings.join(" ")).toContain("validate against Airy/vector benchmarks");
  });

  it("maps normalized pupil coordinates to valid direction cosines", () => {
    const direction = directionCosinesFromPupil({ rho: 1, phiRad: 0 }, 0.8, 1.33);

    expect(direction[0]).toBeCloseTo(0.8 / 1.33, 14);
    expect(direction[2]).toBeGreaterThan(0);
    expect(Math.hypot(...direction)).toBeCloseTo(1, 14);
  });
});
