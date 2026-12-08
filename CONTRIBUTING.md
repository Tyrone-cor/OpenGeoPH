# Contributing

Use Node LTS and the pinned pnpm version. Install with the lockfile and run `pnpm check` from the root. Husky installs local commit hooks on installation in a Git checkout. Use four spaces and Conventional Commits such as `fix(api): preserve province filtering`. Keep the API, dataset adapters and SDK changes covered by focused tests.

Data corrections need an official PSA publication, legal basis or other verifiable public evidence. Include the quarter, code and expected relationship. Update normalization or source evidence and regression tests. Preserve immutable past snapshots.

Use the issue and pull-request templates when a repository remote is configured. Never include credentials or personal addresses in reports. See [security reporting](SECURITY.md) for confidential issues.

The manually triggered Release Please workflow prepares a semantic software release PR. A maintainer may separately run it with publishing enabled after review and merge. It does not publish the SDK. For the SDK, verify package-name availability, ownership of the npm scope, built contents, version and explicit publication authorization. See [SDK publishing instructions](packages/sdk/README.md). Dataset quarters follow their own review and activation process.
