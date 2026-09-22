#!/bin/sh
set -eu

mkdir -p /app/data
python manage.py migrate --noinput
python manage.py collectstatic --noinput
python manage.py bootstrap
exec gunicorn sessionscribe.wsgi:application \
  --bind 0.0.0.0:8000 \
  --workers 2 \
  --threads 2 \
  --timeout 60 \
  --access-logfile - \
  --error-logfile -

