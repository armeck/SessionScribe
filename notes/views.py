import secrets
from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.http import HttpResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.views.decorators.http import require_POST
from .forms import ClientForm, ProgressNoteForm, SnippetForm
from .icd10 import behavioral_diagnoses, diagnosis_label
from .models import Client, ProgressNote, Snippet

def health(request):
    return HttpResponse("ok", content_type="text/plain")

@login_required
def dashboard(request):
    return render(request, "notes/dashboard.html", {
        "clients": Client.objects.filter(active=True).order_by("client_code"),
        "drafts": ProgressNote.objects.filter(status="draft")[:10],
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
        if request.POST.get("confirmation") != "DELETE":
            messages.error(request, "Type DELETE exactly. The client was not deleted.")
        else:
            display_name = client.record_name or client.preferred_name or client.client_code
            client.delete()
            messages.success(request, f"{display_name} was permanently deleted.")
            return redirect("client_list")
    return render(request, "notes/client_delete.html", {"client": client, "note_count": note_count})

@login_required
def note_edit(request, pk=None):
    note = get_object_or_404(ProgressNote, pk=pk) if pk else None
    initial = {}
    client_id = request.GET.get("client")
    if not note and client_id:
        client = get_object_or_404(Client, pk=client_id)
        initial.update(client=client, diagnosis_code=client.diagnosis_code, diagnosis_description=client.diagnosis_description)
    form = ProgressNoteForm(request.POST or None, instance=note, initial=initial)
    if request.method == "POST" and form.is_valid():
        obj = form.save()
        messages.success(request, "Draft saved.")
        return redirect("note_preview", pk=obj.pk)
    snippets = {section: list(Snippet.objects.filter(active=True, section=section)) for section in "SOAP"}
    client_diagnoses = {
        str(client.pk): {"code": client.diagnosis_code, "description": client.diagnosis_description,
                         "label": diagnosis_label(client.diagnosis_code, client.diagnosis_description)}
        for client in Client.objects.filter(active=True)
    }
    return render(request, "notes/note_form.html", {"form": form, "note": note, "snippets": snippets, "diagnosis_options": behavioral_diagnoses(), "client_diagnoses": client_diagnoses})

@login_required
def note_preview(request, pk):
    note = get_object_or_404(ProgressNote, pk=pk)
    return render(request, "notes/note_preview.html", {"note": note})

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
    if request.POST.get("confirmation") != "DELETE":
        messages.error(request, "Type DELETE exactly. The note was not deleted.")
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
