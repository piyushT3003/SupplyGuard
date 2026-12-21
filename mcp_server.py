"""MCP server: lets an AI assistant ask read-only questions about the flagged anomalies.

    pip install -r requirements-mcp.txt
    python mcp_server.py            # stdio, for Claude Desktop, Claude Code and other MCP clients

No tool accepts SQL, writes anything or reaches the network.
"""
from mcp.server.mcpserver import MCPServer
from casebook import Casebook

book = Casebook()
server = MCPServer('supplyguard', instructions='Read-only tools over SupplyGuard demand-anomaly flags built from JD.com click data. '
                   'Flags are click anomalies, not confirmed shortages. State that limit when you summarise them.')


@server.tool()
def list_alerts(limit: int = 10, day: int | None = None) -> dict:
    """List flagged product-days, strongest first. `day` filters to one day (22 to 31 are the monitored days)."""
    return book.list_alerts(min(max(limit, 0), 50), day)


@server.tool()
def get_case(case_id: str) -> dict:
    """Show the numbers behind one flag. case_id looks like '22-7f53769d3f'."""
    return book.get_case(case_id)


@server.tool()
def investigate_case(case_id: str) -> dict:
    """Run the fixed read-only checks (traffic, catalog, inventory, history) on one flag and return the summary."""
    return book.investigate(case_id)


@server.tool()
def compare_forecasts() -> dict:
    """Compare the eight forecasting methods on the held-out days, including which ones fail to beat the naive baseline."""
    return book.forecast()


@server.tool()
def known_limits() -> dict:
    """What the flags do and do not show. Call this before drawing conclusions."""
    return book.limits()


if __name__ == '__main__':
    server.run()
