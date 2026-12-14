import requests
import asyncio
import time
from datetime import datetime
from common.base_scraper import BaseScraper
from common.database import get_existing_job_urls
from common.models import JobListing
from addskill import extract_skills


def safe_str(text, length: int = 250) -> str:
    if text is None:
        return ""
    return str(text).strip()[:length]


class AfriworkScraper(BaseScraper):
    def __init__(self):
        super().__init__("Afriwork")
        self.url = "https://api.afriworket.com/v1/graphql"
        self.headers = {
            "Content-Type": "application/json",
            "x-hasura-role": "anonymous",
        }

    def fetch(self, offset: int = 0) -> list:
        """Fetch a page of all published/refreshed jobs (no sector filter)."""
        payload = {
            "operationName": "GetAllJobs",
            "query": """
                query GetAllJobs($offset: Int!, $whereCondition: jobs_bool_exp!, $orderCondition: [jobs_order_by!]) {
                  jobs(
                    order_by: $orderCondition
                    offset: $offset
                    limit: 30
                    where: $whereCondition
                  ) {
                    id
                    title
                    created_at
                    updated_at
                    published_at
                    refreshed_at
                    approval_status
                    description
                    job_type
                    job_site
                    skill_requirements {
                      skill {
                        name
                        id
                      }
                    }
                    city {
                      name
                      country {
                        name
                      }
                    }
                    sectors {
                      sector {
                        name
                        id
                      }
                    }
                    deadline
                    compensation_amount_cents
                    compensation_type
                    compensation_currency
                    experience_level
                    entity {
                      type
                      name
                    }
                  }
                }
            """,
            "variables": {
                "offset": offset,
                "orderCondition": {"latest_activity_at": "desc"},
                "whereCondition": {
                    "approval_status": {"_in": ["PUBLISHED", "REFRESHED"]}
                    # No sector filter → gets all ~750 active jobs
                },
            },
        }

        try:
            response = requests.post(
                self.url, headers=self.headers, json=payload, timeout=15
            )
            response.raise_for_status()
            return response.json().get("data", {}).get("jobs", [])
        except Exception as e:
            print(f"[Afriwork] Fetch failed at offset {offset}: {e}")
            return []

    def parse(self, item: dict) -> JobListing:
        # Salary
        salary = "Negotiable"
        cents = item.get("compensation_amount_cents")
        if cents is not None:
            currency = item.get("compensation_currency") or "ETB"
            amount = float(cents) / 100
            comp_type = (item.get("compensation_type") or "").replace("_", " ").title()
            salary = f"{amount:,.2f} {currency}"
            if comp_type:
                salary += f" ({comp_type})"

        # Dates
        posted_at = item.get("published_at") or item.get("created_at")
        if posted_at:
            posted_at = datetime.fromisoformat(posted_at.replace("Z", "+00:00"))

        raw_description = item.get("description") or ""

        # Employment type: combine job_site + job_type
        job_type = (item.get("job_type") or "").replace("_", " ").title() or "N/A"
        job_site = (item.get("job_site") or "").replace("_", " ").title()
        if job_site and job_type != "N/A":
            employment_type = f"{job_site} - {job_type}"
        else:
            employment_type = job_type

        # Prefer API skills, fall back to extraction
        api_skills = [
            s["skill"]["name"]
            for s in (item.get("skill_requirements") or [])
            if s.get("skill") and s["skill"].get("name")
        ]
        if api_skills:
            extracted_skills = api_skills
        else:
            extracted_skills = extract_skills(
                job_description_text=safe_str(raw_description, 2500),
                job_title=safe_str(item.get("title"), 250) or "Untitled Job",
            )

        # Location
        city = (item.get("city") or {}).get("name")
        location = safe_str(city, 250) or "Addis Ababa"

        return JobListing(
            title=safe_str(item.get("title"), 250) or "Untitled Job",
            company=safe_str((item.get("entity") or {}).get("name"), 250) or "Unknown",
            location=location,
            description=safe_str(raw_description, 2500),
            requirements=safe_str(item.get("experience_level"), 250),
            employment_type=safe_str(employment_type, 250),
            salary=safe_str(salary, 250),
            posted_at=posted_at,
            source="Afriwork",
            url=f"https://afriworket.com/jobs/{item.get('id')}",
            skills=extracted_skills,
        )

    async def run(self):
        """Fetch new jobs, stopping at the first job already in the database."""
        limit = 30
        offset = 0
        all_results = []
        seen_ids = set()  # safety against any API duplicates

        while True:
            items = await asyncio.to_thread(self.fetch, offset)

            if not items:
                break

            page_urls = [
                f"https://afriworket.com/jobs/{item.get('id')}"
                for item in items
            ]
            existing_urls = await asyncio.to_thread(
                get_existing_job_urls,
                page_urls,
            )

            reached_existing_job = False
            for item in items:
                job_url = f"https://afriworket.com/jobs/{item.get('id')}"
                if job_url in existing_urls:
                    print(
                        f"[Afriwork] Reached previously saved job at "
                        f"offset {offset}; stopping pagination."
                    )
                    reached_existing_job = True
                    break

                job_id = item.get("id")
                if job_id and job_id in seen_ids:
                    continue
                if job_id:
                    seen_ids.add(job_id)
                all_results.append(self.parse(item))

            if reached_existing_job:
                break

            if len(items) < limit:
                break

            offset += limit
            await asyncio.sleep(0.4)  # be polite

        print(f"[Afriwork] Fetched {len(all_results)} jobs")
        return all_results
