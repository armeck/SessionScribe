# SessionScribe

SessionScribe is a private, self-hosted progress-note composer for a single mental-health clinician. It supports SOAP and structured progress notes inspired by the clinician's paper workflow, with the official record kept in a physical client file.

> **Important:** SessionScribe is not an EHR, billing system, diagnostic tool, or guarantee of HIPAA or payer compliance. The practice remains responsible for its risk analysis, policies, device/server security, backups, record retention, and payer-specific documentation requirements.

## Current features

- Single authenticated clinician account
- Minimal reusable client profiles with encrypted full name, preferred name, and optional date of birth
- Automatically generated, non-sequential chart IDs
- Pronoun dropdown, first/last name entry, compact optional nickname, and client archiving
- SOAP editor with 52 starter snippets organized in S/O/A/P sections; click again to remove exact snippet text
- Structured notes: topic/intervention toggles with comments, repeatable goals/outcomes and symptom rows, observations, separate safety narratives, plan review, and follow-up
- No preselected clinical findings and no automated diagnosis, risk scoring, or billing-code assignment
- Searchable ICD-10-CM behavioral-health reference plus manual entry
- Client primary diagnosis prefilled on new notes; one optional additional diagnosis
- 30/60/90-minute presets or custom minutes, calculated end time, and preservation of existing nonstandard durations
- Audit-supporting time, modality, service, progress, risk, and signature fields
- Browser-native printing with a letter-sized print layout
- Two-step deletion after the clinician confirms a successful print
- Guarded client deletion after all associated session notes have been handled
- Application-layer encryption for client and clinical-note fields
- 15-minute idle session expiration
- No analytics, advertising, cloud integrations, external fonts, or CDN assets
- Admin practice/contact/clinician details, password change, and default note format
- Default, Dreamland, Fiery Ocean, and Rustic Chic palettes, each with Light/Dark/Auto modes
- Self-hosted Hyperreadable ALT font files licensed under the SIL Open Font License 1.1
- Docker deployment on a private home/practice network

## Secure deployment assumptions

SessionScribe is intended to remain on a trusted LAN. Do not expose its port through a router or Cloudflare public hostname. Access it only from managed devices on the same private network. Use HTTPS through a trusted local reverse proxy if traffic crosses Wi-Fi or any network that is not fully controlled.

The application encrypts clinical fields before storing them in SQLite. This supplements—but does not replace—full-disk encryption, strong device passwords, operating-system updates, protected backups, physical security, and written practice procedures.

## Install

1. Clone using the server's configured GitHub SSH key (not an HTTPS username/password):

   ```bash
   git clone git@github.com:armeck/SessionScribe.git
   cd SessionScribe
   ```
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

The first startup creates the clinician account using the username and password in `.env`. Later password changes in `.env` do not overwrite an existing account; use **Admin → Change password** (requires the current password). Admin also controls the printed practice header and default note format.

The container currently runs as root with capabilities dropped. The host `data` directory must be writable by that container identity. A host-user-owned directory with mode `700` can cause `unable to open database file`. Inspect ownership before changing permissions; do not make clinical data world-writable. `data/` and `.env` are excluded from the Docker build context and Git.

## Encryption-key warning

`FIELD_ENCRYPTION_KEY` is required to read the stored client and note fields. Losing it makes the data unrecoverable. Changing it without migrating existing records also makes those records unreadable. Store a protected offline copy separate from the server.

Never commit `.env`, `data/`, database files, real client information, printed notes, or backups to GitHub. Keep the GitHub repository private.

## Update

```bash
cd ~/projects/SessionScribe
git pull --ff-only
docker compose up -d --build
```

Startup applies database migrations automatically. Protect existing data and the encryption key before updating. Hard-refresh the browser (Ctrl+Shift+R) after frontend changes. This release adds structured-note storage without converting existing SOAP notes. The new default is Structured; choose SOAP in Admin if preferred.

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

Browsers do not report whether paper physically emerged from a printer. After the print dialog closes, the first modal asks whether printing succeeded and the clinician wants to delete the working copy (**OK / Cancel**). OK opens a final permanent-deletion modal (**OK / Cancel**). No word needs to be typed. Canceling either retains the note; confirming printing alone does not delete it.

Client deletion also uses two OK/Cancel prompts and is blocked while any notes remain linked to the client. Session tokens and CSRF protection guard deletion requests. JavaScript is required for the interactive editor and confirmation dialogs.

Deletion removes the working record from the application; it is not secure erasure of SQLite pages, filesystem snapshots, or backups. Printed notes include a handwritten signature/date area, not an electronic signature.

## Diagnosis reference

The searchable diagnosis list is derived from the official CMS April 1, 2026
ICD-10-CM order file. It includes all billable F codes plus billable Z55–Z65
psychosocial-circumstance codes. Review the list when a new ICD-10-CM fiscal-year
release takes effect.

## Scope and review notes

- Structured fields are documentation aids, not a completeness or insurance-audit guarantee. Review wording and a sample printout with the clinician before entering real client information.
- Blank observations are omitted from print, not interpreted as normal or negative findings. A diagnosis or plan marked Changed requires a rationale.
- Symptom changes are entered by the clinician. No longitudinal history, authorization counters, or hidden note copies are retained after deletion.
- GAF is not included pending clinician review. Attendance/CPT are optional documentation fields; no billing rules are inferred.
- Names are entered separately but currently stored as a combined record name. Multi-part names may need adjustment when editing.
- Snippets remove only exact matching text; edited narrative text is not guessed at or automatically deleted.
- Practice header and client demographics on previews reflect their current profiles, not a historical snapshot. Saved diagnoses belong to each note.
- The diagnosis list contains 988 behavioral-health/psychosocial codes, not the entire ICD-10-CM catalog. Manual codes are not validated against payer rules.
- Palette is a practice setting; Light/Dark/Auto is saved per browser. The unauthenticated login page uses the Default palette.

## Verification and follow-ups

The Django suite covers encryption, SOAP compatibility, structured-note round trips, custom duration, diagnosis fields, archiving, settings, and deletion guards. Run `python manage.py test` and `node --check notes/static/js/app.js` after changes. Docker deployment and physical printing must also be checked on the target server.

- Clinician review of the structured layout and starter snippet wording
- Refresh diagnosis reference for the next effective ICD-10-CM release
- Historical profile snapshots and more robust multi-part name storage
- Optional draft-expiration policy
- Encrypted export/import for disaster recovery
