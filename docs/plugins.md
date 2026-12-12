# MycoMind plugins

MycoMind supports local **MCP servers over stdio**. Connected servers are available to the Codex agent in new runs.

## GitHub

Use **Connect GitHub** on the Plugins page. MycoMind uses the existing GitHub CLI authentication on this Mac (`gh auth status`); no additional token is requested or copied into MycoMind. If it is not authenticated, run `gh auth login` in Terminal and try again.

Available read-only tools:

- List repositories visible to the signed-in account
- Search repositories and source code
- View repository metadata
- List issues and pull requests

The GitHub MCP server invokes the local `gh` CLI. It does not write, merge, delete or publish repository content.

## Google Drive

Google Drive uses the official Google Drive API with a local desktop OAuth flow. To connect:

1. In [Google Cloud Console](https://console.cloud.google.com/auth/clients), create or select a project.
2. Enable the [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com).
3. Create an OAuth client with application type **Desktop app**. If the consent screen is in Testing mode, add the Google account you will use as a test user.
4. Paste the OAuth client ID and secret into the Google Drive card in MycoMind and choose **Connect Google Drive**.
5. Sign in to Google and approve the Drive read-only scope.

MycoMind's loopback redirect URI is `http://127.0.0.1:4326`. Google desktop OAuth supports loopback redirects; the app uses PKCE and state validation. The client secret and refresh token are stored in macOS Keychain, not in SQLite or project files. Access tokens are refreshed as needed.

Available read-only tools:

- Search Drive by filename or full text
- List recently modified files
- Get file metadata and Drive links
- Read Google Docs as text, Google Sheets as CSV, and supported text files (1 MB limit)

The connector requests only `drive.readonly`. It cannot create, modify, share or trash Drive files.

## Other MCP servers

Open **Plugins** and add a trusted local MCP server with its executable, arguments and required environment-variable names. MycoMind stores the names, not secret values. The values must already be available in the MycoMind API process environment.

## Security and limitations

- Adding and connecting a generic MCP server executes the configured local command. Only connect servers you trust.
- GitHub uses the local `gh` credential store. Google OAuth credentials and refresh tokens use macOS Keychain.
- Plugin results are untrusted content. The agent is instructed to prefer read-only discovery and obtain confirmation before destructive or externally visible actions.
- Built-in GitHub and Drive tools are read-only. Additional providers require an MCP server or a dedicated adapter.
- A connected integration's tools are wired into Codex MCP configuration. A live model run invoking the integrations still requires an end-to-end agent test; local MCP connection and tool calls can be tested independently.
