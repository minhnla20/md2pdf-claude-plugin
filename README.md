# md2pdf Claude Plugin

A standard [Claude Plugin](https://code.claude.com/docs/en/plugins/overview) and [MCPB Desktop Extension](https://github.com/modelcontextprotocol/mcpb) for the free hosted **md2pdf** MCP server at [https://md2pdf.free/#agents](https://md2pdf.free/#agents).

Turn Markdown into clean A4 PDFs with **no sign-up, no API key, and nothing stored** — supporting 9 document styles, signature lines, fill-in fields, and optional e-signature handoff via `md2sign`.

## Features

- **Remote Streamable HTTP MCP Server** (`.mcp.json`): Connects directly to `https://md2pdf.free/mcp` across Claude Code, Claude Desktop (Cowork), and claude.ai.
- **Built-in Claude Skills**:
  - `/md2pdf:create-pdf` — Draft, style, and render Markdown documents to A4 PDFs (or save directly to disk via `curl` in Claude Code).
  - `/md2pdf:validate-pdf` — Validate Markdown syntax, title, style, signature lines, and fill-in fields before rendering or sending for e-signature.
- **MCPB Desktop Extension (`.mcpb`)**: Zero-dependency Node.js stdio-to-Streamable-HTTP bridge packaged as a 1-click `.mcpb` bundle for Claude Desktop and MCPB-compatible clients.
- **Automated CI/CD**: GitHub Actions workflows validate manifests, run bridge tests, and build both `.zip` (Claude Plugin) and `.mcpb` (MCP Bundle) release artifacts with SHA-256 checksums.

## MCP Tools Exposed

| Tool | Description |
| --- | --- |
| `get_markdown_spec` | Fetch the full Markdown specification, styles, signature syntax, and limits |
| `validate_markdown` | Check Markdown for title, style, signature lines, and formatting issues |
| `render_pdf` | Render Markdown as an A4 PDF in one of 9 styles (`classic`, `modern`, `formal`, `md2sign`, `office`, `traditional`, `report`, `shaded`, `midnight`) |
| `send_for_signature` | Optionally send a document with signature lines to [md2sign](https://md2sign.com) for legally binding e-signature |

## Installation

### 1. Claude Code (via Marketplace)

```bash
/plugin marketplace add Passgenix/md2pdf-claude-plugin
/plugin install md2pdf@md2pdf-marketplace
```

Or test locally from a cloned copy:

```bash
claude --plugin-dir ./md2pdf-claude-plugin
```

### 2. Claude.ai / Cowork (via `.zip`)

1. Download `md2pdf-claude-plugin-v<version>.zip` from [GitHub Releases](../../releases).
2. In Claude Desktop (Cowork) or claude.ai, open **Settings → Plugins → Add → Upload plugin** and upload the `.zip` file.

### 3. Claude Desktop (via `.mcpb`)

1. Download `md2pdf-v<version>.mcpb` from [GitHub Releases](../../releases).
2. Open **Claude Desktop → Settings → Extensions** and install the `.mcpb` file (or double-click it) for one-click setup.

## Repository Structure

```text
md2pdf-claude-plugin/
├── .claude-plugin/
│   ├── plugin.json          # Standard Claude Plugin manifest
│   └── marketplace.json     # Self-hosted Claude Code marketplace catalog
├── .mcp.json                # Streamable HTTP MCP server config (https://md2pdf.free/mcp)
├── skills/
│   ├── create-pdf/SKILL.md  # /md2pdf:create-pdf skill
│   └── validate-pdf/SKILL.md# /md2pdf:validate-pdf skill
├── mcpb/
│   ├── manifest.json        # MCPB v0.3 bundle manifest
│   ├── .mcpbignore
│   └── server/index.js      # Zero-dependency stdio-to-Streamable-HTTP bridge
├── scripts/
│   ├── validate.mjs         # Manifest, version & structure validator
│   ├── test-bridge.mjs      # Bridge unit/integration tests
│   └── build.mjs            # Builds dist/*.zip, dist/*.mcpb & SHA256SUMS.txt
└── .github/workflows/
    ├── ci.yml               # Validate, test & build on push/PR
    └── release.yml          # Publish .zip & .mcpb on v* tags
```

## Development & Building Locally

Requires Node.js >= 18 and `zip`.

```bash
# Validate manifests and plugin layout
npm run validate

# Optional: validate with Claude Code CLI
claude plugin validate --strict .

# Run MCPB bridge tests
npm test

# Build dist/md2pdf-claude-plugin-v*.zip and dist/md2pdf-v*.mcpb
npm run build
```

## Releasing

1. Update `"version"` in `package.json`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, and `mcpb/manifest.json`.
2. Commit and push a matching semver tag:
   ```bash
   git tag v1.0.0
   git push origin main --tags
   ```
3. GitHub Actions automatically validates, tests, builds `.zip` + `.mcpb` + `SHA256SUMS.txt`, and publishes a GitHub Release.

## License

[MIT](LICENSE)
