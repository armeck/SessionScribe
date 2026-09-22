from django.contrib import admin
from .models import Client, ProgressNote, Snippet

admin.site.register(Client)
admin.site.register(ProgressNote)
admin.site.register(Snippet)

