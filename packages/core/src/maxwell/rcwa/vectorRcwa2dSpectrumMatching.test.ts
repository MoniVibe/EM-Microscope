import { describe, expect, it } from "vitest";
import { complex } from "../complex";
import { maxOneToOneSpectrumResidual } from "./vectorRcwa2dSpectrumMatching";

describe("2D vector RCWA spectrum matching", () => {
  it("detects missing eigenvalue multiplicity that nearest-neighbor residuals can hide", () => {
    const actual = [complex(1), complex(1), complex(2)];
    const expected = [complex(1), complex(2), complex(2)];

    expect(maxOneToOneSpectrumResidual(actual, expected)).toBeCloseTo(1, 12);
  });

  it("returns zero for exact spectra with repeated eigenvalues", () => {
    const actual = [complex(1), complex(2), complex(2)];
    const expected = [complex(2), complex(1), complex(2)];

    expect(maxOneToOneSpectrumResidual(actual, expected)).toBe(0);
  });
});
