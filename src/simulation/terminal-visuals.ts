import type { SourceModel, WireEndpoint } from "../model";

export const imaginaryGroundEndpointsForWire = (
  wireId: string,
  sources: SourceModel[],
): WireEndpoint[] => {
  const groundEndpoints = new Set(
    sources
      .filter((source) => source.visible)
      .flatMap((source): WireEndpoint[] => {
        if (source.returnMode === "remote" && source.wireId === wireId) {
          return [source.endpoint === "start" ? "end" : "start"];
        }
        if (
          source.returnMode === "explicit" &&
          source.returnWireId === wireId
        ) {
          return [source.returnEndpoint ?? "start"];
        }
        return [];
      }),
  );

  return (["start", "end"] as const).filter((endpoint) =>
    groundEndpoints.has(endpoint),
  );
};
