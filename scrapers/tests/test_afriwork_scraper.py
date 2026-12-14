import asyncio

from Afriwork.scraper import AfriworkScraper


def test_afriwork_stops_at_first_saved_job(monkeypatch):
    first_page = [{"id": f"new-{index}"} for index in range(30)]
    second_page = [
        {"id": "new-30"},
        {"id": "already-saved"},
        {"id": "older-job"},
    ]
    pages = {0: first_page, 30: second_page}
    offsets = []

    scraper = AfriworkScraper()

    def fetch(offset):
        offsets.append(offset)
        return pages[offset]

    scraper.fetch = fetch
    scraper.parse = lambda item: item["id"]

    def existing_urls(urls):
        saved_url = "https://afriworket.com/jobs/already-saved"
        return {saved_url} if saved_url in urls else set()

    monkeypatch.setattr(
        "Afriwork.scraper.get_existing_job_urls",
        existing_urls,
    )

    jobs = asyncio.run(scraper.run())

    assert offsets == [0, 30]
    assert len(jobs) == 31
    assert jobs[-1] == "new-30"
    assert "already-saved" not in jobs
    assert "older-job" not in jobs
