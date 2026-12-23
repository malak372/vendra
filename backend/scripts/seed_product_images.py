"""VENDRA: candidate discovery, human review, and guarded image updates.
No automatic publication. Existing non-cache images are not modified.
"""
import argparse
import html
import json
import os
import re
import time
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse, unquote

BASE = Path(__file__).resolve().parent.parent
CACHE = BASE / "scripts" / "product_images.json"
APPROVAL = BASE / "scripts" / "approved_product_images.json"
REVIEW = BASE / "scripts" / "review_product_images.html"
ALLOWED_HOSTS = {"upload.wikimedia.org", "thumb.wikimedia.org"}
TYPE_SQL = "SUBSTRING(title, LOCATE(' ', title, LOCATE(' ', title) + 1) + 1)"
SAFE_LICENSES = {"public domain", "cc0", "cc0 1.0"}
TERMS = {"Serum": "skincare serum dropper bottle", "Necklace": "gold necklace",
         "Football": "association football ball", "Gym Bag": "duffel bag",
         "Yoga Mat": "rolled yoga mat", "Plush Bear": "stuffed teddy bear"}
RISK_WORDS = re.compile(r"\b(nudity|nudes?|naked|porn\w*|sexually|erotic|lingerie|bikini|underwear|boudoir|cleavage|topless|nsfw|swimsuit|swimwear)\b", re.I)

def load(path, default=None):
    if not path.exists() and default is not None:
        return default
    return json.loads(path.read_text(encoding="utf-8-sig"))

def save(path, data):
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)

def candidate_url(entry):
    if not isinstance(entry, dict):
        return None
    url = entry.get("image_url")
    if not isinstance(url, str) or len(url) > 2048:
        return None
    p = urlparse(url)
    if p.scheme != "https" or p.netloc.lower() not in ALLOWED_HOSTS:
        return None
    if str(entry.get("license", "")).lower() not in SAFE_LICENSES:
        return None
    return url

def approvals(cache):
    data = load(APPROVAL)
    if data.get("review_complete") is not True or not isinstance(data.get("approved"), dict):
        raise RuntimeError("Export the completed review first.")
    return {key: url for key, url in data["approved"].items()
            if key in cache and candidate_url(cache[key]) == url}

def generate_review(cache):
    try:
        prior = approvals(cache)
    except (OSError, ValueError, RuntimeError, AttributeError):
        prior = {}
    cards = []
    for i, (key, entry) in enumerate(sorted(cache.items())):
        url = candidate_url(entry)
        title = html.escape(str(entry.get("title", ""))) if isinstance(entry, dict) else ""
        # No image is made eligible solely because its URL or metadata is valid.
        if url:
            cards.append(f'<article><h2>{html.escape(key)}</h2>'
                         f'<img loading="lazy" src="{html.escape(url, quote=True)}" '
                         f'alt="Candidate image. If it fails to load, do not approve." '
                         f'onload="this.nextElementSibling.disabled=false">'
                         f'<input type="checkbox" id="c{i}" data-key="{html.escape(key, quote=True)}" '
                         f'data-url="{html.escape(url, quote=True)}" disabled '
                         f'{"checked" if prior.get(key) == url else ""}>'
                         f'<label for="c{i}"> Approve only if product-only and appropriate</label>'
                         f'<small>{title}</small></article>')
        else:
            cards.append(f'<article><h2>{html.escape(key)}</h2><p>Blocked: invalid URL or license.</p></article>')
    content = """<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>VENDRA image review</title><style>
body{font:16px system-ui,sans-serif;background:#f5f7fa;color:#182536;margin:24px}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
article{background:white;border:1px solid #d6dce5;border-radius:10px;padding:14px}
h2{font-size:16px;margin:0 0 10px}img{width:100%;height:180px;object-fit:contain;background:#eee;display:block;margin-bottom:10px}
small{display:block;margin-top:9px;overflow-wrap:anywhere;color:#64748b}
button{padding:12px 18px;background:#145c4d;color:white;border:0;border-radius:7px;font-size:16px;cursor:pointer}
header{background:white;padding:16px;border-radius:10px;margin-bottom:18px}input{accent-color:#145c4d}
</style><header><h1>VENDRA â€” Review product images</h1>
<p>Approve only pictures that show the product itself and are appropriate. Reject people wearing revealing clothes, sexualised content, unrelated pictures and images that fail to load. Unchecked candidates will not be published, and matching existing seeded URLs will be cleared on apply.</p>
<p><strong>Unchecked does not mean safe.</strong> Scroll through all cards before exporting. Previously approved exact URLs may be preselected; review them again.</p>
<label><input id="complete" type="checkbox"> I completed the review and approve only the selected images.</label>
<p><button id="export">Export approved_product_images.json</button> <span id="status"></span></p>
</header><main>""" + "\n".join(cards) + """</main><script>
document.getElementById("export").onclick=()=>{
 if(!document.getElementById("complete").checked){alert("Complete the review first.");return;}
 const approved=Object.fromEntries([...document.querySelectorAll("input[data-key]:checked:not(:disabled)")].map(x=>[x.dataset.key,x.dataset.url]));
 const a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob([JSON.stringify({review_complete:true,approved},null,2)],{type:"application/json"}));
 a.download="approved_product_images.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 document.getElementById("status").textContent=Object.keys(approved).length+" approved; save the file in backend/scripts.";
};
</script></html>"""
    REVIEW.write_text(content, encoding="utf-8")
    print(f"Review {len(cache)} candidates: {REVIEW}")

