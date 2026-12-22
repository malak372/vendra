
import os
import re
import time
import json
from pathlib import Path
from urllib.parse import urlparse, unquote

import requests
import mysql.connector
from dotenv import load_dotenv


# ==========================================
# 1. Configuration
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL not found in backend/.env")

db_url = urlparse(DATABASE_URL)

DB_CONFIG = {
    "host": db_url.hostname,
    "port": db_url.port or 3306,
    "user": unquote(db_url.username or ""),
    "password": unquote(db_url.password or ""),
    "database": unquote(db_url.path.lstrip("/")),
    "charset": "utf8mb4",
    "connection_timeout": 30,
    "autocommit": False
}

COMMONS_API = "https://commons.wikimedia.org/w/api.php"

CACHE_FILE = BASE_DIR / "scripts" / "product_images.json"

session = requests.Session()
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

retry = Retry(
    total=6,
    backoff_factor=15,
    status_forcelist=[429, 500, 502, 503, 504],
    allowed_methods=["GET"],
    respect_retry_after_header=True
)

session.mount(
    "https://",
    HTTPAdapter(max_retries=retry)
)

session.headers.update({
    "User-Agent": "VendraStudentProject/1.0 (Educational product catalog)"
})


# ==========================================
# 2. Product search keywords
# ==========================================

SEARCH_TERMS = {
"Serum": "skincare serum dropper bottle",
"Necklace": "gold necklace",
"Football": "association football ball",
"Gym Bag": "duffel bag",
"Yoga Mat": "rolled yoga mat",
"Plush Bear": "stuffed teddy bear",
}


# ==========================================
# 3. Cache
# ==========================================

def load_cache():
    if CACHE_FILE.exists():
        try:
            return json.loads(
                CACHE_FILE.read_text(encoding="utf-8")
            )
        except (ValueError, OSError):
            pass

    return {}


def save_cache(cache):
    CACHE_FILE.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    CACHE_FILE.write_text(
        json.dumps(
            cache,
            indent=2,
            ensure_ascii=False
        ),
        encoding="utf-8"
    )


# ==========================================
# 4. Search Wikimedia Commons
# ==========================================

def search_image(product_type):

    search_term = SEARCH_TERMS.get(
        product_type,
        product_type
    )

    params = {
        "action": "query",
        "generator": "search",
        "gsrsearch": search_term + " filetype:bitmap",
        "gsrnamespace": 6,
        "gsrlimit": 20,
        "prop": "imageinfo",
        "iiprop": "url|mime|size|extmetadata",
        "iiurlwidth": 600,
        "format": "json",
        "formatversion": 2
    }

    try:
        response = session.get(
            COMMONS_API,
            params=params,
            timeout=30
        )

        response.raise_for_status()

        pages = response.json().get(
            "query", {}
        ).get("pages", [])

        pages.sort(
            key=lambda page: page.get("index", 999)
        )

        for page in pages:

            image_info = page.get("imageinfo", [])

            if not image_info:
                continue

            info = image_info[0]

            mime = info.get("mime", "")

            if mime not in [
                "image/jpeg",
                "image/png",
                "image/webp"
            ]:
                continue

            if info.get("width", 0) < 300:
                continue

            if info.get("height", 0) < 300:
                continue

            metadata = info.get("extmetadata", {})

            license_name = metadata.get(
                "LicenseShortName", {}
            ).get("value", "")

            # Prefer public-domain and CC0 images.
            if license_name.lower() not in [
                "public domain",
                "cc0",
                "cc0 1.0"
            ]:
                continue

            image_url = info.get(
                "thumburl",
                info.get("url")
            )

            if not image_url:
                continue

            if len(image_url) > 2048:
                continue

            # Verify that the URL returns an image.
            with session.get(
                image_url,
                stream=True,
                timeout=30
            ) as image_response:

                content_type = image_response.headers.get(
                    "Content-Type", ""
                )

                if image_response.status_code != 200:
                    continue

                if not content_type.startswith("image/"):
                    continue

            return {
                "image_url": image_url,
                "title": page.get("title", ""),
                "source": info.get("descriptionurl", ""),
                "license": license_name,
                "artist": metadata.get(
                    "Artist", {}
                ).get("value", "")
            }

    except requests.RequestException as error:
        print(f"Search error: {error}")

    return None


