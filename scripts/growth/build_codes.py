#!/usr/bin/env python3
"""Builds codes pages for small and new Roblox games.

Every code listed here was published by the game's own developer on the official
Roblox game page (description) or in an official Roblox event post for that game.
Rewards are shown only when the developer's own text states them.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import page, write_page, faq_html, faq_ld, related, esc, GAMES  # noqa: E402

CHECKED = "2 January 2027"
CHECKED_ISO = "2027-01-02"
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "small_codes.json")
COPY_SCRIPT = '<script>(function(){if(window.__plibliCodeCopy)return;window.__plibliCodeCopy=1;function status(){var n=document.getElementById("code-copy-status");if(n)return n;n=document.createElement("div");n.id="code-copy-status";n.className="sr";n.setAttribute("role","status");n.setAttribute("aria-live","polite");document.body.appendChild(n);return n;}function mark(btn,code){var label=btn.querySelector(".code-copy-label");btn.classList.add("is-copied");if(label)label.textContent="Copied!";btn.setAttribute("aria-label","Copied! "+code);status().textContent="Copied "+code;clearTimeout(btn._timer);btn._timer=setTimeout(function(){btn.classList.remove("is-copied");if(label)label.textContent="Copy";btn.setAttribute("aria-label","Copy code "+code);},1600);}function fallback(code){var ta=document.createElement("textarea");ta.value=code;ta.setAttribute("readonly","");ta.style.position="fixed";ta.style.left="-9999px";document.body.appendChild(ta);ta.focus();ta.select();var ok=false;try{ok=document.execCommand("copy");}catch(e){ok=false;}document.body.removeChild(ta);return ok;}document.addEventListener("click",function(e){var btn=e.target&&e.target.closest?e.target.closest(".code-copy"):null;if(!btn)return;var code=btn.getAttribute("data-copy")||"";var done=function(){mark(btn,code);};if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(code).then(done).catch(function(){if(fallback(code))done();});}else if(fallback(code))done();});})();</script>'


def game_url(g):
    return f"https://www.roblox.com/games/{g['place']}"


def code_items(g):
    out = []
    for c in g["codes"]:
        reward = esc(c["reward"]) if c.get("reward") else "Reward not stated in the developer's post"
        note = f' <em>{esc(c["source"])}</em>' if c.get("source") else ""
        out.append(
            f'<li><div class="code-line"><span class="code-pill"><code>{esc(c["code"])}</code>'
            f'<button type="button" class="code-copy" data-copy="{esc(c["code"])}" aria-label="Copy code {esc(c["code"])}"><span class="code-copy-label">Copy</span></button></span>{' <span class="codes-new-badge">NEW</span>' if c.get("isNew") else ''}</div>'
            f'<span class="code-reward">{reward}{note}</span></li>'
        )
    return "\n".join(out)


def build_game(g, all_games):
    path = f"/games/codes/{g['slug']}/"
    name = g["name"]
    n = len(g["codes"])
    faqs = g["faqs"]
    others = [(f"/games/codes/{o['slug']}/", f"{o['name']} codes") for o in all_games if o["slug"] != g["slug"]]
    sources = "".join(f'<li>{s}</li>' for s in g["sources"])
    old = ""
    if g.get("old"):
        old = "<section><h2>Codes the developer lists as old</h2><p>" + esc(g["old"]) + "</p></section>"
    main = f"""<section class="codes-hero">
  <div class="codes-hero-copy">
    <p class="codes-kicker">Roblox codes from the developer</p>
    <h1>{esc(name)} codes (January 2027)</h1>
    <p class="codes-hero-stats"><span class="codes-count">{n} code{"s" if n != 1 else ""} from official posts</span> <span class="codes-checked">Checked {CHECKED}</span></p>
  </div>
</section>

<p class="lede">{g["lede"]}</p>

<section><div class="section-head"><h2>Codes published by the developer</h2><span>checked {CHECKED}</span></div>
<ul class="codes gr-codes">{code_items(g)}</ul>
<p class="offer-src gr-source">Plibli lists only codes that {esc(g["developer"])} posted on the official Roblox page or in an official Roblox event for the game. Codes from other sites are not copied here. Developers can retire codes at any time, so a code can stop working after the check date.</p>
</section>

