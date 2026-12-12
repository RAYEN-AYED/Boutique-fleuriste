"""Tests de bout en bout de Corolle (Playwright, Chromium).

Lancement :  python tests/test_e2e.py
Chaque scénario est joué en desktop (1440x900) et en mobile (390x844, tactile).
À la fin de chaque scénario : aucune erreur console et aucun débordement horizontal.
"""
import re
import sys
import time
from datetime import datetime
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
URL = (ROOT / "index.html").as_uri()
FORMATS = {
    "desktop": dict(viewport={"width": 1440, "height": 900}),
    "mobile": dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2),
}
SCENARIOS = []


def scenario(title):
    def deco(fn):
        SCENARIOS.append((title, fn))
        return fn
    return deco


def is_mobile(page):
    return page.viewport_size["width"] < 800


def tap(page, locator):
    locator.scroll_into_view_if_needed()
    if is_mobile(page):
        locator.tap()
    else:
        locator.click()


def n_items(page):
    return page.evaluate("Corolle.state.atelier.items.length")


def wait_items(page, n, timeout=6000):
    page.wait_for_function(f"Corolle.state.atelier.items.length === {n}", timeout=timeout)


def click_stem(page, uid):
    page.wait_for_timeout(900)  # fin de l'animation de pousse
    pos = page.evaluate(f"Corolle.engine().screenPos({uid})")
    page.mouse.click(pos["x"], pos["y"])


def go(page, section):
    page.evaluate(f"document.getElementById('{section}').scrollIntoView()")
    page.wait_for_timeout(300)


def drag(page, src, dst, dx=0, dy=0):
    """Glisser-déposer au pointeur (souris), de src vers dst."""
    src.scroll_into_view_if_needed()
    a = src.bounding_box()
    page.mouse.move(a["x"] + a["width"] / 2, a["y"] + a["height"] / 2)
    page.mouse.down()
    b = dst.bounding_box()
    tx, ty = b["x"] + b["width"] / 2 + dx, b["y"] + b["height"] / 2 + dy
    for k in range(1, 13):
        page.mouse.move(a["x"] + a["width"] / 2 + (tx - a["x"] - a["width"] / 2) * k / 12,
                        a["y"] + a["height"] / 2 + (ty - a["y"] - a["height"] / 2) * k / 12)
        page.wait_for_timeout(15)
    page.mouse.up()


def fill_cart_and_open(page, preset="aube"):
    go(page, "boutique")
    tap(page, page.locator(f'#shop button[data-act="add"][data-id="{preset}"]'))
    tap(page, page.locator("#cartBtn"))
    expect(page.locator("#cart")).to_be_visible()


# ---------------------------------------------------------------- Scénarios
@scenario("Chargement : titre, fleur animée, compteurs, atelier 3D, boutique et kanban affichés")
def t_load(page):
    expect(page).to_have_title(re.compile("Corolle"))
    expect(page.locator("h1")).to_contain_text("parlent")
    assert page.locator("#heroBloom .petal").count() > 30
    page.locator(".hero__stats").scroll_into_view_if_needed()
    expect(page.locator(".hero .count").first).to_have_text(re.compile(r"^12\s480$"), timeout=4000)
    assert page.evaluate("!!Corolle.engine()"), "moteur 3D absent"
    expect(page.locator("#viewer canvas")).to_have_count(1)
    assert page.locator("#palette .flower").count() == 10
    assert page.locator("#shop .product").count() == 8
    expect(page.locator("#shop .art3d").first).to_be_attached(timeout=15000)
    assert page.locator("#kanban .order").count() == 8
    assert page.locator("#stockGrid .sitem").count() == 10
    assert page.locator("#wheel .arc").count() >= 10


@scenario("Aucun débordement horizontal sur toute la page")
def t_overflow(page):
    for sec in ["accueil", "atelier", "boutique", "saisons", "commandes", "stock", "chiffres"]:
        go(page, sec)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), sec


@scenario("Thème clair / sombre mémorisé après rechargement")
def t_theme(page):
    html = page.locator("html")
    start = html.get_attribute("data-theme")
    tap(page, page.locator("#themeBtn"))
    other = "dark" if start == "light" else "light"
    expect(html).to_have_attribute("data-theme", other)
    page.reload()
    expect(page.locator("html")).to_have_attribute("data-theme", other)
    tap(page, page.locator("#themeBtn"))
    expect(page.locator("html")).to_have_attribute("data-theme", start)


