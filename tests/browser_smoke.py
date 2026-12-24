"""Exercise the actual build under a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "daybudget")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/daybudget/"
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch()
                page = browser.new_page(viewport={"width": 1280, "height": 1020}, has_touch=True)
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                l = page.locator
                page.goto(url)
                expect(l("#total")).to_have_text("24h")
                expect(l(".row")).to_have_count(13)
                page.screenshot(path=screenshots / "desktop.png", full_page=True)
                knob = l("#knob").bounding_box()
                x, y = knob["x"] + knob["width"]/2, knob["y"] + knob["height"]/2
                page.mouse.move(x,y)
                page.mouse.down()
                page.mouse.move(x+45,y+15,steps=6)
                page.mouse.up()
                expect(l("#balance")).to_contain_text("left")
                l("#finish").click()
                l("#slider").press("ArrowRight")
                expect(l("#balance")).to_have_text("1m over")
                l("#finish").click()
                expect(l("#total")).to_have_text("24h")
                l("#minus").click()
                expect(l("#balance")).to_have_text("15m left")
                l("#activity").select_option("11")
                l("#finish").click()
                expect(l("#mins")).to_have_value("15")
                l("#participants").click()
                expect(l("#basis")).to_contain_text("cannot be added")
                l("#region").select_option("6")
                l("#gender").select_option("3")
                expect(l("#which")).to_contain_text("British Columbia")
                with page.expect_download() as info:
                    l("#csv").click()
                content = info.value.path().read_text(encoding="utf-8-sig")
                assert len(content.splitlines()) == 79 and "Women+" in content
                l("#pairs button").first.click()
                assert page.url == url + "#age=5&activity=5"
                expect(l(".row").nth(2)).to_contain_text("5h")
                expect(l(".row").nth(5)).to_contain_text("3h 54m")
                page.reload()
                expect(l("#age")).to_have_value("5")
                expect(l("#hours")).to_have_value("7")
                l("#pairs button").last.click()
                assert page.url == url + "#age=8&activity=5"
                expect(l(".row").nth(2)).to_contain_text("36m")
                expect(l(".row").nth(5)).to_contain_text("3h 30m")
                for width in (842, 390, 320):
                    page.set_viewport_size({"width":width, "height":844})
                    page.goto(url)
                    page.reload()
                    expect(l("#total")).to_have_text("24h")
                    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                    page.screenshot(path=screenshots / f"phone-{width}.png", full_page=True)
                    l('[data-preset="blank"]').tap()
                    expect(l("#total")).to_have_text("0m")
                    l("#plus").tap()
                    expect(l("#total")).to_have_text("15m")
                    l(".row").first.tap()
                    expect(l("#activity")).to_have_value("1")
                page.route("**/data/2022.json", lambda route: route.abort())
                page.reload()
                expect(l("#loading")).to_contain_text("could not load")
                assert not errors, errors
                browser.close()
            print("Browser checks passed")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
