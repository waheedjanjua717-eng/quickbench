# Quickbench

154 free online tools (image, PDF, text, developer, calculators, converters, generators, audio/video) that run entirely in the browser. No uploads, no watermarks, no sign-up.

- `site/` is the finished, ready-to-publish website (publish this folder).
- `build.mjs` regenerates `site/` from the tool files: `node build.mjs`.
- Settings (domain, AdSense) are in `site.config.json`. See `DEPLOY-GUIDE.md`.

Cloudflare Pages: connect this repo, build command empty, output directory `site`.
