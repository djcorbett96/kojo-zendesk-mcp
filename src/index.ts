import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { getZendeskConfig } from "./config.js";
import { ZendeskApiClient } from "./api/client.js";
import {
  fetchTicketsInputSchema,
  fetchTicketsDescription,
  executeFetchTickets,
} from "./tools/fetchTickets.js";
import {
  readArticlesInputSchema,
  readArticlesDescription,
  executeReadArticles,
} from "./tools/readArticles.js";
import {
  createArticleInputSchema,
  createArticleDescription,
  executeCreateArticle,
} from "./tools/createArticle.js";
import {
  updateArticleInputSchema,
  updateArticleDescription,
  executeUpdateArticle,
} from "./tools/updateArticle.js";

// Initialize API client
let apiClient: ZendeskApiClient;
try {
  const zendeskConfig = getZendeskConfig();
  apiClient = new ZendeskApiClient(zendeskConfig);
} catch (error) {
  console.error(
    "Error:",
    error instanceof Error ? error.message : String(error)
  );
  process.exit(1);
}

// Create server
const server = new McpServer({
  name: "zendesk",
  version: "1.0.0",
});

// Register fetch_tickets tool
server.registerTool(
  "fetch_tickets",
  {
    description: fetchTicketsDescription,
    inputSchema: fetchTicketsInputSchema,
    annotations: {
      readOnlyHint: true,
      idempotentHint: true,
    },
  },
  async (params) => {
    try {
      const result = await executeFetchTickets(
        apiClient,
        params,
        (completed, total) => {
          server.server
            .sendLoggingMessage({
              level: "info",
              data: `Fetched comments for ${completed}/${total} tickets`,
            })
            .catch(() => {});
        }
      );

      return {
        content: [{ type: "text" as const, text: result }],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error fetching tickets: ${
              error instanceof Error ? error.message : String(error)
            }`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Register read_articles tool
server.registerTool(
  "read_articles",
  {
    description: readArticlesDescription,
    inputSchema: readArticlesInputSchema,
    annotations: {
      readOnlyHint: true,
      idempotentHint: true,
    },
  },
  async (params) => {
    try {
      const result = await executeReadArticles(apiClient, params);

      return {
        content: [{ type: "text" as const, text: result }],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error reading articles: ${
              error instanceof Error ? error.message : String(error)
            }`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Register create_article tool
server.registerTool(
  "create_article",
  {
    description: createArticleDescription,
    inputSchema: createArticleInputSchema,
    annotations: {
      readOnlyHint: false,
      idempotentHint: false,
    },
  },
  async (params) => {
    try {
      const result = await executeCreateArticle(apiClient, params);

      return {
        content: [{ type: "text" as const, text: result }],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error creating article: ${
              error instanceof Error ? error.message : String(error)
            }`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Register update_article tool
server.registerTool(
  "update_article",
  {
    description: updateArticleDescription,
    inputSchema: updateArticleInputSchema,
    annotations: {
      readOnlyHint: false,
      idempotentHint: true,
    },
  },
  async (params) => {
    try {
      const result = await executeUpdateArticle(apiClient, params);

      return {
        content: [{ type: "text" as const, text: result }],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error updating article: ${
              error instanceof Error ? error.message : String(error)
            }`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Zendesk MCP server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
