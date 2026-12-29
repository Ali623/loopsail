# Release checklist

1. Run npm test and npm run benchmark in a clean checkout. Inspect skipped tests and verify all supported Windows, macOS and Linux Node LTS matrix jobs, plus browser and Linux isolation, on the protected main branch.
2. Inspect npm pack --dry-run. Keep operational documentation and runnable examples in the installer. Exclude private state, credentials and machine-specific paths.
3. Run the Build release archive workflow on the tested commit. It produces loopsail.tgz and SHA256SUMS without publishing.
4. Download the artifact and check its digest. Install with npm install -g ./loopsail.tgz in a disposable environment. Run loopsail guide, loopsail demo sample and loopsail -C sample verify.
5. With owner approval, attach the tested installer and checksum to a GitHub release. Test the download again. Verify npm name ownership separately before registry publication.

When editing docs/LoopSail-Blog.md, regenerate docs/article.html with scripts/render-blog.sh and Pandoc. Review the rendered page before merging.