@scenario("Navigation : liens d'ancre et menu mobile")
def t_nav(page):
    if is_mobile(page):
        expect(page.locator("#nav")).not_to_be_in_viewport()
        page.locator("#menuBtn").tap()
        expect(page.locator("#menuBtn")).to_have_attribute("aria-expanded", "true")
        page.wait_for_timeout(450)
    page.locator('#nav a[href="#stock"]').click()
    page.wait_for_timeout(1200)
    expect(page.locator("#stock h2")).to_be_in_viewport()
    if is_mobile(page):
        expect(page.locator("#menuBtn")).to_have_attribute("aria-expanded", "false")


@scenario("Atelier : glisser-déposer de fleurs dans le vase 3D")
def t_dnd(page):
    go(page, "atelier")
    drag(page, page.locator('#palette .flower[data-id="rose"] .flower__icon'), page.locator("#dropzone"))
    wait_items(page, 1)
    drag(page, page.locator('#palette .flower[data-id="eucalyptus"] .flower__icon'), page.locator("#dropzone"))
    wait_items(page, 2)
    expect(page.locator("#stemCount")).to_have_text("2 tiges")
    expect(page.locator('#palette .flower[data-id="rose"] .qty')).to_have_text("1")
    expect(page.locator("#compList .comp")).to_have_count(2)
    drag(page, page.locator('#palette .flower[data-id="lys"] .flower__icon'), page.locator("#atelier .sec-head h2"))
    page.wait_for_timeout(300)
    assert n_items(page) == 2


@scenario("Atelier : ajout (+), prix, harmonie, la composition grandit, retrait et vider")
def t_atelier_buttons(page):
    go(page, "atelier")
    for fid in ["tulipe", "tulipe", "tulipe", "gypsophile", "eucalyptus", "anemone", "anemone"]:
        tap(page, page.locator(f'#palette .flower[data-id="{fid}"] .plus'))
    wait_items(page, 7)
    expect(page.locator("#atelierTotal")).to_have_text("25,5 DT")
    expect(page.locator("#tips li.ok")).to_have_count(4)
    tap(page, page.locator('#palette .flower[data-id="renoncule"] .plus'))
    tap(page, page.locator('#palette .flower[data-id="renoncule"] .plus'))
    expect(page.locator("#tips li.ok")).to_have_count(5)
    expect(page.locator("#harmony")).to_have_text("100", timeout=3000)
    expect(page.locator("#harmonyLabel")).to_have_text("Somptueux")
    # retrait par la liste de composition
    tap(page, page.locator('#compList .comp[data-id="tulipe"] [data-act="minus"]'))
    wait_items(page, 8)
    expect(page.locator('#compList .comp[data-id="tulipe"] b')).to_have_text("2")
    tap(page, page.locator('#compList .comp[data-id="tulipe"] [data-act="plusg"]'))
    wait_items(page, 9)
    tap(page, page.locator("#clearBtn"))
    wait_items(page, 0)
    expect(page.locator("#addBouquetBtn")).to_be_disabled()


@scenario("Atelier : toucher une fleur en 3D, changer sa couleur et la supprimer")
def t_select(page):
    go(page, "atelier")
    for fid in ["rose", "eucalyptus", "gypsophile"]:
        page.locator(f'#palette .flower[data-id="{fid}"] .plus').click()
    wait_items(page, 3)
    page.locator("#stage").scroll_into_view_if_needed()
    uid = page.evaluate("Corolle.state.atelier.items.find(i => i.id === 'rose').uid")
    click_stem(page, uid)
    expect(page.locator("#selPanel")).to_be_visible()
    expect(page.locator("#selName")).to_contain_text("Rose")
    page.locator('#selColors [data-c="#F2D06B"]').click()
    assert page.evaluate(f"Corolle.state.atelier.items.find(i => i.uid === {uid}).color") == "#F2D06B"
    expect(page.locator('#compList .comp[data-id="rose"]')).to_contain_text("jaune")
    page.locator("#selDelete").click()
    wait_items(page, 2)
    expect(page.locator("#selPanel")).to_be_hidden()
    expect(page.locator('#compList .comp[data-id="rose"]')).to_have_count(0)


@scenario("Atelier : couleur choisie dans la palette avant d'ajouter")
def t_colors(page):
    go(page, "atelier")
    dot = page.locator('#palette .flower[data-id="tulipe"] .dot[data-ci="5"]')
    tap(page, dot)
    expect(dot).to_have_attribute("aria-checked", "true")
    assert n_items(page) == 0
    tap(page, page.locator('#palette .flower[data-id="tulipe"] .plus'))
    wait_items(page, 1)
    assert page.evaluate("Corolle.state.atelier.items[0].color") == "#6E3E8E"
    expect(page.locator("#compList .comp").first).to_contain_text("violet")
    page.reload()
    expect(page.locator('#palette .flower[data-id="tulipe"] .dot[data-ci="5"]')).to_have_attribute("aria-checked", "true")


