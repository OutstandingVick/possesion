# Lighthouse (mobile, production build, `next start`)

| Page     | Performance | Accessibility | Best practices | SEO | TBT   | LCP   |
| -------- | ----------- | ------------- | -------------- | --- | ----- | ----- |
| `/`      | 93          | 100           | 100            | 100 | 80 ms | 3.2 s |
| `/lobby` | 95          | 100           | 100            | 100 | 40 ms | 3.0 s |
| `/build` | 92          | 100           | 100            | 100 | 30 ms | 3.3 s |

Lighthouse 12, `--form-factor=mobile`, headless Chrome. web3.js and the wallet adapter load lazily
(on first signature / balance read / "Connect wallet"), keeping first-load JS at 117 kB.
