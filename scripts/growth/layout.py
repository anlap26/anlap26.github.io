"""Shared page chrome for the Plibli growth pages (GB-249).

Pages are written into games/ with /games/ paths, exactly like the other hand-written
pages. scripts/build-games.mjs calls scripts/growth/build_growth.py? no: the growth
pages are static files committed to the repo, and build_growth.py regenerates them.
"""
import html
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
GAMES = os.path.join(ROOT, "games")
HOST = "https://anlap26.github.io"
UPDATED = "2027-01-01"
UPDATED_LABEL = "1 January 2027"

HEADER = open(os.path.join(HERE, "_header.html"), encoding="utf8").read()
FOOTER = open(os.path.join(HERE, "_footer.html"), encoding="utf8").read()


def esc(s):
    return html.escape(str(s), quote=True)


def redirect(path):
    target = "https://plibli.com" + path[len("/games"):] if path.startswith("/games/") else "https://plibli.com/"
    return (
        "<!-- plibli-redirect:start -->\n"
        f'<meta http-equiv="refresh" content="0;url={target}">\n'
        f'<script>location.replace({json.dumps(target)}+location.search+location.hash)</script>\n'
        "<!-- plibli-redirect:end -->\n"
    )


def canonical(path):
    return "https://plibli.com" + (path[len("/games"):] if path.startswith("/games/") else "/")


def crumbs(items):
    parts = ['<a href="/">Home</a>', '<span aria-hidden="true"> / </span>', '<a href="/games/">Plibli</a>']
    for label, href in items[:-1]:
        parts += ['<span aria-hidden="true"> / </span>', f'<a href="{href}">{esc(label)}</a>']
    parts += ['<span aria-hidden="true"> / </span>', f"<span>{esc(items[-1][0])}</span>"]
    return '<nav class="crumbs" aria-label="Breadcrumb">' + "".join(parts) + "</nav>"


def breadcrumb_ld(path, items):
    els = [
        {"@type": "ListItem", "position": 1, "name": "Home", "item": HOST + "/"},
        {"@type": "ListItem", "position": 2, "name": "Plibli", "item": "https://plibli.com/"},
    ]
    pos = 3
    for label, href in items[:-1]:
        els.append({"@type": "ListItem", "position": pos, "name": label, "item": canonical(href)})
        pos += 1
    els.append({"@type": "ListItem", "position": pos, "name": items[-1][0], "item": canonical(path)})
    return {"@type": "BreadcrumbList", "@id": canonical(path) + "#breadcrumb", "itemListElement": els}


def faq_ld(faqs, path):
    return {
        "@type": "FAQPage",
        "@id": canonical(path) + "#faq",
        "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs
        ],
    }


def faq_html(faqs, heading="FAQ"):
    return f'<section class="faq"><h2>{esc(heading)}</h2>\n' + "\n".join(
        f"<details><summary>{esc(q)}</summary><p>{a}</p></details>" for q, a in faqs
    ) + "\n</section>"


def related(links, heading="You might also like", anchor="related"):
    return (
        f'<!-- related:start --><section class="related-pages gr-related" aria-labelledby="{anchor}-h"><h2 id="{anchor}-h">{esc(heading)}</h2><nav class="related">'
        + "".join(f'<a href="{href}">{esc(label)}</a>' for href, label in links)
        + "</nav></section><!-- related:end -->"
    )


def page(*, path, title, description, keywords, main, ld, scripts=(), styles=(), crumb_items=(), og_type="website", footer_note="", updated=None, updated_label=None):
    canon = canonical(path)
    graph = [
        {
            "@type": "WebPage",
            "@id": canon + "#webpage",
            "url": canon,
            "name": title,
            "description": description,
            "isPartOf": {"@id": "https://plibli.com/#website"},
            "inLanguage": "en",
            "dateModified": updated or UPDATED,
            "breadcrumb": {"@id": canon + "#breadcrumb"},
        },
        breadcrumb_ld(path, list(crumb_items)),
    ] + ld
    ldjson = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False)
    style_links = "\n".join(f'<link rel="stylesheet" href="{s}">' for s in ["/games/styles.css", "/games/growth/growth.css", *styles])
    script_tags = "\n".join(scripts)
    footer = FOOTER.replace(
        "Wish calculator last updated 25 December 2026.",
        footer_note or f"Page updated {updated_label or UPDATED_LABEL}.",
    )
    return f"""<!doctype html>
<html lang="en">
<head>
{redirect(path)}<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(description)}">
<meta name="keywords" content="{esc(keywords)}">
<link rel="canonical" href="{canon}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta name="theme-color" content="#07080f">
<meta property="og:type" content="{og_type}">
<meta property="og:site_name" content="Plibli">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(description)}">
<meta property="og:url" content="{canon}">
<meta property="og:image" content="https://plibli.com/icon-512.png">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="{esc(title)}">
<meta name="twitter:description" content="{esc(description)}">
<link rel="icon" href="/games/favicon.ico" sizes="16x16 32x32">
<link rel="icon" href="/games/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/games/apple-touch-icon.png">
<link rel="manifest" href="/games/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@420;560;700&family=Oxanium:wght@600;700;800&display=swap" rel="stylesheet">
{style_links}
<script type="application/ld+json">{ldjson}</script>
{HEADER}<main id="content" class="shell gr-page">
{crumbs(list(crumb_items))}
{main}
</main>
{footer}
<script data-goatcounter="https://plibli.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
{script_tags}
</body>
</html>
"""


def write_page(path, content):
    rel = path.strip("/")
    out = os.path.join(GAMES, rel[len("games/"):] if rel.startswith("games/") else rel, "index.html")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf8") as f:
        f.write(content)
    return out
