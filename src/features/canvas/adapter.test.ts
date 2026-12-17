import { describe, expect, it } from "vitest";
import { connectorsToEdges } from "./adapter";
import { createConnector } from "./operations";

describe("connectorsToEdges", () => {
  it("leaves implicit handles to React Flow and maps selection", () => {
    const connector = createConnector("a", "b");
    const [edge] = connectorsToEdges([connector], [connector.id]);

    expect(edge.sourceHandle).toBeUndefined();
    expect(edge.targetHandle).toBeUndefined();
    expect(edge.selected).toBe(true);
  });

  it("keeps explicit handles and label", () => {
    const connector = {
      ...createConnector("a", "b", "left", "top"),
      label: "depends on",
    };
    const [edge] = connectorsToEdges([connector], []);

    expect(edge.sourceHandle).toBe("left");
    expect(edge.targetHandle).toBe("top");
    expect(edge.label).toBe("depends on");
  });
});
