"""Visit each Streamlit dashboard in a real browser so it doesn't go to sleep.

Streamlit Community Cloud puts an app to sleep after 12 hours without visitors. A plain
HTTP request doesn't count as a visit, so this opens each app in headless Chromium,
presses the wake-up button if the app is already asleep, and waits for it to load.
"""

import sys

from playwright.sync_api import sync_playwright

APPS = [
    "https://sl-delays.streamlit.app/",
    "https://se3-price-forecast.streamlit.app/",
    "https://swedish-data-skills.streamlit.app/",
]

failed = []
with sync_playwright() as p:
    browser = p.chromium.launch()
    for url in APPS:
        page = browser.new_page()
        try:
            page.goto(url, wait_until="domcontentloaded", timeout=60_000)
            page.wait_for_timeout(5_000)
            wake = page.get_by_role("button", name="get this app back up")
            if wake.count():
                print(f"{url}: asleep, waking it")
                wake.first.click()
            # The app itself runs in an iframe; wait until Streamlit has drawn it
            page.frame_locator("iframe").first.locator("[data-testid='stApp']").wait_for(timeout=180_000)
            print(f"{url}: awake")
        except Exception as err:  # keep going so one broken app doesn't stop the others
            print(f"{url}: FAILED ({err})")
            failed.append(url)
        finally:
            page.close()
    browser.close()

sys.exit(1 if failed else 0)
