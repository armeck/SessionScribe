import secrets
import json
from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import PasswordChangeForm
from django.contrib.auth import update_session_auth_hash
from django.conf import settings
from django.http import HttpResponse, Http404
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.views.decorators.http import require_POST
from .forms import ClientForm, PracticeProfileForm, ProgressNoteForm, SnippetForm
from .icd10 import behavioral_diagnoses, diagnosis_label
from .models import Client, PracticeProfile, ProgressNote, Snippet
from .structured import StructuredForm, row_formsets, print_sections
from .display_names import client_names

def health(request):
    return HttpResponse("ok", content_type="text/plain")

@login_required
def dashboard(request):
    if "draft" in request.GET:
        try:
            draft_id = int(request.GET["draft"])
        except (ValueError, TypeError):
            raise Http404("Choose a draft note.")
        note = get_object_or_404(ProgressNote, pk=draft_id, status="draft")
        return redirect("note_preview", pk=note.pk)
    clients = list(Client.objects.filter(active=True))
    for client in clients:
        client.dashboard_label, _, client.dashboard_sort = client_names(client)
    clients.sort(key=lambda client: (*client.dashboard_sort, client.client_code))
    drafts = list(ProgressNote.objects.filter(status="draft").select_related("client"))
    for note in drafts:
        _, note.dashboard_label, (last, first) = client_names(note.client)
        note.dashboard_sort = (first, last, note.client.client_code, -note.service_date.toordinal(), note.pk)
    drafts.sort(key=lambda note: note.dashboard_sort)
    return render(request, "notes/dashboard.html", {
        "clients": clients,
        "drafts": drafts,
    })


@login_required
def admin_settings(request):
    profile = PracticeProfile.load()
    if not profile.clinician_name and settings.PROVIDER_NAME != "Provider Name":
        profile.clinician_name = settings.PROVIDER_NAME
    if not profile.credentials and settings.PROVIDER_CREDENTIALS:
        profile.credentials = settings.PROVIDER_CREDENTIALS

    profile_form = PracticeProfileForm(instance=profile, prefix="profile")
    password_form = PasswordChangeForm(request.user, prefix="password")

    if request.method == "POST" and request.POST.get("action") == "profile":
        profile_form = PracticeProfileForm(request.POST, instance=profile, prefix="profile")
        if profile_form.is_valid():
            profile_form.save()
            messages.success(request, "Practice settings saved.")
            return redirect("admin_settings")
    elif request.method == "POST" and request.POST.get("action") == "password":
        password_form = PasswordChangeForm(request.user, request.POST, prefix="password")
        if password_form.is_valid():
            user = password_form.save()
            update_session_auth_hash(request, user)
            messages.success(request, "Password changed. You remain signed in on this device.")
            return redirect("admin_settings")

    return render(request, "notes/admin_settings.html", {
        "profile_form": profile_form,
        "password_form": password_form,
        "icd_version": "FY2026 ICD-10-CM (effective April 1–September 30, 2026)",
    })

@login_required
def client_list(request):
    return render(request, "notes/client_list.html", {"clients": Client.objects.all().order_by("client_code")})

@login_required
def client_edit(request, pk=None):
    client = get_object_or_404(Client, pk=pk) if pk else None
    form = ClientForm(request.POST or None, instance=client)
    if request.method == "POST" and form.is_valid():
        form.save()
        messages.success(request, "Client saved.")
        return redirect("client_list")
    return render(request, "notes/client_form.html", {"form": form, "title": "Edit client" if client else "New client", "diagnosis_options": behavioral_diagnoses()})

@login_required
def client_delete(request, pk):
    client = get_object_or_404(Client, pk=pk)
    note_count = client.notes.count()
    if request.method == "POST":
        if note_count:
            messages.error(request, "This client still has session notes and cannot be deleted.")
            return redirect("client_delete", pk=pk)
        expected = request.session.get(f"delete_client_{pk}")
        if not expected or not secrets.compare_digest(request.POST.get("token", ""), expected) or request.POST.get("confirmation") != "confirmed":
            messages.error(request, "Deletion was not confirmed. The client was not deleted.")
        else:
            display_name = client.record_name or client.preferred_name or client.client_code
            client.delete()
            request.session.pop(f"delete_client_{pk}", None)
            messages.success(request, f"{display_name} was permanently deleted.")
            return redirect("client_list")
    token = secrets.token_urlsafe(24)
    request.session[f"delete_client_{pk}"] = token
    return render(request, "notes/client_delete.html", {"client": client, "note_count": note_count, "token": token})

