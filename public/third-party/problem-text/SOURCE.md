# Daily problem text dependencies (2026-11-20)

Installed locally with exact direct versions and npm lock integrity; no CDN/runtime dependency downloads. Upstream source modules are used unmodified. KaTeX core/auto-render/CSS and its bundled fonts are loaded only when rich daily statements are shown; markdown-it parses Markdown and DOMPurify sanitizes untrusted HTML before KaTeX renders trusted generated DOM. No OJ code, solutions, credentials or third-party data APIs are imported.

Original license files below are copied byte for byte from the installed npm packages, not relicensed as project code. KaTeX and markdown-it are MIT; DOMPurify's Apache-2.0 alternative is selected (the full upstream dual-license file is preserved). New runtime transitives and the two CLI-only transitives argparse/commander are also recorded; @types/trusted-types is optional type material. Entities here is markdown-it's nested 8.x dependency, not the already installed root 7.x package. The browser includes only the dependency graph reachable from its imports; CLI tools and TypeScript declarations are not embedded in page scripts.

Project changes are confined to local TeX delimiter protection, an HTML allowlist, bounded formula rendering, native-source-preserving sample fences and page styling. No upstream source file is modified. Source commits for direct packages are npm gitHead values; all resolved package archives and integrity hashes are in package-lock.json. Official sources: https://github.com/KaTeX/KaTeX ; https://github.com/markdown-it/markdown-it ; https://github.com/cure53/DOMPurify .

| Package | Version | License | Source commit / archive pin | Original notice | SHA256 |
|---|---|---|---|---|---|
| katex | 0.19.1 | MIT | 8000fbd4e29cca2c0cb1e88b745af3ed2f436b66 | [katex-LICENSE.txt](./katex-LICENSE.txt) | 766ccc1f306c885aa45542a9846bbd0a505b27a0374f146778171c2254ce18e3 |
| markdown-it | 15.0.3 | MIT | a8c00d474ec9b304fad9b71c16d6fa8b4909279e | [markdown-it-LICENSE.txt](./markdown-it-LICENSE.txt) | 792c48c5a849a15fdf9e37e8bcf9e6d1dd13b32b46c642a748a0a46a9919d473 |
| dompurify | 3.4.18 | (MPL-2.0 OR Apache-2.0) | 37abc335c6a0aad2ac4f9dce6bd256d40c17acc4 | [dompurify-LICENSE.txt](./dompurify-LICENSE.txt) | cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30 |
| entities | 8.1.0 | BSD-2-Clause | npm lock integrity | [entities-LICENSE.txt](./entities-LICENSE.txt) | cb992345949ccd6e8394b2cd6c465f7b897c864f845937dbf64e8997f389e164 |
| linkify-it | 6.1.0 | MIT | npm lock integrity | [linkify-it-LICENSE.txt](./linkify-it-LICENSE.txt) | 95e3f7f0e81e9b4940cdfaa1956aaff5e4dfd2fb1565041e7c78eb9a606f23e3 |
| mdurl | 2.1.0 | MIT | npm lock integrity | [mdurl-LICENSE.txt](./mdurl-LICENSE.txt) | 6b6a356c4337e2446841f30f3cdf7e7023af8c5260b5e347c0f987b9f6aa2644 |
| punycode.js | 2.3.1 | MIT | npm lock integrity | [punycode.js-LICENSE.txt](./punycode.js-LICENSE.txt) | 483acb265f182907d1caf6cff9c16c96f31325ed23792832cc5d8b12d5f88c8a |
| uc.micro | 3.0.0 | MIT | npm lock integrity | [uc.micro-LICENSE.txt](./uc.micro-LICENSE.txt) | 483acb265f182907d1caf6cff9c16c96f31325ed23792832cc5d8b12d5f88c8a |
| argparse | 3.0.4 | PSF-2.0 | npm lock integrity | [argparse-LICENSE.txt](./argparse-LICENSE.txt) | ab745c5061d1dea43a3885e5b4b6befc7e983954954775c5736debeefcdfd89b |
| commander | 15.1.0 | MIT | npm lock integrity | [commander-LICENSE.txt](./commander-LICENSE.txt) | 04512a63dce4d2d506ad612dc0bd7681ccf6e3655f7b6eaef7dfac8323d1ec0b |
| @types/trusted-types | 2.0.7 | MIT | npm lock integrity | [types-trusted-types-LICENSE.txt](./types-trusted-types-LICENSE.txt) | c2cfccb812fe482101a8f04597dfc5a9991a6b2748266c47ac91b6a5aae15383 |