# ==========================================
# 5. Main process
# ==========================================

def main():

    connection = None
    cursor = None

    updated_products = 0
    failed_types = []

    cache = load_cache()

    try:

        connection = mysql.connector.connect(
            **DB_CONFIG
        )

        cursor = connection.cursor(dictionary=True)

        print("Connected to MySQL successfully.")

        # Check the active database.
        cursor.execute("""
            SELECT DATABASE() AS db,
                   @@hostname AS hostname
        """)

        server = cursor.fetchone()

        print("Database:", server["db"])
        print("Server:", server["hostname"])

        # Ensure we are using the correct database.
        # shopdb_full was approved by the team for image seeding (Dec 2026).
        if server["db"] not in ("shopdb", "shopdb_full"):
            raise RuntimeError(
                "Expected shopdb or shopdb_full. Operation cancelled."
            )

        # Check image_url column.
        cursor.execute("""
            SHOW COLUMNS FROM products
            LIKE 'image_url'
        """)

        if not cursor.fetchone():
            raise RuntimeError(
                "image_url column does not exist."
            )

        # Get product types that need images.
        cursor.execute("""
            SELECT
                category,
                SUBSTRING(
                    title,
                    LOCATE(
                        ' ',
                        title,
                        LOCATE(' ', title) + 1
                    ) + 1
                ) AS product_type,
                COUNT(*) AS total
            FROM products
            WHERE image_url IS NULL
               OR TRIM(image_url) = ''
            GROUP BY category, product_type
            ORDER BY category, product_type
        """)

        product_types = cursor.fetchall()

        # End the read transaction before network calls.
        connection.commit()

        print(
            f"Found {len(product_types)} product types."
        )

        mappings = []

        # Search first, without holding database locks.
        for index, row in enumerate(
            product_types,
            start=1
        ):

            category = row["category"]
            product_type = row["product_type"]

            cache_key = f"{category}:{product_type}"

            print(
                f"[{index}/{len(product_types)}] "
                f"{category} - {product_type}"
            )

            image = cache.get(cache_key)

            if not image:

                image = search_image(product_type)

                if image:
                    cache[cache_key] = image
                    save_cache(cache)

                time.sleep(15)

            if not image:

                print("  No suitable image found.")

                failed_types.append(cache_key)

                continue

            mappings.append((
                image["image_url"],
                category,
                product_type
            ))

            print("  Image found.")

        # Reconnect in case the connection timed out
        # while searching for images.
        connection.ping(
            reconnect=True,
            attempts=3,
            delay=2
        )

        # Update only image_url.
        for image_url, category, product_type in mappings:

            cursor.execute("""
                UPDATE products
                SET image_url = %s
                WHERE category = %s
                  AND SUBSTRING(
                      title,
                      LOCATE(
                          ' ',
                          title,
                          LOCATE(' ', title) + 1
                      ) + 1
                  ) = %s
                  AND (
                      image_url IS NULL
                      OR TRIM(image_url) = ''
                  )
            """, (
                image_url,
                category,
                product_type
            ))

            updated_products += cursor.rowcount

        connection.commit()

        # Final verification.
        cursor.execute("""
            SELECT
                COUNT(*) AS total_products,
                COUNT(
                    NULLIF(TRIM(image_url), '')
                ) AS with_images,
                COUNT(*) - COUNT(
                    NULLIF(TRIM(image_url), '')
                ) AS without_images
            FROM products
        """)

        result = cursor.fetchone()

        print("\n" + "=" * 50)
        print("IMAGE SEEDING COMPLETED")
        print("=" * 50)

        print("Updated products:", updated_products)

        print(
            "Total products:",
            result["total_products"]
        )

        print(
            "Products with images:",
            result["with_images"]
        )

        print(
            "Products without images:",
            result["without_images"]
        )

        if failed_types:

            print("\nTypes without suitable images:")

            for product_type in failed_types:
                print(" -", product_type)

        print("\nImage sources saved in:")
        print(CACHE_FILE)

    except Exception as error:

        if connection and connection.is_connected():
            connection.rollback()

        print("ERROR:", error)
        raise

    finally:

        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()


if __name__ == "__main__":
    main()
