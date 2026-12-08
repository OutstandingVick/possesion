# Possession docs

Fumadocs site for Possession. `pnpm docs` from the repo root runs it on http://localhost:3100.

- Content: `content/docs/**/*.mdx`
- Program reference is generated from the IDL: `pnpm --filter @possession/docs gen:program` (also runs before `build`)
- Code samples in `examples/` are typechecked: `pnpm --filter @possession/docs check:examples`
- Env: `NEXT_PUBLIC_APP_URL` (demo link), `NEXT_PUBLIC_DOCS_URL` (sitemap/OG base)
