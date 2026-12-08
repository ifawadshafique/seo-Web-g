import { expect, it } from "vitest";
import { articleCountry } from "./article-country";

it.each([
  ["Commercial Truck Driver Job In, Poland", "Poland"],
  ["Registered Nurse Required In UK : NHS Guide", "United Kingdom"],
  ["Excavator Operators Required In Australia", "Australia"],
  ["Jobs in construction", undefined],
])("extracts a recognized country from %s", (title, expected) => {
  expect(articleCountry(title)).toBe(expected);
});
