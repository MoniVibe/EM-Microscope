import { describe, expect, it } from "vitest";
import { complex } from "../maxwell/complex";
import { accumulateCoherentFieldContributions } from "./coherenceAccumulator";

describe("microscope coherence accumulator", () => {
  it("sums mutually coherent fields before forming intensity", () => {
    const result = accumulateCoherentFieldContributions([
      { id: "a", statisticalModeIndex: 0, weight: 1, electricField: [complex(1), complex(0), complex(0)] },
      { id: "b", statisticalModeIndex: 0, weight: 1, electricField: [complex(1), complex(0), complex(0)] }
    ]);

    expect(result.groups).toHaveLength(1);
    expect(result.totalIntensity).toBeCloseTo(4, 14);
  });

  it("sums mutually incoherent statistical modes as labelled intensities", () => {
    const result = accumulateCoherentFieldContributions(
      [
        { id: "a", statisticalModeIndex: 0, weight: 1, electricField: [complex(1), complex(0), complex(0)] },
        { id: "b", statisticalModeIndex: 1, weight: 1, electricField: [complex(1), complex(0), complex(0)] }
      ],
      ["source-angle"]
    );

    expect(result.groups).toHaveLength(2);
    expect(result.totalIntensity).toBeCloseTo(2, 14);
    expect(result.averageAxes).toEqual(["source-angle"]);
  });

  it("rejects unlabeled incoherent averaging", () => {
    expect(() =>
      accumulateCoherentFieldContributions([
        { id: "a", statisticalModeIndex: 0, weight: 1, electricField: [complex(1), complex(0), complex(0)] },
        { id: "b", statisticalModeIndex: 1, weight: 1, electricField: [complex(1), complex(0), complex(0)] }
      ], [])
    ).toThrow(/labelled average axes/);
  });
});
