import asyncio
import logging

from Afriwork.scraper import AfriworkScraper
from EthioAirlines.scraper import EthiopianAirlinesScraper
from EthioJoborg.scraper import EthioJobsScraper
from EthioJobsInfo.scraper import EthioJobsInfoNGOScraper
from EthioNgoJobs.scraper import EthiNGOJobsScraper
from EthioReporter.scraper import EthioReport
from EthioTelecom.scraper import EthioTelecomScraper
from Ethiojob.scraper import EthioJob
from GeezJobs.scraper import GeezJobsScraper
from Hahu.scraper import HaHuJobsScraper
from Safaricom.scraper import SafaricomEthiopiaScraper
from linkedin.scraper import LinkedInJobsScraper
from telegram.ETcareers.scraper import EtcarrerTelegramScraper
from telegram.EffoyJobs.scraper import TelegramChannelScraper
from telegram.jobs_in_ethio.scraper import JobsEthioTelegramScraper
from telegram.Josad.scraper import JosadTelegramScraper
from telegram.NGOjobs.scraper import NgoJobEthiopiaTelegramScraper

logger = logging.getLogger(__name__)

MAX_CONCURRENT_SCRAPERS = 5

SCRAPERS = [
    AfriworkScraper(),
    EthioReport(),
    EthioJob(category="IT-+Computer+Science+and+Software+Engineering"),
    GeezJobsScraper(),
    LinkedInJobsScraper(),
    EthiNGOJobsScraper(),
    EthioJobsScraper(),
    EthioJobsInfoNGOScraper(),
    TelegramChannelScraper("effoyjobs"),
    EtcarrerTelegramScraper("etcareersjobs"),
    JobsEthioTelegramScraper("jobs_in_ethio"),
    NgoJobEthiopiaTelegramScraper("ngojobethiopia"),
    HaHuJobsScraper(),
    EthiopianAirlinesScraper(),
    SafaricomEthiopiaScraper(),
    EthioTelecomScraper(),
]


def get_scrapers(selected: list[str] | None = None) -> list:
    """Return all scrapers, or only those named in the selection."""
    if not selected:
        return SCRAPERS

    selected_lower = {name.lower() for name in selected}
    matched = [scraper for scraper in SCRAPERS if scraper.name.lower() in selected_lower]
    found_names = {scraper.name.lower() for scraper in matched}

    for name in selected:
        if name.lower() not in found_names:
            print(f"⚠️  Warning: No scraper found with name '{name}'")

    return matched


async def run_scraper(scraper, semaphore: asyncio.Semaphore) -> list:
    """Run one scraper without allowing its failure to stop the others."""
    async with semaphore:
        try:
            print(f"\n[{scraper.name}] Running...")
            jobs = await scraper.run()
            if jobs is None:
                jobs = []
            print(f"[{scraper.name}] {len(jobs)} jobs")
            return jobs
        except Exception as error:
            print(f"[{scraper.name}] FAILED: {error}")
            logger.exception("Scraper %s failed", scraper.name)
            return []


async def run_all_scrapers(scrapers: list | None = None) -> list:
    """Run selected scrapers concurrently and combine their results."""
    scrapers = scrapers or SCRAPERS
    if not scrapers:
        print("No scrapers selected.")
        return []

    semaphore = asyncio.Semaphore(MAX_CONCURRENT_SCRAPERS)
    print(f"\nStarting {len(scrapers)} scraper(s)...")
    for scraper in scrapers:
        print(f"  • {scraper.name}")

    results = await asyncio.gather(
        *(run_scraper(scraper, semaphore) for scraper in scrapers)
    )
    return [job for scraper_jobs in results for job in scraper_jobs]
