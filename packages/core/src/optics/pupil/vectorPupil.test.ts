import { describe, expect, it } from "vitest";
import { complex } from "../../maxwell/complex";
import {
  applyVectorPupilToField,
  createSyntheticVectorPupilModel,
  evaluateVectorPupil,
  pupilMisregistrationBoundary,
  vectorPupilFidelityWarning
} from "./vectorPupil";

describe("vector pupil contracts", () => {
  it("evaluates Zernike OPD and applies complex phase to vector fields", () => {
    const model = createSyntheticVectorPupilModel({
      id: "pupil",
      label: "Synthetic pupil",
      zernikeTerms: [{ n: 2, m: 0, coefficientM: 100e-9, angular: "none", normalization: "osa-ansi", referenceWavelengthM: 500e-9 }]
    });
    const sample = evaluateVectorPupil(model, 0.5, 0, 500e-9);
    const output = applyVectorPupilToField([complex(1), complex(0), complex(0)], sample);

    expect(sample.opdM).toBeCloseTo(-50e-9, 18);
    expect(output[0].im).toBeLessThan(0);
    expect(vectorPupilFidelityWarning(model.fidelityLevel)).toContain("Synthetic");
  });

  it("clips fields outside the aperture", () => {
    const model = createSyntheticVectorPupilModel({ id: "pupil", label: "Synthetic pupil" });
    const sample = evaluateVectorPupil(model, 1.1, 0, 500e-9);
    const output = applyVectorPupilToField([complex(1), complex(2), complex(3)], sample);

    expect(sample.insideAperture).toBe(false);
    expect(output).toEqual([complex(0), complex(0), complex(0)]);
  });

  it("labels pupil misregistration as non-physical decenter preview", () => {
    const model = createSyntheticVectorPupilModel({
      id: "shifted",
      label: "Shifted pupil",
      misregistration: { dxNormalized: 0.1 }
    });

    expect(model.fidelityLevel).toBe("pupil-misregistration");
    expect(model.warnings).toContain(pupilMisregistrationBoundary);
    expect(vectorPupilFidelityWarning(model.fidelityLevel)).toBe(pupilMisregistrationBoundary);
  });
});
