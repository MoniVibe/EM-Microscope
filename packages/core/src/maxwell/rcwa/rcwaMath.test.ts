import { describe, expect, it } from "vitest";
import { complexQrEigenDecomposition, jacobiRealSymmetricEigenDecomposition, solveComplexLinearSystem } from "./rcwaMath";
import { cabs, cadd, cmul, csub, complex } from "../complex";

describe("RCWA numerical foundations", () => {
  it("solves complex linear systems with pivoting", () => {
    const x = solveComplexLinearSystem(
      [
        [complex(2), complex(1)],
        [complex(1, 1), complex(3)]
      ],
      [complex(1), complex(2)]
    );

    const row0 = cadd(cmul(complex(2), x[0]!), cmul(complex(1), x[1]!));
    const row1 = cadd(cmul(complex(1, 1), x[0]!), cmul(complex(3), x[1]!));
    expect(csub(row0, complex(1)).re).toBeCloseTo(0, 12);
    expect(csub(row0, complex(1)).im).toBeCloseTo(0, 12);
    expect(csub(row1, complex(2)).re).toBeCloseTo(0, 12);
    expect(csub(row1, complex(2)).im).toBeCloseTo(0, 12);
  });

  it("diagonalizes a real symmetric matrix", () => {
    const eig = jacobiRealSymmetricEigenDecomposition([
      [2, 1],
      [1, 2]
    ]);

    expect(eig.eigenvalues[0]).toBeCloseTo(3, 12);
    expect(eig.eigenvalues[1]).toBeCloseTo(1, 12);
    expect(eig.maxOffDiagonal).toBeLessThan(1e-12);
  });

  it("diagonalizes a small complex matrix and returns eigenvectors with low residuals", () => {
    const matrix = [
      [complex(2, 0.1), complex(0.2, -0.05)],
      [complex(0), complex(1, 0.3)]
    ];
    const eig = complexQrEigenDecomposition(matrix);

    expect(eig.eigenvalues[0]?.re).toBeCloseTo(2, 8);
    expect(eig.eigenvalues[0]?.im).toBeCloseTo(0.1, 8);
    expect(eig.eigenvalues[1]?.re).toBeCloseTo(1, 8);
    expect(eig.eigenvalues[1]?.im).toBeCloseTo(0.3, 8);
    for (let col = 0; col < 2; col += 1) {
      const vector = [eig.eigenvectors[0]![col]!, eig.eigenvectors[1]![col]!];
      const av = [
        cadd(cmul(matrix[0]![0]!, vector[0]), cmul(matrix[0]![1]!, vector[1])),
        cadd(cmul(matrix[1]![0]!, vector[0]), cmul(matrix[1]![1]!, vector[1]))
      ];
      const lv = vector.map((value) => cmul(eig.eigenvalues[col]!, value));
      expect(Math.hypot(cabs(csub(av[0]!, lv[0]!)), cabs(csub(av[1]!, lv[1]!)))).toBeLessThan(1e-6);
    }
  });
});
