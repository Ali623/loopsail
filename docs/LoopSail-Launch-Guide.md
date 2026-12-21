# LoopSail release checklist

## Put the project in Git

Extract the source archive. Open the LoopSail directory containing package.json. Include hidden .github, .gitignore and .gitattributes files. Keep the installer and the separate example archive outside the checkout. The repository already contains all three source templates.

For a new repository, create an empty GitHub repository named LoopSail, then run these commands locally after replacing YOUR_ACCOUNT with your account or organization.

```sh
git init -b main
git add .
git status --short
git commit -m "Initial LoopSail developer preview"
git remote add origin https://github.com/YOUR_ACCOUNT/LoopSail.git
git push -u origin main
```

For an existing repository, copy the folder contents onto a new branch and review conflicts, especially existing instructions and workflow files. Keep its remote and Git history.

Suggested repository description

> A local workflow for building software with one coding assistant, repeatable checks, repair loops and reviewable evidence.

Suggested topics include developer-tools, cli, coding-agents, software-engineering, test-automation, workflow and open-source.

## Check the release

- Run `npm test`, `npm run benchmark` and `npm pack --dry-run` with Node.js 20+ and Python 3. Check skipped Bubblewrap tests. Run `node bin/loopsail.mjs demo tiny --lang c` if you have cc.
- Review CI on Linux and Windows, including the browser job. Enable private security reports. Verify your licence choice and account ownership. The source retains Apache-2.0 from the existing project.
- Run the manual GitHub Actions workflow called Build release archive. It creates a downloadable installer and checksum without publishing. For a local alternative, run `npm pack` and rename the newly created tarball to loopsail.tgz.
- Create a GitHub prerelease from the tested commit. Attach the installer, its checksum and the optional example ZIP. The release tag may contain the package version. Keep the product title and downloaded installer name stable.
- Test the release download from a new directory. Run `npx --yes ./loopsail.tgz create ledger pocket` and then `node pocket/start.mjs`.
- Check availability of the npm name and your publishing access independently before any registry launch. If the name is taken, choose a scope you own. Never advertise an unverified registry package. Keep the bin command loopsail.

## Publish the article

1. **GitHub Pages**. For a public repository choose the main branch and /docs as the Pages source. The included index.html is a static project page with a walk-through. In the page navigation, the article link opens article.html. If you edit the post, run `scripts/render-blog.sh` with Pandoc installed to refresh the HTML.
2. **DEV Community**. Paste the Markdown article into [the editor](https://dev.to/new). Add the actual repository and release links near the installer instructions after publishing the repo. Use four tags such as opensource, webdev, tooling and javascript. If the article is already online, set its original URL as canonical in the editor.
3. **LinkedIn**. Share a short recording of the failure, fix and recheck with a link to the public repository. Invite maintainers to share their own test commands. Avoid publishing private project data.

## Suggested announcement

I built LoopSail to answer a question I kept running into with coding assistants. When an agent says a feature is done, what actually passed?

The first demo deliberately fails an API test. You can watch the repair, the review request and the final verification without using an AI account. There are also Python and task API examples.

I’m looking for people to try it on small projects and tell me which step felt confusing or which check was missing.

## After launch

Track first-run completion, time to the first passing check, setup issues, skipped checks and reported regressions. Use opt-in feedback. Publish the exact demonstration commands and report failures. Do not describe the scripted benchmark as evidence of superiority over other frameworks.
