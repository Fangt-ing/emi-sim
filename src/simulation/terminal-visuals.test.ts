import { describe, expect, it } from "vitest";
import type { SourceModel } from "../model";
import { imaginaryGroundEndpointsForWire } from "./terminal-visuals";

const source = (
  id: string,
  endpoint: "start" | "end",
  wireId = "wire-1",
): SourceModel => ({
  id,
  name: id,
  wireId,
  endpoint,
  enabled: true,
  visible: true,
  returnMode: "remote",
  startTime: 0,
  mode: "steady",
  electronAction: "push",
  level: 1,
});

describe("imaginary ground terminal placement", () => {
  it("places ground opposite a start source", () => {
    expect(
      imaginaryGroundEndpointsForWire("wire-1", [source("E1", "start")]),
    ).toEqual(["end"]);
  });

  it("places ground opposite an end source", () => {
    expect(
      imaginaryGroundEndpointsForWire("wire-1", [source("E1", "end")]),
    ).toEqual(["start"]);
  });

  it("does not add ground without a source", () => {
    expect(imaginaryGroundEndpointsForWire("wire-1", [])).toEqual([]);
  });

  it("keeps one paired ground for each occupied source endpoint", () => {
    expect(
      imaginaryGroundEndpointsForWire("wire-1", [
        source("E1", "start"),
        source("E2", "end"),
      ]),
    ).toEqual(["start", "end"]);
  });

  it("places an explicit reference on its selected return wire", () => {
    const explicit: SourceModel = {
      ...source("E1", "start"),
      returnMode: "explicit",
      returnWireId: "wire-2",
      returnEndpoint: "end",
    };
    expect(imaginaryGroundEndpointsForWire("wire-1", [explicit])).toEqual([]);
    expect(imaginaryGroundEndpointsForWire("wire-2", [explicit])).toEqual([
      "end",
    ]);
  });

  it("hides only the visual reference for a visually hidden source", () => {
    const hidden = { ...source("E1", "start"), visible: false };
    expect(imaginaryGroundEndpointsForWire("wire-1", [hidden])).toEqual([]);
  });
});