@scenario("Atelier : vue de dessus, placement d'une fleur au glisser et mémorisation")
def t_top(page):
    go(page, "atelier")
    for fid in ["rose", "rose", "pivoine", "eucalyptus", "eucalyptus"]:
        page.locator(f'#palette .flower[data-id="{fid}"] .plus').click()
    wait_items(page, 5)
    page.locator("#stage").scroll_into_view_if_needed()
    tap(page, page.locator('#viewSeg [data-view="top"]'))
    expect(page.locator('#viewSeg [data-view="top"]')).to_have_attribute("aria-selected", "true")
    expect(page.locator("#viewHint")).to_contain_text("dessus")
    page.wait_for_timeout(1500)
    uid = page.evaluate("Corolle.state.atelier.items.find(i => i.id === 'pivoine').uid")
    a = page.evaluate(f"Corolle.engine().screenPos({uid})")
    box = page.locator("#viewer").bounding_box()
    tx, ty = box["x"] + box["width"] * 0.22, box["y"] + box["height"] * 0.5
    page.mouse.move(a["x"], a["y"]); page.mouse.down()
    for k in range(1, 11):
        page.mouse.move(a["x"] + (tx - a["x"]) * k / 10, a["y"] + (ty - a["y"]) * k / 10)
        page.wait_for_timeout(20)
    page.mouse.up()
    p = page.evaluate(f"Corolle.state.atelier.items.find(i => i.uid === {uid}).p")
    assert p and p["x"] < -0.3, p
    page.reload()
    p2 = page.evaluate(f"Corolle.state.atelier.items.find(i => i.uid === {uid}).p")
    assert p2 == p, (p, p2)
    tap(page, page.locator('#viewSeg [data-view="3d"]'))
    expect(page.locator('#viewSeg [data-view="3d"]')).to_have_attribute("aria-selected", "true")


@scenario("Atelier : emballage (type, couleurs libres, ruban), carte, surprise, réarranger, sauvegarde")
def t_atelier_options(page):
    go(page, "atelier")
    tap(page, page.locator("#surpriseBtn"))
    wait_items(page, 13, 8000)
    tap(page, page.locator('#wrapStyles [data-style="coreen"]'))
    expect(page.locator('#wrapStyles [data-style="coreen"]')).to_have_attribute("aria-checked", "true")
    tap(page, page.locator('#wrapOuter button[data-c="#2F2A33"]'))
    expect(page.locator('#wrapOuter button[data-c="#2F2A33"]')).to_have_attribute("aria-checked", "true")
    page.locator('#wrapInner input[type="color"]').fill("#ffcc00")
    assert page.evaluate("Corolle.state.atelier.wrap.inner") == "#ffcc00"
    tap(page, page.locator('#ribbons button[data-c="#D4A24C"]'))
    assert page.evaluate("Corolle.state.atelier.wrap.ribbon") == "#D4A24C"
    expect(page.locator("#atelierDetail")).to_contain_text("papier coréen")
    page.locator("#cardMsg").fill("Bonne fête, Lina !")
    expect(page.locator("#tagCard")).to_be_visible()
    expect(page.locator("#tagText")).to_have_text("Bonne fête, Lina !")
    seed = page.evaluate("Corolle.state.atelier.seed")
    tap(page, page.locator("#shuffleBtn"))
    assert page.evaluate("Corolle.state.atelier.seed") != seed
    page.reload()
    wait_items(page, 13)
    expect(page.locator('#wrapStyles [data-style="coreen"]')).to_have_attribute("aria-checked", "true")
    assert page.evaluate("Corolle.state.atelier.wrap.inner") == "#ffcc00"
    expect(page.locator("#cardMsg")).to_have_value("Bonne fête, Lina !")


@scenario("Atelier : limite de stock respectée")
def t_stock_limit(page):
    go(page, "atelier")
    page.evaluate("Corolle.state.stock.pivoine.qty = 2")
    for _ in range(3):
        page.locator('#palette .flower[data-id="pivoine"] .plus').click()
    wait_items(page, 2)
    expect(page.locator(".toast").last).to_contain_text("Plus de pivoine en stock")
    expect(page.locator('#palette .flower[data-id="pivoine"]')).to_have_class(re.compile("is-out"))


