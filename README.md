# SessionScribe

SessionScribe is a private, self-hosted SOAP progress-note composer for a single mental-health clinician. It creates consistent, print-ready progress notes while keeping the official record in a physical client file.

> **Important:** SessionScribe is not an EHR, billing system, diagnostic tool, or guarantee of HIPAA or payer compliance. The practice remains responsible for its risk analysis, policies, device/server security, backups, record retention, and payer-specific documentation requirements.

## MVP features

- Single authenticated clinician account
- Minimal reusable client profiles with encrypted full name, preferred name, and optional date of birth
- Automatically generated, non-sequential chart IDs
- Pronoun selection for consistent narrative language
- SOAP note editor with configurable snippets
- Curated common ICD-10-CM behavioral-health codes plus manual entry
- Audit-supporting time, modality, service, progress, risk, and signature fields
- Browser-native printing with a letter-sized print layout
- Two-step deletion after the clinician confirms a successful print
- Guarded client deletion after all associated session notes have been handled
- Application-layer encryption for client and clinical-note fields
- 15-minute idle session expiration
- No analytics, advertising, cloud integrations, external fonts, or CDN assets
- Light, dark, and automatic color schemes
- Self-hosted Hyperreadable ALT font files licensed under the SIL Open Font License 1.1
- Docker deployment on a private home/practice network

## Secure deployment assumptions

SessionScribe is intended to remain on a trusted LAN. Do not expose its port through a router or Cloudflare public hostname. Access it only from managed devices on the same private network. Use HTTPS through a trusted local reverse proxy if traffic crosses Wi-Fi or any network that is not fully controlled.

The application encrypts clinical fields before storing them in SQLite. This supplements—but does not replace—full-disk encryption, strong device passwords, operating-system updates, protected backups, physical security, and written practice procedures.

## Install

1. Copy the repository to the Ubuntu server.
2. Create the environment file:

   ```bash
   cp .env.example .env
   ```

3. Generate secrets:

   ```bash
   python3 -c 'import secrets; print(secrets.token_urlsafe(48))'
   python3 -c 'from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())'
   ```

4. Put the generated values and a unique 12+ character clinician password in `.env`.
5. Restrict the file:

   ```bash
   chmod 600 .env
   ```

6. Start the application:

   ```bash
   docker compose up -d --build
   ```

7. Open `http://SERVER-LAN-IP:8765` from a device on the same private network.

The first startup creates the clinician account using the username and password in `.env`. Later password changes in `.env` do not overwrite an existing account; change an existing password through Django's password-change command or the local admin interface.

## Encryption-key warning

`FIELD_ENCRYPTION_KEY` is required to read the stored client and note fields. Losing it makes the data unrecoverable. Changing it without migrating existing records also makes those records unreadable. Store a protected offline copy separate from the server.

Never commit `.env`, `data/`, database files, real client information, printed notes, or backups to GitHub. Keep the GitHub repository private.

## Update

```bash
git pull
docker compose up -d --build
```

## Backup

If the app is used only as a temporary working-note tool and notes are deleted after printing, decide whether database backups are appropriate at all. A backup containing undeleted drafts is another copy of ePHI that must be protected and included in the practice's retention/deletion procedures.

If backups are enabled, stop the container or use SQLite's online backup mechanism, encrypt the backup independently, restrict access, and test restoration without using real client data.

## Development

```bash
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
export DJANGO_SECRET_KEY=development-only
export FIELD_ENCRYPTION_KEY="$(python -c 'from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())')"
export SESSION_SCRIBE_PASSWORD=a-long-development-password
mkdir -p data
python manage.py migrate
python manage.py bootstrap
python manage.py runserver
```

Run tests with:

```bash
python manage.py test
```

## Print and deletion behavior

Browsers do not report whether paper physically emerged from a printer. After the system print dialog closes, SessionScribe asks whether the note printed successfully. If the clinician answers yes, a second page requires typing `DELETE` before the electronic working copy is removed. Closing or canceling either prompt retains the note.

## Diagnosis reference

The searchable diagnosis list is derived from the official CMS April 1, 2026
ICD-10-CM order file. It includes all billable F codes plus billable Z55–Z65
psychosocial-circumstance codes. Review the list when a new ICD-10-CM fiscal-year
release takes effect.

## Planned follow-ups

- Clinician-reviewed default snippet library
- Expandable ICD-10-CM behavioral-health dataset sourced from current CMS files
- Configurable practice header and printed-note wording
- Optional draft-expiration policy
- Encrypted export/import for disaster recovery
