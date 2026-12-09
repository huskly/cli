import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { BrokerClient, BrokerName } from "#src/brokers/brokerClient.js";
import { registerGetQuoteTool } from "#src/mcp/tools/quote.js";
import { registerGetPositionsTool } from "#src/mcp/tools/positions.js";
import { registerSearchSymbolTool } from "#src/mcp/tools/searchSymbol.js";
import { registerGetPriceHistoryTool } from "#src/mcp/tools/priceHistory.js";
import { registerGetMoversTool } from "#src/mcp/tools/movers.js";
import { registerGetVixLevelTool } from "#src/mcp/tools/vix.js";
import { registerGetOptionChainTool } from "#src/mcp/tools/optionChain.js";
import { registerGetOptionExpiriesTool } from "#src/mcp/tools/optionExpiries.js";
import { registerPlaceOptionOrderTool } from "#src/mcp/tools/placeOptionOrder.js";
import {
  registerDerivativeTools,
  type DerivativeToolDependencies,
} from "#src/mcp/tools/derivatives.js";
import {
  registerEquityOrderTools,
  type EquityToolDependencies,
} from "#src/mcp/tools/equityOrders.js";
import { registerForexOrderTools, type ForexToolDependencies } from "#src/mcp/tools/forexOrders.js";

export interface RegisteredMcpTool {
  definition: {
    title?: string;
    description?: string;
    inputSchema?: unknown;
  };
  handler: { bivarianceHack(input: unknown): Promise<CallToolResult> }["bivarianceHack"];
}

export interface McpToolRegistrar {
  registerTool(
    name: string,
    definition: RegisteredMcpTool["definition"],
    handler: RegisteredMcpTool["handler"]
  ): void;
}

export interface McpServerDependencies
  extends DerivativeToolDependencies, EquityToolDependencies, ForexToolDependencies {
  readonly resolveBrokerClient?: (broker: BrokerName) => Promise<BrokerClient>;
  readonly createDerivativeTools?: DerivativeToolDependencies["createTools"];
}

export function registerMcpTools(
  server: McpToolRegistrar,
  dependencies: McpServerDependencies = {}
): void {
  // The read tools register inline handlers and rely on the SDK's schema-typed
  // registerTool signature for inference. The registrar seam exists only so
  // tests can supply a recording double.
  const mcpServer = server as unknown as McpServer;
  registerGetQuoteTool(
    mcpServer,
    dependencies.resolveBrokerClient === undefined
      ? {}
      : { resolveBrokerClient: dependencies.resolveBrokerClient }
  );
  registerGetPositionsTool(
    mcpServer,
    dependencies.resolveBrokerClient === undefined
      ? {}
      : { resolveBrokerClient: dependencies.resolveBrokerClient }
  );
  registerSearchSymbolTool(
    mcpServer,
    dependencies.resolveBrokerClient === undefined
      ? {}
      : { resolveBrokerClient: dependencies.resolveBrokerClient }
  );
  registerGetPriceHistoryTool(mcpServer);
  registerGetMoversTool(mcpServer);
  registerGetVixLevelTool(mcpServer);
  registerGetOptionChainTool(mcpServer);
  registerGetOptionExpiriesTool(mcpServer);
  registerPlaceOptionOrderTool(mcpServer);
  registerDerivativeTools(server, {
    ...dependencies,
    ...(dependencies.createDerivativeTools === undefined
      ? {}
      : { createTools: dependencies.createDerivativeTools }),
  });
  registerEquityOrderTools(server, dependencies);
  registerForexOrderTools(server, dependencies);
}

export function createMcpServer(dependencies: McpServerDependencies = {}): McpServer {
  const server = new McpServer({ name: "huskly-cli-mcp", version: "1.0.0" });
  registerMcpTools(server, dependencies);
  return server;
}

export async function startMcpServer(
  dependencies: McpServerDependencies = {},
  transport: StdioServerTransport = new StdioServerTransport()
): Promise<void> {
  const server = createMcpServer(dependencies);
  const closed = new Promise<void>((resolve) => {
    transport.onclose = resolve;
  });
  await server.connect(transport);
  process.stdin.resume();
  await closed;
}
