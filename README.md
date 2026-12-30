# Replace Token

GitHub Action for replacing tokens in files using variables supplied by the GitHub Actions `vars` context.

The action does not call GitHub APIs or require a PAT. Add `VARS_JSON: ${{ toJSON(vars) }}` to the step and provide the files to process.

## Inputs

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `Filespath` | Yes | | Directory containing files to process. |
| `Filename` | Yes | | File name or extension to match, such as `parameters.json` or `.json`. |
| `tokenprefix` | No | `#{` | Prefix used for tokens. |
| `tokensuffix` | No | `}#` | Suffix used for tokens. |
| `casesensitive` | No | `true` | Set to `false` to match token names without case sensitivity. |

## Basic usage

```yaml
permissions:
  contents: read

jobs:
  replace:
    runs-on: ubuntu-latest
    environment: dev

    steps:
      - uses: actions/checkout@v4

      - name: Replace tokens
        env:
          VARS_JSON: ${{ toJSON(vars) }}
        uses: vinayaja/replace-token@v1
        with:
          Filespath: ${{ github.workspace }}/files
          Filename: ".json"
```

`toJSON(vars)` includes variables available to the workflow from repository, organization, and the selected environment. The action uses the variables passed through `VARS_JSON`; it does not fetch them through GitHub APIs.

## Case sensitivity

Token matching is case-sensitive by default:

```yaml
with:
  casesensitive: "true"
```

To allow `#{app_name}#` to match a variable named `APP_NAME`, set:

```yaml
with:
  casesensitive: "false"
```

## Custom token delimiters

For tokens such as `{APPLICATION}`:

```yaml
- name: Replace tokens
  env:
    VARS_JSON: ${{ toJSON(vars) }}
  uses: vinayaja/replace-token@v1
  with:
    Filespath: ${{ github.workspace }}/files
    Filename: ".json"
    tokenprefix: "{"
    tokensuffix: "}"
```

## Example tokenized file

```json
{
  "parameters": {
    "apiName": {
      "value": "#{APINAME}#"
    }
  }
}
```

## Runtime

The action runs on GitHub Actions' `node24` runtime.
