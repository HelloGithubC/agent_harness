import { Rpc } from "@opencode/plugin/rpc";

export const BlscRpc = Rpc.define({
  id: "blsc",
  methods: {
    sync: {
      input: {
        type: "object",
        properties: {
          apply: { type: "boolean" },
          models: { type: "array", items: { type: "string" } },
        },
        required: ["apply", "models"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          text: { type: "string" },
        },
        required: ["text"],
        additionalProperties: false,
      },
    },
  },
  events: {},
});