{old}

<section>
  <h2>About {esc(name)}</h2>
  {g["about"]}
  <div class="table-wrap"><table class="gr-table"><tbody>
    <tr><td>Developer</td><td>{esc(g["developer"])}</td></tr>
    <tr><td>Created on Roblox</td><td>{esc(g["created"])}</td></tr>
    <tr><td>Genre</td><td>{esc(g["genre"])}</td></tr>
    <tr><td>Visits (Roblox, {CHECKED})</td><td>{g["visits"]}</td></tr>
    <tr><td>Players in game ({CHECKED})</td><td>about {g["playing"]}</td></tr>
  </tbody></table></div>
</section>

<section>
  <h2>How to redeem codes in {esc(name)}</h2>
  <ol class="gr-steps">{"".join(f"<li>{s}</li>" for s in g["redeem"])}</ol>
  <p><a class="cta slim" href="{game_url(g)}" rel="nofollow noopener" target="_blank">Open {esc(name)} on Roblox</a></p>
</section>

<section>
  <h2>Where new {esc(name)} codes come from</h2>
  {g["where"]}
  <ul>{sources}</ul>
</section>

<section>
  <h2>If a code does not work</h2>
  <ul>
    <li>Check the spelling and capital letters. Copy the code with the Copy button to avoid typos.</li>
    <li>Remove spaces before or after the code.</li>
    <li>Some codes need you to like the game, join the developer's Roblox group or reach a level first.</li>
    <li>Event codes can expire when the event ends. If a code from an older event fails, it has probably been retired.</li>
    <li>Restart the game after an update, then try again.</li>
  </ul>
</section>

{faq_html(faqs)}
{related([("/games/codes/", "All game codes"), ("/games/codes/blox-fruits-codes/", "Blox Fruits codes"), *others, ("/games/roblox-username-generator/", "Roblox username generator"), ("/games/guess-the-game/", "Daily puzzle: Guess the game")], "You might also like")}
{COPY_SCRIPT}"""
    canon = "https://plibli.com/codes/" + g["slug"] + "/"
    ld = [
        {"@type": "Article", "@id": canon + "#article", "headline": f"{name} codes (January 2027)", "description": g["description"], "dateModified": CHECKED_ISO, "datePublished": "2027-01-01", "author": {"@type": "Organization", "name": "Plibli", "url": "https://plibli.com/"}, "publisher": {"@type": "Organization", "name": "Plibli", "url": "https://plibli.com/"}, "mainEntityOfPage": canon},
        {"@type": "ItemList", "name": f"{name} codes from the developer, checked {CHECKED}", "numberOfItems": n, "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": c["code"], "description": c.get("reward") or "Reward not stated by the developer"} for i, c in enumerate(g["codes"])]},
        faq_ld(faqs, path),
    ]
    html = page(
        path=path,
        title=g["title"],
        description=g["description"],
        keywords=g["keywords"],
        main=main,
        ld=ld,
        styles=[],
        updated=CHECKED_ISO,
        updated_label=CHECKED,
        crumb_items=[("Codes", "/games/codes/"), (f"{name} codes", path)],
        og_type="article",
    )
    html = html.replace('<main id="content" class="shell gr-page">', '<main id="content" class="shell gr-page codes-page">')
    print(write_page(path, html))


def build_hub(games):
    path = "/games/codes/roblox/"
    cards = "".join(
        f'<a class="gr-card" href="/games/codes/{g["slug"]}/"><strong>{esc(g["name"])} codes</strong><span>{esc(g["card"])}</span><small>{len(g["codes"])} code{"s" if len(g["codes"]) != 1 else ""} · checked {CHECKED}</small></a>'
        for g in games
    )
    faqs = [
        ("Which Roblox codes does Plibli list for new games?", "Only codes that the game's own developer published on the official Roblox game page or in an official Roblox event post for that game. Each page names the post it came from and shows the date it was checked."),
        ("Why are some codes from other sites missing?", "Code lists on other sites sometimes include codes that have expired or were never real. To avoid listing a code that does not work, Plibli only repeats what the developer itself posted."),
        ("How often are these codes checked?", "The check date is shown on every page. Pages are rechecked against the official Roblox page and event posts when the developer updates the game."),
        ("Do Roblox codes expire?", "Yes. Developers can retire codes, and event codes often end with the event. If a code fails, check the troubleshooting tips on the game's page."),
    ]
    main = f"""<section>
  <div class="gr-hero">
    <p class="gr-kicker">New and growing Roblox games</p>
    <h1>Roblox codes for new games (January 2027)</h1>
    <p class="gr-lead">Codes for newer Roblox games, taken only from what each developer posted on the official Roblox game page or in an official Roblox event. Every page shows the source and the date it was checked.</p>
    <p class="gr-meta"><span>{len(games)} games</span><span>Checked {CHECKED}</span></p>
  </div>
