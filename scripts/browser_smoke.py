"""Browser regression checks with temporary synthetic projects; no real runs modified."""
import json
import shutil
import tempfile
import threading
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright

root = Path.cwd()
with tempfile.TemporaryDirectory() as tmp:
    site = Path(tmp)
    shutil.copy(root / "dashboard.html", site)
    shutil.copy(root / "dashboard.css", site)
    shutil.copytree(root / "assets", site / "assets")
    shutil.copytree(root / "data", site / "data")
    prompts = json.loads((site / "data/catalog.json").read_text())
    pid = prompts[0]["id"]
    rows = []
    for model in ("fixture-alpha", "fixture-beta"):
        harness = "test-" + model.split("-")[-1]
        name = f"{model}__{harness}__2026-11-30"
        dest = site / "runs" / name / pid
        dest.mkdir(parents=True)
        (dest / "index.html").write_text("<!doctype html><button onclick=\"this.textContent='Works'\">Click me</button>")
        rows.append({"run":name,"model":model,"harness":harness,"date":"2026-11-30","rep":1,"outputs":{pid:pid+"/index.html"},"scores":{}})
    (site / "runs/index.json").write_text(json.dumps({"runs":rows}))
    server = ThreadingHTTPServer(("127.0.0.1",0), partial(SimpleHTTPRequestHandler, directory=site))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/dashboard.html"
    evidence = root / "_evidence"
    evidence.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context(viewport={"width":1440,"height":1000})
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url+"?view=runs")
        cards = page.locator("[data-run-card]")
        cards.first.wait_for()
        assert cards.count() == 2, "Both model runs must show without selecting a dropdown"
        assert page.locator(".sidebar-nav").is_visible()
        page.get_by_role("button",name="List view").click()
        assert page.locator(".run-grid.list-view").count() == 1
        page.get_by_role("button",name="Grid view").click()
        assert page.locator(".run-grid.list-view").count() == 0
        second = cards.nth(1).locator("a.run-cover")
        assert second.get_attribute("target") == "_blank"
        with ctx.expect_page() as second_popup:
            second.click()
        other = second_popup.value
        other.get_by_role("button",name="Click me").click()
        assert rows[1]["run"] in other.url
        other.close()
        cards.nth(1).get_by_role("button",name="Inspect run").click()
        build = page.get_by_role("link",name="Open build",exact=True)
        assert build.get_attribute("href") == f"runs/{rows[1]['run']}/{pid}/index.html"
        assert build.get_attribute("target") == "_blank"
        page.get_by_role("button",name="Close ×").click()
        page.get_by_role("textbox",name="Search runs").fill("fixture-beta")
        assert cards.count() == 1
        page.get_by_role("textbox",name="Search runs").fill("")
        assert cards.count() == 2
        assert page.locator("#runHarness option").count() == 3
        page.locator("#runHarness").select_option("test-beta")
        assert cards.count() == 1
        page.locator("#runHarness").select_option("")
        assert cards.count() == 2
        page.locator("nav button[data-view=harnesses]").click()
        assert page.locator(".harness-card").count() == 2
        assert page.locator(".table-panel tbody tr").count() == 2
        page.locator(".harness-card button").last.click()
        assert cards.count() == 1
        page.goto(url+"?view=runs")
        cards.first.wait_for()
        assert cards.count() == 2
        direct = page.get_by_role("link",name="Open in new tab").first
        direct.wait_for()
        assert direct.get_attribute("target") == "_blank"
        assert direct.get_attribute("href") == f"runs/{rows[0]['run']}/{pid}/index.html"
        assert "noopener" in direct.get_attribute("rel")
        with ctx.expect_page() as original_popup:
            direct.click()
        original = original_popup.value
        original.get_by_role("button",name="Click me").click()
        original.get_by_role("button",name="Works").wait_for()
        assert "/runs/" in original.url and original.url.endswith("/index.html")
        original.close()
        page.screenshot(path=str(evidence/"runs-fixture.png"),full_page=False)
        page.get_by_role("link",name="Open test").first.wait_for()
        assert page.get_by_role("link",name="Open test").first.get_attribute("target") == "_blank"
        with ctx.expect_page() as popup:
            page.get_by_role("link",name="Open test").first.click()
        tab = popup.value
        tab.get_by_role("heading",name=prompts[0]["title"]).wait_for()
        tab.frame_locator("iframe").get_by_role("button",name="Click me").click()
        tab.frame_locator("iframe").get_by_role("button",name="Works").wait_for()
        tab.get_by_role("button",name="Rate").first.click()
        assert tab.locator("#rating select").count() == 12
        for sel in tab.locator("#rating select").all():
            sel.select_option("10")
        assert tab.locator("#liveScore").inner_text() == "10.00"
        tab.screenshot(path=str(evidence/"scorecard-fixture.png"),full_page=False)
        tab.get_by_role("button",name="Save rating").click()
        tab.get_by_role("button",name="Rate 10/10").wait_for()
        page.get_by_role("button",name="Rate 10/10").wait_for()
        page.locator("nav button[data-view=compare]").click()
        assert page.locator("#harnessA option").count() == 3
        page.locator("#harnessA").select_option("test-alpha")
        page.locator("#harnessB").select_option("test-beta")
        assert page.locator("#a").input_value() == rows[0]["run"]
        assert page.locator("#b").input_value() == rows[1]["run"]
        page.locator(".lab-grid iframe").first.wait_for()
        assert page.locator(".lab-grid iframe").count() == 2
        assert page.locator("#compareScores tbody tr").count() == 13
        page.locator("#device").select_option("phone")
        assert page.locator(".lab-frame.phone").count() == 2
        page.locator("#device").select_option("desktop")
        with ctx.expect_page() as popup:
            page.get_by_role("link",name="Open comparison tab").click()
        compare = popup.value
        compare.locator(".lab-grid iframe").first.wait_for()
        assert compare.locator(".lab-grid iframe").count() == 2
        compare.frame_locator("iframe").first.get_by_role("button",name="Click me").click()
        compare.screenshot(path=str(evidence/"comparison-fixture.png"),full_page=True)
        assert not errors, errors
        page.goto(url+"?view=leaderboard")
        assert page.locator("#leaderHarness option").count() == 3
        page.locator("#leaderHarness").select_option("test-beta")
        assert page.locator(".table-panel tbody tr").count() == 1
        page.goto(url+"?view=harnesses")
        assert page.locator(".harness-card").count() == 2
        page.screenshot(path=str(evidence/"harnesses-fixture.png"),full_page=False)
        # Same model through multiple harnesses must remain independent.
        # This uses a third synthetic project and does not touch real submissions.
        cross = dict(rows[0])
        cross["run"] = "fixture-alpha__test-beta__2026-11-30"
        cross["harness"] = "test-beta"
        cross_dir = site / "runs" / cross["run"] / pid
        cross_dir.mkdir(parents=True)
        (cross_dir / "index.html").write_text("<!doctype html><title>Cross harness fixture</title>")
        (site / "runs/index.json").write_text(json.dumps({"runs": [*rows, cross]}))
        page.goto(url + "?view=runs")
        cards = page.locator("[data-run-card]")
        cards.first.wait_for()
        assert cards.count() == 3, "All three projects should be visible"
        page.locator("#runModel").select_option("fixture-alpha")
        assert cards.count() == 2, "One model across two harnesses should show two projects"
        page.locator("#runHarness").select_option("test-alpha")
        assert cards.count() == 1
        assert cards.first.locator(".harness-chip").inner_text() == "test-alpha"
        page.locator("#runHarness").select_option("test-beta")
        assert cards.count() == 1
        assert cards.first.locator(".harness-chip").inner_text() == "test-beta"
        page.goto(url + "?view=harnesses")
        assert page.locator(".harness-card").count() == 2
        alpha_row = page.locator(".table-panel tbody tr").filter(has=page.locator("td", has_text="fixture-alpha"))
        assert alpha_row.count() == 1
        assert alpha_row.locator("button[data-action=matrix-filter]").count() == 2, "Harness matrix should show both environments"
        page.goto(url + "?view=leaderboard")
        page.locator("#leaderModel").select_option("fixture-alpha")
        assert page.locator(".table-panel tbody tr").count() == 2, "Leaderboard must not merge same-model harnesses"
        page.locator("#leaderHarness").select_option("test-beta")
        assert page.locator(".table-panel tbody tr").count() == 1
        assert page.locator(".table-panel tbody .harness-chip").inner_text() == "test-beta"

        # Capture actual empty or populated repository catalog/index, not fixture.
        shutil.copy(root / "runs/index.json", site / "runs/index.json")
        if (root / "previews").exists():
            shutil.copytree(root / "previews", site / "previews")
        actual = json.loads((root / "runs/index.json").read_text())["runs"]
        for r in actual:
            for output in r["outputs"].values():
                assert (root / "runs" / r["run"] / output).is_file(), f"Missing build: {r['run']}/{output}"
        page.goto(url+"?view=runs")
        if actual:
            page.locator("[data-run-card]").first.wait_for()
            assert page.locator("[data-run-card]").count() == sum(len(r["outputs"]) for r in actual)
            expected = sum(len(r.get("previews", {})) for r in actual)
            assert page.locator("img.project-preview[data-captured=true]").count() == expected
            for img in page.locator("img.project-preview[data-captured=true]").all():
                img.scroll_into_view_if_needed()
                img.evaluate("(img) => img.decode()")
                assert img.evaluate("(img) => img.naturalWidth") == 480
            page.evaluate("window.scrollTo(0,0)")
            page.screenshot(path=str(evidence/"runs-actual.png"),full_page=False)
            page.set_viewport_size({"width":390,"height":844})
            page.screenshot(path=str(evidence/"runs-actual-mobile.png"),full_page=False)
            page.set_viewport_size({"width":1440,"height":1000})
        page.goto(url+"?view=challenges")
        page.locator(".cards article").first.wait_for()
        assert page.locator(".cards article").count()==100
        page.screenshot(path=str(evidence/"dashboard.png"),full_page=False)
        page.set_viewport_size({"width":390,"height":844})
        page.screenshot(path=str(evidence/"dashboard-mobile.png"),full_page=False)
        browser.close()
    server.shutdown()
print("Browser smoke checks passed")
