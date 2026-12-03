import { Plugin } from "@opencode/plugin/tui";
import { BlscRpc } from "./rpc.js";

async function show(context, title, message) {
  if (context.ui?.dialog?.alert) {
    await context.ui.dialog.alert({ title, message });
    return;
  }
  context.ui?.toast?.show({ title, message, variant: "info", duration: 8000 });
}

function parseArgs(raw) {
  let text = String(raw || "").trim();
  text = text.replace(/^\/?blsc(?:-sync)?\b/i, "").trim();
  const tokens = text.split(/[\s,]+/).filter(Boolean);
  let apply = false;
  if (tokens[0] && tokens[0].toLowerCase() === "update") {
    apply = true;
    tokens.shift();
  }
  return { apply, models: [...new Set(tokens)] };
}

export default Plugin.define({
  id: "blsc.tui",
  setup(context) {
    context.keymap.layer(() => ({
      mode: "global",
      priority: 20,
      commands: [
        {
          id: "blsc.sync",
          title: "BLSC sync",
          group: "BLSC",
          palette: true,
          slash: { name: "blsc-sync", arguments: true },
          enabled: () => true,
          suggested: true,
          run: async (input) => {
            const { apply, models } = parseArgs(input);
            try {
              const result = await context.client.rpc(BlscRpc).sync({ apply, models });
              await show(context, apply ? "BLSC sync update" : "BLSC sync (dry-run)", result.text);
            } catch (e) {
              await show(context, "BLSC sync failed", String(e?.message ?? e));
            }
          },
        },
      ],
    }));
  },
});