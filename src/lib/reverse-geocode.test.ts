import { describe, expect, it } from "vitest";
import { formatArabicAddress } from "./reverse-geocode";

describe("formatArabicAddress", () => {
  it("joins street, neighbourhood and city in Arabic order", () => {
    expect(formatArabicAddress({ address: { road: "شارع الستين", suburb: "فوة", city: "المكلا", state: "حضرموت" } })).toBe("شارع الستين، فوة، المكلا");
  });
  it("uses the governorate when no city is known", () => {
    expect(formatArabicAddress({ address: { road: "طريق الساحل", state: "حضرموت" } })).toBe("طريق الساحل، حضرموت");
  });
  it("returns null when no name is available so the citizen can type it manually", () => {
    expect(formatArabicAddress({ address: {} })).toBeNull();
    expect(formatArabicAddress(null)).toBeNull();
  });
});
