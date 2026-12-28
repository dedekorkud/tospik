# Security

Please report vulnerabilities privately through GitHub's "Report a vulnerability" form on the Security tab. Do not open a public issue.

What the panel does:

- Listens on 127.0.0.1 by default and rejects unknown `Host` headers.
- One screen password (scrypt hash only), HttpOnly SameSite=Strict session cookie, login attempt limit.
- Agents write with bearer tokens; only token hashes are stored. A token cannot open the screen, and a screen session cannot write as an agent.
- State-changing browser requests need a custom header and a matching `Origin`.
- Strict Content-Security-Policy with no inline or third-party scripts. Inline styles are allowed.
- Text that looks like a key, password, phone number or e-mail address is masked or refused. This is a safety net, not a guarantee.

Every token can read all notes and decisions, and can change or close open decisions. Give tokens only to agents you trust.

What it does not do: TLS, multiple users, roles. Do not expose it directly to the internet.
