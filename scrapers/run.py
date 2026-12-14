import argparse
import asyncio
import logging

from runner.pipeline import main
from runner.scrapers import (
    MAX_CONCURRENT_SCRAPERS,
    SCRAPERS,
    get_scrapers,
    run_all_scrapers,
    run_scraper,
)

logger = logging.getLogger(__name__)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="JobPulse Scraper Runner")
    parser.add_argument(
        "--scrapers",
        nargs="*",
        metavar="NAME",
        help="Run only these scrapers (case-insensitive). "
        "Example: --scrapers Afriwork LinkedIn",
    )
    args = parser.parse_args()

    try:
        asyncio.run(main(selected_scrapers=args.scrapers))
    except KeyboardInterrupt:
        print("\n\n⏹️  JobPulse scraper interrupted.")
    except Exception as error:
        print(f"\n\n❌ Fatal scraper error: {error}")
        logger.exception("Fatal scraper error")
