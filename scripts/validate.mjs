#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function readJson(relPath) {
  const fullPath = path.join(rootDir, relPath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing required file: ${relPath}`);
  }
  const raw = fs.readFileSync(fullPath, 'utf8');
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON in ${relPath}: ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Validation failed: ${message}`);
  }
}

const plugin = readJson('.claude-plugin/plugin.json');
const marketplace = readJson('.claude-plugin/marketplace.json');
const mcp = readJson('.mcp.json');
const mcpb = readJson('mcpb/manifest.json');
const pkg = readJson('package.json');

// 1. Validate plugin.json
assert(typeof plugin.name === 'string' && /^[a-z0-9-]+$/.test(plugin.name), 'plugin.json "name" must be kebab-case');
assert(typeof plugin.version === 'string' && /^\d+\.\d+\.\d+/.test(plugin.version), 'plugin.json "version" must be semver');
assert(typeof plugin.description === 'string' && plugin.description.length > 0, 'plugin.json "description" is required');

// 2. Validate .mcp.json
assert(mcp.mcpServers && mcp.mcpServers.md2pdf, '.mcp.json must define mcpServers.md2pdf');
assert(mcp.mcpServers.md2pdf.type === 'http', '.mcp.json md2pdf server must declare "type": "http"');
assert(mcp.mcpServers.md2pdf.url === 'https://md2pdf.free/mcp', '.mcp.json md2pdf url must be https://md2pdf.free/mcp');

// 3. Validate marketplace.json
assert(typeof marketplace.name === 'string' && marketplace.name.length > 0, 'marketplace.json "name" is required');
assert(Array.isArray(marketplace.plugins) && marketplace.plugins.length > 0, 'marketplace.json must list at least one plugin');
const entry = marketplace.plugins.find((p) => p.name === plugin.name);
assert(Boolean(entry), `marketplace.json must contain an entry for "${plugin.name}"`);

// 4. Validate mcpb/manifest.json
assert(mcpb.manifest_version === '0.3', 'mcpb/manifest.json manifest_version must be "0.3"');
assert(mcpb.name === plugin.name, 'mcpb/manifest.json name must match plugin.json name');
assert(mcpb.server?.type === 'node', 'mcpb/manifest.json server.type must be "node"');
assert(
  fs.existsSync(path.join(rootDir, 'mcpb', mcpb.server.entry_point)),
  `mcpb entry_point not found: mcpb/${mcpb.server.entry_point}`
);

// 5. Ensure version consistency across manifests
const versions = {
  'package.json': pkg.version,
  '.claude-plugin/plugin.json': plugin.version,
  '.claude-plugin/marketplace.json': entry.version,
  'mcpb/manifest.json': mcpb.version,
};
const uniqueVersions = new Set(Object.values(versions));
assert(
  uniqueVersions.size === 1,
  `Version mismatch across manifests: ${JSON.stringify(versions)}`
);

// 6. Ensure skills exist and have frontmatter
const skillsDir = path.join(rootDir, 'skills');
assert(fs.existsSync(skillsDir), 'skills/ directory is required');
const skillFolders = fs.readdirSync(skillsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
assert(skillFolders.length > 0, 'At least one skill directory must exist in skills/');
for (const dir of skillFolders) {
  const skillFile = path.join(skillsDir, dir.name, 'SKILL.md');
  assert(fs.existsSync(skillFile), `Missing SKILL.md in skills/${dir.name}`);
  const content = fs.readFileSync(skillFile, 'utf8');
  assert(content.startsWith('---\n'), `skills/${dir.name}/SKILL.md must start with YAML frontmatter`);
}

// 7. Ensure forbidden root files/dirs for claude.ai & Cowork compatibility are absent
assert(!fs.existsSync(path.join(rootDir, 'bin')), 'Top-level bin/ directory is not allowed for claude.ai/Cowork compatibility');
assert(!fs.existsSync(path.join(rootDir, 'CLAUDE.md')), 'Top-level CLAUDE.md is not allowed in plugin root');

console.log(`✔ All manifests, versions (v${plugin.version}), and plugin structure validated successfully.`);
