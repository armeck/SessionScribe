# Fictional sample clients

To populate the server database with 25 sample clients after updating the image:

```bash
cd ~/projects/SessionScribe
git pull --ff-only
docker compose up -d --build
docker compose exec sessionscribe python manage.py seed_sample_clients
```

Each name ends in `[SAMPLE]`. Reserved chart IDs are `DEMO-001` through `DEMO-025`.
All are active so they appear in the new-note picker. They contain invented names,
birth dates, optional nicknames, varied pronouns, and example diagnoses from the
app's bundled reference. Some have no diagnosis to exercise manual selection.
These combinations are fictional UI fixtures, not clinical examples or recommendations.

The command creates no session notes. Rerunning skips existing chart IDs without
overwriting any edits or existing clients. Deleted sample profiles are recreated
if the command is run again. It never runs automatically on container startup.

Remove samples using Clients → Delete (two confirmations). A client with linked
notes cannot be deleted until those notes have been handled through the app.