@scenario("Atelier → panier : bouquet sur mesure ajouté avec son prix et son aperçu 3D")
def t_custom_to_cart(page):
    go(page, "atelier")
    for fid in ["rose", "rose", "rose", "eucalyptus"]:
        tap(page, page.locator(f'#palette .flower[data-id="{fid}"] .plus'))
    wait_items(page, 4)
    tap(page, page.locator("#addBouquetBtn"))
    expect(page.locator("#cartCount")).to_have_text("1")
    tap(page, page.locator("#cartBtn"))
    item = page.locator("#cartList .citem")
    expect(item).to_have_count(1)
    expect(item).to_contain_text("Bouquet sur mesure")
    expect(item).to_contain_text("4 tiges")
    expect(item.locator("img.citem__img")).to_have_count(1)
    expect(page.locator("#subTotal")).to_have_text("18,5 DT")
    expect(page.locator("#shipFee")).to_have_text("7 DT")
    expect(page.locator("#grandTotal")).to_have_text("25,5 DT")


@scenario("Boutique : filtres par occasion, recherche surlignée, tri et état vide")
def t_shop(page):
    go(page, "boutique")
    tap(page, page.locator('#occasionFilters [data-occ="Amour"]'))
    expect(page.locator("#shop .product")).to_have_count(2)
    tap(page, page.locator('#occasionFilters [data-occ="Tous"]'))
    page.locator("#shopSearch").fill("mimosa")
    expect(page.locator("#shop .product")).to_have_count(1)
    expect(page.locator("#shop mark")).to_have_text("Mimosa")
    page.locator("#shopSearch").fill("zzz")
    expect(page.locator("#shopEmpty")).to_be_visible()
    page.locator("#shopSearch").fill("")
    page.locator("#shopSort").select_option("asc")
    prices = page.locator("#shop .product__foot b").all_inner_texts()
    nums = [int(re.sub(r"\D", "", p)) for p in prices]
    assert nums == sorted(nums), nums


@scenario("Boutique : « Personnaliser » charge le bouquet dans l'atelier")
def t_customize(page):
    go(page, "boutique")
    tap(page, page.locator('#shop button[data-act="custom"][data-id="avril"]'))
    wait_items(page, 13, 8000)
    expect(page.locator('#palette .flower[data-id="tulipe"] .qty')).to_have_text("7")
    expect(page.locator('#wrapStyles [data-style="kraft"]')).to_have_attribute("aria-checked", "true")
    assert page.evaluate("Corolle.state.atelier.wrap.ribbon") == "#5F7F5B"


@scenario("Saisons : curseur, clic sur la roue et liste des fleurs de saison")
def t_seasons(page):
    go(page, "saisons")
    page.locator("#monthRange").fill("5")
    expect(page.locator("#monthName")).to_have_text("juin")
    expect(page.locator('#seasonList li[data-f="pivoine"]')).not_to_have_class(re.compile("off"))
    expect(page.locator('#seasonList li[data-f="tulipe"]')).to_have_class(re.compile("off"))
    page.locator('#wheel .mlabel[data-m="0"]').click()
    expect(page.locator("#monthName")).to_have_text("janvier")
    expect(page.locator("#wheelCount")).to_have_text("6 fleurs de saison")
    expect(page.locator('#monthRange')).to_have_value("0")


@scenario("Panier : quantités, retrait et livraison offerte dès 80 DT")
def t_cart(page):
    fill_cart_and_open(page, "aube")
    expect(page.locator("#shipFee")).to_have_text("7 DT")
    page.locator('#cartList [data-q="1"]').click()
    expect(page.locator("#cartCount")).to_have_text("2")
    expect(page.locator("#shipFee")).to_have_text("Offerte")
    page.locator('#cartList [data-q="-1"]').click()
    expect(page.locator("#cartCount")).to_have_text("1")
    page.locator("#cartList [data-del]").click()
    expect(page.locator("#cartEmpty")).to_be_visible()
    expect(page.locator("#checkout")).to_be_hidden()


