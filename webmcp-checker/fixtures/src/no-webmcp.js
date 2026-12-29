// An MCP server SDK also has registerTool(). It is not WebMCP.
const server = { registerTool() {} };
server.registerTool('search', { description: 'x' }, () => {});
document.title = 'No WebMCP here';
