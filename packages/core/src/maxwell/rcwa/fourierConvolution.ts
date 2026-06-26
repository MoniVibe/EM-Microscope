import { cdiv, complex, type Complex } from "../complex";
import { relativePermittivityFromIndex, type MaxwellMaterialSample } from "../materials";
import type { ComplexMatrix } from "./rcwaMath";
import { zeroComplexMatrix } from "./rcwaMath";

export type BinaryLamellarFourierSpec = {
  dutyCycle: number;
  gratingMaterial: MaxwellMaterialSample;
  backgroundMaterial: MaxwellMaterialSample;
};

export function binaryLamellarPermittivityCoefficient(spec: BinaryLamellarFourierSpec, order: number): Complex {
  return binaryLamellarMaterialCoefficient(spec, order, "epsilon");
}

export function binaryLamellarInversePermittivityCoefficient(spec: BinaryLamellarFourierSpec, order: number): Complex {
  return binaryLamellarMaterialCoefficient(spec, order, "inverse-epsilon");
}

export function binaryLamellarConvolutionMatrix(spec: BinaryLamellarFourierSpec, orders: readonly number[]): ComplexMatrix {
  return binaryLamellarToeplitzMatrix(spec, orders, "epsilon");
}

export function binaryLamellarInversePermittivityConvolutionMatrix(spec: BinaryLamellarFourierSpec, orders: readonly number[]): ComplexMatrix {
  return binaryLamellarToeplitzMatrix(spec, orders, "inverse-epsilon");
}

function binaryLamellarMaterialCoefficient(spec: BinaryLamellarFourierSpec, order: number, quantity: "epsilon" | "inverse-epsilon"): Complex {
  if (spec.dutyCycle < 0 || spec.dutyCycle > 1 || !Number.isFinite(spec.dutyCycle)) throw new Error("dutyCycle must be between 0 and 1");
  const epsFeature = relativePermittivityFromIndex(spec.gratingMaterial.refractiveIndex);
  const epsBackground = relativePermittivityFromIndex(spec.backgroundMaterial.refractiveIndex);
  const feature = quantity === "epsilon" ? epsFeature : cdiv(complex(1), epsFeature);
  const background = quantity === "epsilon" ? epsBackground : cdiv(complex(1), epsBackground);
  const delta = complex(feature.re - background.re, feature.im - background.im);
  if (order === 0) {
    return complex(
      background.re + delta.re * spec.dutyCycle,
      background.im + delta.im * spec.dutyCycle
    );
  }
  const coefficient = Math.sin(Math.PI * order * spec.dutyCycle) / (Math.PI * order);
  return complex(delta.re * coefficient, delta.im * coefficient);
}

function binaryLamellarToeplitzMatrix(spec: BinaryLamellarFourierSpec, orders: readonly number[], quantity: "epsilon" | "inverse-epsilon"): ComplexMatrix {
  const matrix = zeroComplexMatrix(orders.length, orders.length);
  for (let row = 0; row < orders.length; row += 1) {
    for (let col = 0; col < orders.length; col += 1) {
      matrix[row]![col] = binaryLamellarMaterialCoefficient(spec, orders[row]! - orders[col]!, quantity);
    }
  }
  return matrix;
}