@scenario("Commande : créneau obligatoire et erreurs champ par champ")
def t_checkout_errors(page):
    fill_cart_and_open(page)
    page.locator('#checkout button[type="submit"]').click()
    expect(page.locator("#slotErr")).to_contain_text("créneau")
    expect(page.locator('input[name="name"]')).to_have_attribute("aria-invalid", "true")
    expect(page.locator('input[name="phone"]')).to_have_attribute("aria-invalid", "true")
    page.locator('input[name="phone"]').fill("12")
    page.locator('input[name="phone"]').blur()
    expect(page.locator('input[name="phone"] + .err')).to_contain_text("8 chiffres")
    page.locator('#days [data-day="2"]').click()
    full = page.locator("#slots .slot[disabled]")
    assert full.count() >= 1


@scenario("Commande : validation, confirmation, carte au kanban, stock et chiffres mis à jour")
def t_checkout_ok(page):
    stock_before = page.evaluate("Corolle.state.stock.rose.qty")
    weeks_before = page.evaluate("Corolle.state.stats.weeks.at(-1)")
    fill_cart_and_open(page, "aube")
    page.locator('#days [data-day="2"]').click()
    page.locator("#slots .slot:not([disabled])").first.click()
    page.locator('input[name="name"]').fill("Leïla Mansour")
    page.locator('input[name="phone"]').fill("22 345 678")
    page.locator('input[name="address"]').fill("8 avenue Habib Bourguiba, Carthage")
    page.locator('#checkout button[type="submit"]').click()
    expect(page.locator("#confirm")).to_be_visible()
    expect(page.locator("#confirmText")).to_contain_text("C-1048")
    expect(page.locator("#confirmText")).to_contain_text("Leïla")
    page.keyboard.press("Escape")
    expect(page.locator("#confirm")).to_be_hidden()
    expect(page.locator("#cartCount")).to_have_text("0")
    card = page.locator('#kanban .col[data-status="prep"] .order[data-id="C-1048"]')
    expect(card).to_have_count(1)
    expect(card).to_contain_text("Leïla Mansour")
    assert page.evaluate("Corolle.state.stock.rose.qty") == stock_before - 7
    assert page.evaluate("Corolle.state.stats.weeks.at(-1)") == weeks_before + 65
    page.reload()
    expect(page.locator('#kanban .order[data-id="C-1048"]')).to_have_count(1)


@scenario("Commandes : glisser-déposer entre colonnes et flèche « étape suivante »")
def t_kanban(page):
    go(page, "commandes")
    card = page.locator('.order[data-id="C-1045"]')
    if is_mobile(page):
        page.evaluate("window.scrollBy(0, document.querySelector('.order[data-id=\"C-1045\"]').getBoundingClientRect().top - 120)")
    page.wait_for_timeout(300)
    target = page.locator('#kanban .col[data-status="route"]') if not is_mobile(page) else page.locator('#kanban .col[data-status="atelier"]')
    handle = card.locator(".grip") if is_mobile(page) else card.locator("h4")
    drag(page, handle, target.locator(".col__head"))
    expected = "route" if not is_mobile(page) else "atelier"
    expect(page.locator(f'#kanban .col[data-status="{expected}"] .order[data-id="C-1045"]')).to_have_count(1)
    tap(page, page.locator('.order[data-id="C-1046"] [data-next]'))
    expect(page.locator('#kanban .col[data-status="atelier"] .order[data-id="C-1046"]')).to_have_count(1)
    page.locator('.order[data-id="C-1046"]').focus()
    page.keyboard.press("ArrowRight")
    expect(page.locator('#kanban .col[data-status="route"] .order[data-id="C-1046"]')).to_have_count(1)
    page.reload()
    expect(page.locator('#kanban .col[data-status="route"] .order[data-id="C-1046"]')).to_have_count(1)


@scenario("Commandes : recherche surlignée et résumé")
def t_kanban_search(page):
    go(page, "commandes")
    expect(page.locator("#orderSummary")).to_contain_text("8 commandes")
    page.locator("#orderSearch").fill("jaziri")
    expect(page.locator("#kanban .order")).to_have_count(1)
    expect(page.locator("#kanban mark")).to_have_text("Jaziri")


@scenario("Stock : fraîcheur, filtres, alertes et réapprovisionnement")
def t_stock(page):
    go(page, "stock")
    tap(page, page.locator('#stockFilters [data-sf="alert"]'))
    n_alert = page.locator("#stockGrid .sitem").count()
    assert 0 < n_alert < 10
    pv = page.locator('#stockGrid .sitem[data-id="pivoine"]')
    expect(pv.locator(".status")).to_have_text("À écouler")
    tap(page, pv.locator("[data-restock]"))
    expect(page.locator(".toast").last).to_contain_text("Pivoine")
    expect(page.locator('#stockGrid .sitem[data-id="pivoine"]')).to_have_count(0)
    tap(page, page.locator('#stockFilters [data-sf="all"]'))
    pv = page.locator('#stockGrid .sitem[data-id="pivoine"]')
    expect(pv.locator(".status")).to_have_text("Frais")
    expect(pv.locator(".qtyv")).to_have_text("78 tiges")
    expect(pv.locator(".ring span")).to_have_text("100 %")


