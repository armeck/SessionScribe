# Security policy

SessionScribe processes highly sensitive clinical information. Report suspected vulnerabilities privately to the repository owner; do not open a public issue containing client information, screenshots, logs, database files, configuration values, or reproduction data derived from actual sessions.

## Operational baseline

- Keep the repository private.
- Keep the service restricted to the private LAN.
- Never expose port 8765 directly to the internet.
- Use managed, encrypted client devices with automatic screen locking.
- Patch the host OS, Docker Engine, browser, and application dependencies.
- Protect `.env`, the database volume, any backups, and the physical server.
- Do not put ePHI into Git commits, GitHub issues, test fixtures, logs, or support messages.
- Review access and deletion procedures as part of the practice's HIPAA security risk analysis.

## Logging

The application does not intentionally log note contents. Reverse proxies and container platforms should be configured not to log query strings, request bodies, cookies, or rendered pages.

