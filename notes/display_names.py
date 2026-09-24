def client_names(client):
    """Format legacy combined names without changing the encrypted record."""
    name = (client.record_name or client.preferred_name or "").strip()
    suffix = ""
    if name.endswith("[SAMPLE]"):
        name = name.removesuffix("[SAMPLE]").strip()
        suffix = " [SAMPLE]"
    if not name:
        return "Unnamed client", "Unnamed client", ("", "")
    if "," in name:
        last, first = (part.strip() for part in name.split(",", 1))
    else:
        first, _, last = name.partition(" ")
    last_first = f"{last}, {first}" if last and first else last or first
    first_last = f"{first}, {last}" if last and first else first or last
    return last_first + suffix, first_last + suffix, (last.casefold(), first.casefold())