@login_required
def note_edit(request, pk=None):
    note = get_object_or_404(ProgressNote, pk=pk) if pk else None
    initial = {"note_format": PracticeProfile.load().default_note_format} if not note else {}
    client_id = request.GET.get("client")
    if not note and client_id:
        client = get_object_or_404(Client, pk=client_id)
        initial.update(client=client, diagnosis_code=client.diagnosis_code, diagnosis_description=client.diagnosis_description)
    form = ProgressNoteForm(request.POST or None, instance=note, initial=initial)
    mode = note.note_format if note else request.POST.get("note_format", initial.get("note_format"))
    values = note.structured_values if note else {}
    structured = StructuredForm(request.POST if request.method == "POST" and mode == "structured" else None, initial=values, prefix="structured")
    rows = row_formsets(request.POST if request.method == "POST" and mode == "structured" else None, values)
    if request.method == "POST":
        valid = form.is_valid()
        if mode == "structured":
            valid = structured.is_valid() and valid
            for _, _, formset in rows:
                valid = formset.is_valid() and valid
        if valid:
            obj = form.save(commit=False)
            if mode == "structured":
                payload = dict(structured.cleaned_data)
                for key, _, formset in rows:
                    payload[key] = [{k: v for k, v in row.items() if k != "DELETE"} for row in formset.cleaned_data if row and not row.get("DELETE")]
                obj.structured_data = json.dumps(payload)
            obj.save()
            messages.success(request, "Draft saved.")
            return redirect("note_preview", pk=obj.pk)
    snippets = {section: list(Snippet.objects.filter(active=True, section=section)) for section in "SOAP"}
    client_diagnoses = {
        str(client.pk): {"code": client.diagnosis_code, "description": client.diagnosis_description,
                         "label": diagnosis_label(client.diagnosis_code, client.diagnosis_description)}
        for client in Client.objects.filter(active=True)
    }
    return render(request, "notes/note_form.html", {"form": form, "note": note, "snippets": snippets, "diagnosis_options": behavioral_diagnoses(), "client_diagnoses": client_diagnoses, "structured": structured, "row_groups": rows})

@login_required
def note_preview(request, pk):
    note = get_object_or_404(ProgressNote, pk=pk)
    return render(request, "notes/note_preview.html", {"note": note, "structured_sections": print_sections(note.structured_values) if note.note_format == "structured" else []})

@login_required
@require_POST
def print_confirmed(request, pk):
    note = get_object_or_404(ProgressNote, pk=pk)
    note.status = "printed"
    note.printed_at = timezone.now()
    note.save(update_fields=["status", "printed_at", "updated_at"])
    token = secrets.token_urlsafe(24)
    request.session[f"delete_note_{pk}"] = token
    return render(request, "notes/delete_confirm.html", {"note": note, "token": token})

@login_required
@require_POST
def note_delete(request, pk):
    note = get_object_or_404(ProgressNote, pk=pk)
    expected = request.session.get(f"delete_note_{pk}")
    if not expected or not secrets.compare_digest(request.POST.get("token", ""), expected):
        messages.error(request, "Deletion confirmation expired. The note was not deleted.")
        return redirect("note_preview", pk=pk)
    if request.POST.get("confirmation") != "confirmed":
        messages.error(request, "Deletion was not confirmed. The note was not deleted.")
        return render(request, "notes/delete_confirm.html", {"note": note, "token": expected})
    note.delete()
    request.session.pop(f"delete_note_{pk}", None)
    messages.success(request, "The electronic working copy was permanently deleted.")
    return redirect("dashboard")

@login_required
def snippet_list(request):
    section_names = {"S": "Subjective", "O": "Objective", "A": "Assessment", "P": "Plan"}
    sections = [
        {
            "code": code,
            "name": section_names[code],
            "snippets": Snippet.objects.filter(section=code).order_by("sort_order", "label"),
        }
        for code in "SOAP"
    ]
    return render(request, "notes/snippet_list.html", {"sections": sections})

@login_required
def snippet_edit(request, pk=None):
    snippet = get_object_or_404(Snippet, pk=pk) if pk else None
    form = SnippetForm(request.POST or None, instance=snippet)
    if request.method == "POST" and form.is_valid():
        form.save()
        messages.success(request, "Snippet saved.")
        return redirect("snippet_list")
    return render(request, "notes/form.html", {"form": form, "title": "Edit snippet" if snippet else "New snippet"})