</section>

<section aria-labelledby="rg-h"><div class="section-head"><h2 id="rg-h">Pick a game</h2><span>{len(games)} games</span></div>
<div class="gr-cards">{cards}</div>
</section>

<section>
  <h2>Why these games</h2>
  <p>Big code sites cover the largest Roblox games within hours, but newer games often wait days for a careful list, and copied lists can carry expired codes. The games here were created on Roblox between September and December 2026 and already have thousands of players at the same time. For each one, the developer posted at least one code on its own official Roblox page or event, so the codes can be checked at the source.</p>
</section>

<section>
  <h2>How Plibli checks these codes</h2>
  <ol class="gr-steps">
    <li>Open the official Roblox page of the game and read the description written by the developer.</li>
    <li>Read the official Roblox event posts for the game, where developers often announce update codes.</li>
    <li>List a code only if it appears in one of those official texts, and quote the reward only if the developer states it.</li>
    <li>Mark codes the developer itself calls old, and add the check date.</li>
  </ol>
  <p>Plibli does not redeem-test codes. For the bigger games, see <a href="/games/codes/blox-fruits-codes/">Blox Fruits codes</a> and the <a href="/games/codes/">game codes hub</a>, which use a two-tracker check.</p>
</section>

<section>
  <h2>How Roblox game codes usually work</h2>
  <p>Most Roblox games put a Codes box in the shop, the settings menu or a side button. You paste the code, press Redeem, and the reward is added to your account. Codes are usually not case-sensitive in Roblox games, but typing them exactly as posted avoids mistakes. Some codes only work for players who liked the game or joined the developer's group.</p>
</section>

{faq_html(faqs)}
{related([("/games/codes/", "All game codes"), ("/games/codes/blox-fruits-codes/", "Blox Fruits codes"), ("/games/roblox-username-generator/", "Roblox username generator"), ("/games/guess-the-game/", "Daily puzzle: Guess the game"), ("/games/which-genshin-character-are-you/", "Quiz: Which Genshin character are you?"), ("/games/links/", "Plibli links from TikTok and Shorts")], "You might also like")}
"""
    ld = [
        {"@type": "CollectionPage", "@id": "https://plibli.com/codes/roblox/#collection", "name": "Roblox codes for new games", "url": "https://plibli.com/codes/roblox/"},
        {"@type": "ItemList", "name": "New Roblox games with codes from the developer", "numberOfItems": len(games), "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": f"{g['name']} codes", "url": f"https://plibli.com/codes/{g['slug']}/"} for i, g in enumerate(games)]},
        faq_ld(faqs, path),
    ]
    html = page(
        path=path,
        title="Roblox Codes for New Games (January 2027): Codes from the Developers | Plibli",
        description="Roblox codes for new and growing games such as Throw An Egg Into Space, Half Ragdoll and Don't Get Kicked, taken only from the developers' official Roblox posts.",
        keywords="roblox codes, new roblox games codes, roblox codes january 2027, throw an egg into space codes, half ragdoll codes, don't get kicked codes",
        main=main,
        ld=ld,
        updated=CHECKED_ISO,
        updated_label=CHECKED,
        crumb_items=[("Codes", "/games/codes/"), ("Roblox codes for new games", path)],
    )
    print(write_page(path, html))


if __name__ == "__main__":
    games = json.load(open(DATA, encoding="utf8"))
    for g in games:
        build_game(g, games)
    build_hub(games)