def connect(expected_db):
    from dotenv import load_dotenv
    import mysql.connector
    load_dotenv(BASE / ".env")
    d = urlparse(os.environ.get("DATABASE_URL", ""))
    database = unquote(d.path.lstrip("/"))
    if d.scheme != "mysql" or database != expected_db:
        raise RuntimeError(f"DATABASE_URL database is {database!r}, expected {expected_db!r}. No changes made.")
    conn = mysql.connector.connect(host=d.hostname, port=d.port or 3306,
           user=unquote(d.username or ""), password=unquote(d.password or ""),
           database=database, charset="utf8mb4", connection_timeout=30, autocommit=False)
    try:
        with conn.cursor() as c:
            c.execute("SELECT DATABASE(), @@hostname")
            actual, hostname = c.fetchone()
            if actual != expected_db:
                raise RuntimeError("Connected database does not match target.")
            print(f"Database: {actual}; server: {hostname}")
            c.execute("SHOW COLUMNS FROM products LIKE 'image_url'")
            column = c.fetchone()
            if not column or column[2] != "YES":
                raise RuntimeError("products.image_url must exist and allow NULL.")
        return conn
    except Exception:
        conn.close()
        raise

def discover(conn, cache, limit):
    import requests
    from requests.adapters import HTTPAdapter
    from urllib3.util.retry import Retry
    with conn.cursor() as c:
        c.execute(f"SELECT DISTINCT category, {TYPE_SQL} FROM products WHERE image_url IS NULL OR TRIM(image_url)=''")
        types = c.fetchall()
    conn.rollback()
    session = requests.Session()
    session.headers["User-Agent"] = "VendraStudentProject/2.0 (educational product catalog)"
    session.mount("https://", HTTPAdapter(max_retries=Retry(total=3, backoff_factor=3,
                  status_forcelist=[429,500,502,503,504], allowed_methods=["GET"])))
    pending = [(category, typ) for category, typ in types if f"{category}:{typ}" not in cache]
    print(f"{len(pending)} missing candidate types. Discovery does not write to MySQL.")
    for category, typ in pending[:limit]:
        key = f"{category}:{typ}"
        if RISK_WORDS.search(str(typ)):
            print(f"{key}: skipped by conservative keyword filter.")
            continue
        term = TERMS.get(typ, typ)
        try:
            response = session.get("https://commons.wikimedia.org/w/api.php", params={
                "action":"query", "generator":"search", "gsrsearch":f"{term} product isolated filetype:bitmap",
                "gsrnamespace":6, "gsrlimit":20, "prop":"imageinfo",
                "iiprop":"url|mime|size|extmetadata", "iiurlwidth":600,
                "format":"json", "formatversion":2}, timeout=30)
            response.raise_for_status()
            pages = sorted(response.json().get("query", {}).get("pages", []), key=lambda p:p.get("index",999))
            for page in pages:
                infos = page.get("imageinfo", [])
                if not infos:
                    continue
                info = infos[0]
                meta = info.get("extmetadata", {})
                description = " ".join(str(meta.get(field, {}).get("value", "")) for field in ("ImageDescription","Categories","ObjectName"))
                if RISK_WORDS.search(str(page.get("title","")) + " " + description):
                    continue
                if info.get("mime") not in ("image/jpeg","image/png","image/webp") or min(info.get("width",0),info.get("height",0)) < 300:
                    continue
                candidate = {"image_url":info.get("thumburl",info.get("url")), "title":page.get("title",""),
                             "source":info.get("descriptionurl",""),"license":meta.get("LicenseShortName",{}).get("value",""),
                             "artist":meta.get("Artist",{}).get("value","")}
                if candidate_url(candidate):
                    cache[key] = candidate
                    save(CACHE, cache)
                    print(f"{key}: candidate saved; approval required.")
                    break
        except (requests.RequestException, ValueError) as exc:
            print(f"{key}: search failed ({type(exc).__name__})")
        time.sleep(15)
    generate_review(cache)

