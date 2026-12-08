# Contributing

Use Node LTS and the pinned pnpm version. Install with the lockfile and run `pnpm check` from the root. Husky installs local commit hooks on installation in a Git checkout. Use four spaces and Conventional Commits such as `fix(api): preserve province filtering`. Keep the API, dataset adapters and SDK changes covered by focused tests.

Data corrections need an official PSA publication, legal basis or other verifiable public evidence. Include the quarter, code and expected relationship. Update normalization or source evidence and regression tests. Preserve immutable past snapshots.

Use the issue and pull-request templates when a repository remote is configured. Never include credentials or personal addresses in reports. See [security reporting](SECURITY.md) for confidential issues.

## Software releases

Release Please reads Conventional Commits on `main` and opens or updates a release PR. The PR updates the changelog, version manifest and all workspace package versions together. The existing `0.1.0` changelog is the baseline. A `feat` commit increments the minor version, a `fix` increments the patch version, and a breaking change increments the major version. Keep squash-merge titles in Conventional Commits format so Release Please can read them.

1. In the GitHub repository, enable **Settings → Actions → General → Allow GitHub Actions to create and approve pull requests**. The workflow uses the built-in `GITHUB_TOKEN`.
2. Review the release PR and approve its workflow runs in the merge box if GitHub asks. Merge the PR once CI passes.
3. In **Actions → Release Please → Run workflow**, select `main` and enable **Publish the tag and GitHub release for a merged release PR**. The workflow publishes the merged version as a tag such as `v0.2.0` and a GitHub release. Run it with the checkbox cleared to refresh the proposal manually.

The first generated changelog compares the next tag with `v0.1.0`. To make that comparison available, tag the baseline commit once and push the tag:

```sh
git tag v0.1.0 d119e26f42ce8e5515e0e2dfd54799e2206daa0e
git push origin v0.1.0
```

SDK publication follows the [SDK publishing instructions](packages/sdk/README.md). Dataset quarters follow their own review and activation process.
