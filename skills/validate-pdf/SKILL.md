---
name: validate-pdf
description: Validate a Markdown document for md2pdf PDF rendering and md2sign e-signature compatibility (checks title, style, signature lines, fill-in fields, and syntax issues with line numbers). Use when checking a Markdown document before generating a PDF or sending for signature.
---

# Validate Markdown for md2pdf

Use the `validate_markdown` tool from the `md2pdf` MCP server (`https://md2pdf.free/mcp`) to inspect a Markdown document before rendering it to PDF or sending it for e-signature.

## Steps

1. Read the Markdown content provided by the user (or from the referenced `.md` file).
2. Call `validate_markdown` with the full `markdown` string.
3. Summarize the validation result clearly:
   - Detected document title and active style
   - Signature lines and signers found (names, roles, emails)
   - Whether a PDF can be rendered cleanly
   - Any syntax warnings or e-signature issues (including line numbers)
4. If problems are found, propose exact fixes and offer to re-validate or render the PDF once fixed.