def plan(rows, cache, approved):
    known_urls = {v.get("image_url") for v in cache.values() if isinstance(v,dict) and isinstance(v.get("image_url"),str)}
    changes, unknown = [], 0
    for product_id, category, typ, current in rows:
        key = f"{category}:{typ}"
        accepted = approved.get(key)
        if not current or not current.strip():
            desired = accepted
        elif current in known_urls:
            desired = accepted
        else:
            unknown += 1
            continue
        if current != desired and not (not current and not desired):
            changes.append({"id":int(product_id),"old":current,"new":desired})
    return changes, unknown

def apply_or_preview(conn, cache, apply):
    approved = approvals(cache)
    with conn.cursor() as c:
        c.execute(f"SELECT id,category,{TYPE_SQL},image_url FROM products ORDER BY id")
        rows = c.fetchall()
        changes, unknown = plan(rows, cache, approved)
        cleared = sum(bool(x["old"] and not x["new"]) for x in changes)
        added = sum(bool(x["new"]) for x in changes)
        print(f"Products: {len(rows)}; approved mappings: {len(approved)}")
        print(f"Images to remove: {cleared}; approved images to add/replace: {added}")
        print(f"Existing non-cache images left unchanged: {unknown}")
        if not apply:
            conn.rollback()
            print("PREVIEW ONLY: no database writes.")
            return
        if not changes:
            conn.rollback()
            print("Nothing to change.")
            return
        backup_dir = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "VENDRA" / "image-backups"
        backup_dir.mkdir(parents=True, exist_ok=True)
        backup = backup_dir / f"image-changes-{datetime.now().strftime('%Y%m%d-%H%M%S-%f')}.json"
        save(backup, changes)
        print(f"Original image URL backup: {backup}")
        if input(f"Type APPLY to update {len(changes)} image fields: ") != "APPLY":
            conn.rollback()
            print("Cancelled.")
            return
        groups = {}
        for change in changes:
            key = (change["old"], change["new"])
            groups.setdefault(key, []).append(change["id"])

        affected = 0

        for (old, new), ids in groups.items():
            for start in range(0, len(ids), 500):
                chunk = ids[start:start + 500]
                placeholders = ",".join(["%s"] * len(chunk))

                sql = (
                    f"UPDATE products SET image_url=%s "
                    f"WHERE id IN ({placeholders}) "
                    "AND CAST(image_url AS BINARY) "
                    "<=> CAST(%s AS BINARY)"
                )

                c.execute(sql, (new, *chunk, old))
                affected += c.rowcount

                print(f"Progress: {affected}/{len(changes)}", flush=True)

        if affected != len(changes):
            raise RuntimeError("Affected-row mismatch. Rolled back.")

        conn.commit()
        print(f"SUCCESS: {affected} image fields updated. No products deleted.")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", nargs="?", default="review", choices=("review","discover","preview","apply"))
    parser.add_argument("--db", choices=("shopdb","shopdb_full"))
    parser.add_argument("--limit", type=int, default=20)
    args = parser.parse_args()
    cache = load(CACHE, {})
    if not isinstance(cache,dict):
        raise RuntimeError("Invalid candidate cache.")
    if args.action == "review":
        generate_review(cache)
        return
    if not args.db:
        parser.error("--db must be explicitly provided for database access")
    if not 1 <= args.limit <= 100:
        parser.error("--limit must be between 1 and 100")
    conn = connect(args.db)
    try:
        if args.action == "discover":
            discover(conn,cache,args.limit)
        else:
            apply_or_preview(conn,cache,args.action=="apply")
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()

if __name__ == "__main__":
    main()