@scenario("Chiffres : indicateurs, courbe avec info-bulle, période et donut interactif")
def t_stats(page):
    go(page, "chiffres")
    page.wait_for_timeout(1400)
    expect(page.locator("#kpis .kpi")).to_have_count(4)
    expect(page.locator("#kpis .kpi b").first).to_have_text(re.compile(r"^3\s150 DT$"))
    assert page.locator("#revChart .pt").count() == 12
    hit = page.locator("#revChart .hit").nth(10)
    box = hit.bounding_box()
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    expect(page.locator("#revTip")).to_be_visible()
    expect(page.locator("#revTip")).to_contain_text("S49")
    tap(page, page.locator('.seg [data-range="6"]'))
    expect(page.locator("#revChart .pt")).to_have_count(6)
    page.locator("#legend li").first.hover()
    expect(page.locator("#donutLbl")).to_have_text("Rose")
    expect(page.locator("#donutVal")).to_have_text(re.compile(r"\d+ %"))


@scenario("Panier : fenêtre avec focus piégé, Échap et retour du focus")
def t_drawer_a11y(page):
    fill_cart_and_open(page)
    page.wait_for_timeout(100)
    inside = page.evaluate("document.getElementById('cart').contains(document.activeElement)")
    assert inside
    for _ in range(25):
        page.keyboard.press("Tab")
        assert page.evaluate("document.getElementById('cart').contains(document.activeElement)")
    page.keyboard.press("Escape")
    expect(page.locator("#cart")).to_be_hidden()
    assert page.evaluate("document.activeElement.id") == "cartBtn"


@scenario("Accessibilité : lien d'évitement, langue, boutons nommés, champs libellés")
def t_a11y(page):
    assert page.locator("html").get_attribute("lang") == "fr"
    expect(page.locator(".skip")).to_have_attribute("href", "#main")
    unnamed = page.evaluate("""[...document.querySelectorAll('button')].filter(b =>
        !(b.getAttribute('aria-label') || b.textContent.trim())).length""")
    assert unnamed == 0, unnamed
    unlabeled = page.evaluate("""[...document.querySelectorAll('input, select')].filter(i =>
        !(i.closest('label') || i.getAttribute('aria-label'))).length""")
    assert unlabeled == 0, unlabeled


# ---------------------------------------------------------------- Lancement
def run():
    results, t0 = [], time.time()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for fmt, opts in FORMATS.items():
            for title, fn in SCENARIOS:
                ctx = browser.new_context(**opts, locale="fr-FR")
                page = ctx.new_page()
                errors = []
                page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: errors.append(str(e)))
                ok, detail = True, ""
                try:
                    page.goto(URL)
                    page.wait_for_timeout(250)
                    fn(page)
                    assert not errors, "Erreurs console : " + " | ".join(errors)
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Débordement horizontal"
                except Exception as e:  # noqa: BLE001
                    ok, detail = False, str(e).splitlines()[0][:300]
                results.append((fmt, title, ok, detail))
                print(("OK  " if ok else "ÉCHEC") + f" [{fmt}] {title}" + (f" — {detail}" if detail else ""))
                ctx.close()
        browser.close()
    dur = round(time.time() - t0)
    passed = sum(1 for r in results if r[2])
    lines = [
        "# Résultats des tests — Corolle", "",
        f"- Date : {datetime.now():%Y-%m-%d %H:%M}",
        "- Outil : Playwright (Chromium), fichier ouvert en local (`file://`)",
        "- Formats : desktop 1440×900 et mobile 390×844 (tactile activé)",
        "- Contrôles ajoutés à chaque test : aucune erreur console, aucun débordement horizontal",
        f"- **Résultat : {passed}/{len(results)} réussis** ({dur} s)", "",
        "| Format | Scénario | Résultat |", "|---|---|---|",
    ] + [f"| {f} | {t} | {'✅' if ok else '❌ ' + d} |" for f, t, ok, d in results]
    (Path(__file__).parent / "RESULTATS.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"\n{passed}/{len(results)} réussis en {dur} s")
    return passed == len(results)


if __name__ == "__main__":
    sys.exit(0 if run() else 1)
