#!/usr/bin/env node
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const bridgePath = path.resolve(__dirname, '..', 'mcpb', 'server', 'index.js');

const receivedHeaders = [];

const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
  });
  req.on('end', () => {
    receivedHeaders.push({ ...req.headers });
    const msg = JSON.parse(body);

    if (msg.method === 'initialize') {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Mcp-Session-Id': 'test-session-123',
      });
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          id: msg.id,
          result: {
            protocolVersion: '2025-03-26',
            capabilities: { tools: {} },
            serverInfo: { name: 'md2pdf-mock', version: '1.0.0' },
          },
        })
      );
      return;
    }

    if (msg.method === 'notifications/initialized') {
      res.writeHead(202);
      res.end();
      return;
    }

    if (msg.method === 'tools/list') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      const payload = JSON.stringify({
        jsonrpc: '2.0',
        id: msg.id,
        result: {
          tools: [{ name: 'render_pdf' }, { name: 'validate_markdown' }],
        },
      });
      res.end(`event: message\ndata: ${payload}\n\n`);
      return;
    }

    if (msg.method === 'tools/error') {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Internal server error');
      return;
    }

    res.writeHead(404);
    res.end();
  });
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const mockUrl = `http://127.0.0.1:${port}/mcp`;

try {
  const child = spawn(process.execPath, [bridgePath], {
    env: { ...process.env, MD2PDF_MCP_URL: mockUrl },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const responses = [];
  const rl = readline.createInterface({ input: child.stdout });
  rl.on('line', (line) => {
    if (line.trim()) {
      responses.push(JSON.parse(line));
    }
  });

  const requests = [
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0.0' } },
    },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
    { jsonrpc: '2.0', id: 3, method: 'tools/error', params: {} },
  ];

  for (const req of requests) {
    child.stdin.write(`${JSON.stringify(req)}\n`);
  }
  child.stdin.end();

  const exitCode = await new Promise((resolve) => child.on('close', resolve));
  assert.equal(exitCode, 0, 'Bridge process should exit cleanly with code 0');

  // Expect 3 responses (notifications/initialized returns 202 and emits no stdout)
  assert.equal(responses.length, 3, `Expected 3 responses, got ${responses.length}`);

  assert.equal(responses[0].id, 1);
  assert.equal(responses[0].result.serverInfo.name, 'md2pdf-mock');

  assert.equal(responses[1].id, 2);
  assert.deepEqual(
    responses[1].result.tools.map((t) => t.name),
    ['render_pdf', 'validate_markdown']
  );

  assert.equal(responses[2].id, 3);
  assert.equal(responses[2].error.code, -32603);

  // Verify session ID and protocol version headers were forwarded after initialize
  assert.equal(receivedHeaders[2]['mcp-session-id'], 'test-session-123');
  assert.equal(receivedHeaders[2]['mcp-protocol-version'], '2025-03-26');

  console.log('✔ MCPB stdio-to-HTTP bridge tests passed (JSON, 202 notification, SSE, session headers, HTTP error).');
} finally {
  server.close();
}
