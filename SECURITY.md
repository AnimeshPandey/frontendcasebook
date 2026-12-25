# Security policy

This covers the npm packages in `packages/` (`@frontendcasebook/eslint-plugin`, `@frontendcasebook/explain`, `@frontendcasebook/vitest-env-audit` and any later `@frontendcasebook/*` package) and the site at frontendcasebook.com.

## Report a problem

Report a vulnerability privately with GitHub's form: [Report a vulnerability](https://github.com/AnimeshPandey/frontendcasebook/security/advisories/new). Please do not open a public issue for it. Include the package and version, what an attacker could do, and the smallest input that shows it.

The maintainer, Animesh Pandey, reads every report. A confirmed problem gets a fixed release, a GitHub security advisory, and credit to you if you want it.

## Supported versions

The latest published version of each package. Fixes go into a new release, not into older versions.

## What the packages do with your data

They run on your machine, read only the files you give them, and send nothing anywhere. The one network request is `@frontendcasebook/explain --url`, a HEAD request to the address you type. None of them has a runtime dependency.

Releases from 0.1.1 on are published from this repository's GitHub Actions workflows through npm trusted publishing, so each version on npm carries provenance that names the commit it was built from.
