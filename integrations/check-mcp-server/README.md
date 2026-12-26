# Check MCP server

Checks that your MCP server answers after each release. It can also add a status badge to your README. Free, no account needed for the check.

```yaml
# .github/workflows/check-mcp-server.yml
name: Check MCP server
on:
  release:
    types: [published]
  workflow_dispatch:
permissions: {}
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: rmencke2/check-mcp-server@v1
        with:
          url: https://example.com/mcp
```

The job fails when your server does not answer three checks in a row. A server that asks for a login passes.

**If a workflow creates your releases**, for example with release-please or semantic-release, GitHub does not start this one. Add the `check` job to that workflow instead, with `needs:` and the name of the job that makes the release.

**If the release also starts your deployment**, run the check after it. Otherwise it can test the old version. Add the `check` job to the deployment workflow, with `needs:` and the name of your deploy job.

## Add the badge

Replace the job with this one. It has two permissions more, and `add-badge` is on:

```yaml
jobs:
  check:
    runs-on: ubuntu-latest
    permissions:
      contents: write
      pull-requests: write
    steps:
      - uses: rmencke2/check-mcp-server@v1
        with:
          url: https://example.com/mcp
          add-badge: true
```

The action opens one pull request in your repository. It never changes your main branch itself, and it never opens the pull request again if you close it. GitHub only lets it do so when "Allow GitHub Actions to create and approve pull requests" is on, under Settings, Actions, General. If it is off, you get a link to open the pull request yourself.

The badge needs a listing on Influzer.ai with the same address. [Find your listing](https://www.influzer.ai/mcp/badge) or [submit your server](https://www.influzer.ai/mcp/submit). Both are free.

## Inputs

| Name | Default | |
| --- | --- | --- |
| `url` | required | Public https address of your server. Do not put a key in it. |
| `fail-on-down` | `true` | Set to `false` to get a warning instead of a failed job. |
| `add-badge` | `false` | Open a pull request that adds the badge. |
| `listing` | | Only when several listings use the same address. |

Outputs: `status` (`working`, `needs-login`, `down` or `unknown`), `tool-count`, `listing`, `badge` and `pull-request`.

## What it sends

It sends your server's address to influzer.ai, which makes the check. For a listed server the result also shows on its public listing and badge. The GitHub token is used only for the pull request and only sent to GitHub. If Influzer.ai can't be reached, the job passes with a warning.

The check says whether your server answers. It is not a security review.
