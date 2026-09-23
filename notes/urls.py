from django.urls import path
from . import views

urlpatterns = [
    path("health/", views.health, name="health"),
    path("", views.dashboard, name="dashboard"),
    path("settings/", views.admin_settings, name="admin_settings"),
    path("clients/", views.client_list, name="client_list"),
    path("clients/new/", views.client_edit, name="client_new"),
    path("clients/<int:pk>/", views.client_edit, name="client_edit"),
    path("clients/<int:pk>/delete/", views.client_delete, name="client_delete"),
    path("notes/new/", views.note_edit, name="note_new"),
    path("notes/<int:pk>/edit/", views.note_edit, name="note_edit"),
    path("notes/<int:pk>/", views.note_preview, name="note_preview"),
    path("notes/<int:pk>/printed/", views.print_confirmed, name="print_confirmed"),
    path("notes/<int:pk>/delete/", views.note_delete, name="note_delete"),
    path("snippets/", views.snippet_list, name="snippet_list"),
    path("snippets/new/", views.snippet_edit, name="snippet_new"),
    path("snippets/<int:pk>/", views.snippet_edit, name="snippet_edit"),
]
