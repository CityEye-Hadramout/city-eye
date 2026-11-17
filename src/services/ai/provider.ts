import type { AgentProvider } from "./types";

/**
 * Active AI provider. No model is connected yet, so every agent is unavailable.
 * To integrate: implement the agent interfaces in ./types.ts against a multimodal API
 * (called from a server function so keys never reach the browser) and return it here.
 */
export const NOT_CONFIGURED_PROVIDER: AgentProvider = {
  name: "none",
  configured: false,
};

export function getAgentProvider(): AgentProvider {
  return NOT_CONFIGURED_PROVIDER;
}
