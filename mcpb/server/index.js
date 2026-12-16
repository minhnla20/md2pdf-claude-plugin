#!/usr/bin/env node
'use strict';

/**
 * Zero-dependency MCP stdio-to-Streamable-HTTP bridge for https://md2pdf.free/mcp
 *
 * Reads newline-delimited JSON-RPC 2.0 messages from stdin, forwards them over
 * HTTP POST to the remote Streamable HTTP MCP endpoint, and writes JSON-RPC
 * responses (both application/json and text/event-stream) back to stdout.
 */

const readline = require('node:readline');

const DEFAULT_MCP_URL = 'https://md2pdf.free/mcp';

function resolveEndpointUrl() {
  const raw = process.env.MD2PDF_MCP_URL;
  if (!raw || typeof raw !== 'string') {
    return DEFAULT_MCP_URL;
  }
  const trimmed = raw.trim();
  // Fallback if a host passes an unexpanded template placeholder
  if (!trimmed || trimmed.includes('${user_config.')) {
    return DEFAULT_MCP_URL;
  }
  return trimmed;
}

const MCP_URL = resolveEndpointUrl();
let sessionId = null;
let protocolVersion = null;

function writeStdout(message) {
  const line = typeof message === 'string' ? message : JSON.stringify(message);
  process.stdout.write(`${line}\n`);
}

function writeJsonRpcError(id, code, message, data) {
  if (id === undefined || id === null) {
    return;
  }
  const error = { code, message };
  if (data !== undefined) {
    error.data = data;
  }
  writeStdout({
    jsonrpc: '2.0',
    id,
    error,
  });
}

async function consumeSseStream(response) {
  const text = await response.text();
  const events = text.split(/\r?\n\r?\n/);
  for (const eventBlock of events) {
    const dataLines = [];
    for (const line of eventBlock.split(/\r?\n/)) {
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    const payload = dataLines.join('\n').trim();
    if (!payload) {
      continue;
    }
    try {
      const parsed = JSON.parse(payload);
      if (parsed?.result?.protocolVersion) {
        protocolVersion = parsed.result.protocolVersion;
      }
      writeStdout(parsed);
    } catch {
      process.stderr.write(`[md2pdf-mcpb] Ignoring non-JSON SSE payload: ${payload.slice(0, 200)}\n`);
    }
  }
}

async function forwardMessage(rawLine) {
  let msg;
  try {
    msg = JSON.parse(rawLine);
  } catch (err) {
    process.stderr.write(`[md2pdf-mcpb] Invalid JSON from stdin: ${err.message}\n`);
    return;
  }

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  if (sessionId) {
    headers['Mcp-Session-Id'] = sessionId;
  }
  if (protocolVersion) {
    headers['MCP-Protocol-Version'] = protocolVersion;
  }

  let response;
  try {
    response = await fetch(MCP_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(msg),
    });
  } catch (err) {
    process.stderr.write(`[md2pdf-mcpb] Network error contacting ${MCP_URL}: ${err.message}\n`);
    writeJsonRpcError(msg.id, -32603, `Failed to reach md2pdf MCP server: ${err.message}`);
    return;
  }

  const returnedSessionId = response.headers.get('mcp-session-id');
  if (returnedSessionId) {
    sessionId = returnedSessionId;
  }

  // Notifications often return 202 Accepted or 204 No Content with an empty body
  if (response.status === 202 || response.status === 204) {
    return;
  }

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    process.stderr.write(
      `[md2pdf-mcpb] HTTP ${response.status} from ${MCP_URL}: ${errBody.slice(0, 300)}\n`
    );
    writeJsonRpcError(
      msg.id,
      -32603,
      `md2pdf MCP server returned HTTP ${response.status}`,
      errBody.slice(0, 500)
    );
    return;
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/event-stream')) {
    await consumeSseStream(response);
    return;
  }

  const bodyText = (await response.text()).trim();
  if (!bodyText) {
    return;
  }

  try {
    const parsed = JSON.parse(bodyText);
    if (parsed?.result?.protocolVersion) {
      protocolVersion = parsed.result.protocolVersion;
    }
    writeStdout(parsed);
  } catch (err) {
    process.stderr.write(`[md2pdf-mcpb] Non-JSON response from ${MCP_URL}: ${err.message}\n`);
    writeJsonRpcError(msg.id, -32603, `Invalid JSON response from md2pdf MCP server: ${err.message}`);
  }
}

// Serialize message handling in arrival order while keeping stdin flowing cleanly
let queue = Promise.resolve();

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) {
    return;
  }
  queue = queue.then(() => forwardMessage(trimmed)).catch((err) => {
    process.stderr.write(`[md2pdf-mcpb] Unhandled error: ${err.stack || err.message}\n`);
  });
});

rl.on('close', () => {
  queue.finally(() => process.exit(0));
});
