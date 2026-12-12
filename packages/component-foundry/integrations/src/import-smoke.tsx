import * as AssistantUI from "@assistant-ui/react";
import * as Tremor from "@tremor/react";
import * as Plate from "platejs";

// Compile-time smoke test only. No model provider, cloud account or paid API is wired here.
export const componentIntegrationInventory = {
  assistantUIExports: Object.keys(AssistantUI).length,
  tremorExports: Object.keys(Tremor).length,
  plateExports: Object.keys(Plate).length,
};
