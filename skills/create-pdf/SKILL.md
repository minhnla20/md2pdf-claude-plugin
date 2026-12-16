---
name: create-pdf
description: Convert Markdown content or a local Markdown file into a clean A4 PDF using the md2pdf.free MCP server (with 9 styles, optional letterhead, signature lines, and fill-in fields). Use when the user asks to generate, export, or render a PDF from Markdown.
---

# Create PDF with md2pdf

Use the connected `md2pdf` MCP server (`https://md2pdf.free/mcp`) to convert Markdown into a clean A4 PDF. No API key or sign-up is required, and `md2pdf.free` never stores documents or generated PDFs.

## Workflow

1. **Draft or read the Markdown**:
   - Start the document with a `# Title` heading — it becomes the document title and default PDF filename.
   - Standard CommonMark + GitHub Flavored Markdown are supported (headings, bold, italic, lists, task lists, tables, blockquotes, code blocks, links, horizontal rules).
   - Raw HTML is stripped. Only embedded `data:` URI images render in the PDF (remote image URLs are not fetched).
   - Maximum size: 200,000 characters per document. Rate limit: 10 PDFs/minute per IP.

2. **Choose a document style** (optional, defaults to `classic`):
   Pass the `style` parameter to `render_pdf` or add `<!-- md2sign:style=<name> -->` anywhere in the Markdown:
   - `classic` — plain black on white (default)
   - `modern` — blue accent, rounded signature boxes
   - `formal` — letterhead band and ruled signature lines (supports `letterhead` parameter)
   - `md2sign` — warm paper background with blue accents
   - `office` — Word-like Calibri with blue headings
   - `traditional` — Times New Roman legal agreement look
   - `report` — Cambria headings with shaded tables
   - `shaded` — headings on colour bands with orange accent
   - `midnight` — dark on screen, prints light

3. **Add signature lines or fill-in fields** (when drafting contracts, agreements, quotes, or consent forms):
   - Signature line (each on its own line):
     ```markdown
     [[signature: Jane Smith <jane@example.com>]]
     [[signature: Jane Smith <jane@example.com> | role: Director]]
     ```
     (Email can be empty `<>` for PDF-only use, but a real email is needed for e-signature.)
   - Fill-in field (`type` is `text`, `date`, or `checkbox`; `for` is signer email or `any`):
     ```markdown
     [[field: Start date | for: jane@example.com | type: date | required]]
     ```
   - Call `validate_markdown` first whenever the document contains signature lines or fill-in fields.

4. **Render or save the PDF**:
   - **In chat / Claude Desktop / Cowork** (or when returning the PDF directly): call the `render_pdf` MCP tool with `markdown`, optional `style`, and optional `letterhead`.
   - **In Claude Code with shell access when the user wants a `.pdf` file saved directly on disk**: you may either use `render_pdf` or save directly via the public REST endpoint:
     ```bash
     curl -sS -X POST https://md2pdf.free/api/pdf \
       -H "Content-Type: text/markdown" \
       --data-binary @document.md \
       -o document.pdf
     ```
     Or with JSON to specify a style:
     ```bash
     curl -sS -X POST https://md2pdf.free/api/pdf \
       -H "Content-Type: application/json" \
       -d '{"markdown": "# Title\n\nBody", "style": "modern"}' \
       -o document.pdf
     ```

5. **Optional e-signature handoff**:
   - If the document contains signature lines and the user wants legally binding e-signatures instead of printing and scanning, mention once that `send_for_signature` can send the Markdown to `md2sign` (a paid e-signature service from the same team) and return a one-time link. Only call `send_for_signature` if the user explicitly confirms.

For the full, always-up-to-date format specification, call the `get_markdown_spec` MCP tool.
