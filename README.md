# SessionScribe

A privacy-focused, LAN-first clinical progress-note application built with **Node.js, Express, TypeScript, React, and SQLite**.

## Features

- **Two clinical note formats**:
  - **Structured progress note** (default): attendance/CPT, clickable topic & intervention categories with comments, repeatable goals/outcomes and symptom rows, clinical observations, separate safety narratives, diagnosis/plan review with required rationale on changes, and follow-up.
  - **SOAP note**: Subjective, Objective, Assessment, and Plan cards with reusable one-click narrative snippets, plus treatment-plan progress and risk-assessment fields.
- No preselected clinical findings and no automated diagnosis, risk scoring, or billing-code assignment.
- Searchable FY2026 ICD-10-CM behavioral-health & psychosocial reference (988 billable F and Z55–Z65 codes) plus manual entry.
- Client primary diagnosis prefilled on new notes, plus one optional additional diagnosis.
- 30/60/90-minute presets or custom duration in minutes with automatic end-time calculation.
- Browser-native printing with a letter-sized print layout and handwritten signature/date block.
- Two-step server-tokenized deletion after the clinician confirms a successful print.
- Guarded client deletion (blocked while any session notes remain linked, plus two-step server-tokenized confirmation).
- Server-side **AES-256-GCM** application-layer encryption for client, practice, and clinical-note fields stored in SQLite (`node:sqlite`).
- Single-clinician `scrypt` password authentication with 15-minute rolling idle session expiration and `no-store` privacy headers.
- Zero analytics, advertising, cloud integrations, external fonts, or CDN assets.
- Four practice palettes (**Default**, **Dreamland**, **Fiery Ocean**, **Rustic Chic**), each with per-browser Light / Dark / Auto modes.
- Self-hosted **Atkinson Hyperlegible** typography bundled directly with the application.
- Hardened Docker deployment (`cap_drop: ALL`, `no-new-privileges:true`) for private home/practice networks.

## Secure deployment assumptions

SessionScribe is intended to remain on a trusted LAN. Do not expose its port through a router or public tunnel. Access it only from managed devices on the same private network, and use HTTPS through a trusted local reverse proxy if traffic crosses Wi-Fi or any network that is not fully controlled.

Application-layer encryption supplements—but does not replace—full-disk encryption, strong device passwords, operating-system updates, protected backups, physical security, and written practice procedures.

## Install (Docker on LAN)

1. Clone the repository:
   ```bash
   git clone git@github.com:armeck/SessionScribe.git
   cd SessionScribe
   ```
2. Create the environment file:
   ```bash
   cp .env.example .env
   ```
3. Generate a 32-byte base64 encryption key:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```
4. Set `FIELD_ENCRYPTION_KEY` in `.env`. Optionally set `SESSION_SCRIBE_PASSWORD` (12+ characters), or leave it blank to create your password on first launch via the browser setup screen.
5. Restrict `.env` permissions:
   ```bash
   chmod 600 .env
   ```
6. Start the container:
   ```bash
   docker compose up -d --build
   ```
7. Open `http://SERVER-LAN-IP:8765` from a device on the same private network.

## Encryption-key warning

`FIELD_ENCRYPTION_KEY` is required in production (`NODE_ENV=production`) to read stored client, practice, and note fields. Losing it makes stored records unrecoverable; changing it without migrating existing records also makes those records unreadable. Store a protected offline copy separate from the server.

Never commit `.env`, `data/`, database files, real client information, printed notes, or backups to GitHub. Keep the repository private.

## Local development

Requires **Node.js 22+**.

```bash
npm install
cp .env.example .env
# Optionally set FIELD_ENCRYPTION_KEY in .env to persist SQLite to ./data/sessionscribe.sqlite3
npm run dev
```

Typecheck and production build:

```bash
npm run lint
npm run build
```

## Print and deletion behavior

Browsers do not report whether paper physically emerged from a printer. After the print dialog closes, the first modal asks whether printing succeeded and the clinician wants to delete the working copy (**OK / Cancel**). Clicking **OK** marks the note printed on the server, issues a single-use deletion token, and opens a final permanent-deletion confirmation modal (**OK / Cancel**). Canceling either step retains the electronic working copy.

Client deletion also uses a two-step server-tokenized confirmation and is blocked while any session notes remain linked to the client.

## Diagnosis reference

The searchable diagnosis list (`src/data/icd10cm_behavioral_2026.json`) is derived from the official CMS April 1, 2026 ICD-10-CM order file, covering all billable F codes plus billable Z55–Z65 psychosocial-circumstance codes.
