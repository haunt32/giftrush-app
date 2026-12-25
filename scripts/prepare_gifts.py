"""Подготовка данных и ассетов подарков для прототипа GIFT RUSH.

Источник: https://github.com/ssamy2/TelegramGiftsAssests (README: free to use).
Права на исходный арт принадлежат Telegram; для продакшена нужна отдельная проверка.
"""
from __future__ import annotations

import json
import os
import shutil
import sys
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_GIFTS = os.path.join(ROOT, "public", "gifts")
DATA_DIR = os.path.join(ROOT, "src", "data")
CACHE = os.path.join(os.environ.get("TEMP", ROOT), "opencode", "gift_data")

REPO = "ssamy2/TelegramGiftsAssests"
RAW = f"https://raw.githubusercontent.com/{REPO}/main/"
UA = {"User-Agent": "gift-rush-prototype"}

# Курс игровых монет: 1 TON условной стоимости подарка = 100 монет.
COINS_PER_TON = 100
# Пассивный доход: 0.5% от стоимости в час.
INCOME_RATE_PER_HOUR = 0.005


def fetch(url: str, timeout: int = 60) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def load_details() -> dict:
    os.makedirs(CACHE, exist_ok=True)
    cache_path = os.path.join(CACHE, "Gifts_Details.json")
    if not os.path.exists(cache_path):
        data = fetch(RAW + "Gifts_Details.json")
        with open(cache_path, "wb") as f:
            f.write(data)
    with open(cache_path, encoding="utf-8") as f:
        return json.load(f)


def existing_webp_names() -> set[str]:
    os.makedirs(CACHE, exist_ok=True)
    cache_path = os.path.join(CACHE, "webp_by_name.json")
    if not os.path.exists(cache_path):
        api = f"https://api.github.com/repos/{REPO}/contents/webp/by_name"
        data = json.loads(fetch(api).decode("utf-8"))
        names = sorted(item["name"] for item in data)
        with open(cache_path, "w", encoding="utf-8") as f:
            json.dump(names, f, ensure_ascii=False)
    with open(cache_path, encoding="utf-8") as f:
        return set(json.load(f))


def rarity_for(value: int) -> str:
    if value < 1200:
        return "common"
    if value < 3000:
        return "rare"
    if value < 10000:
        return "epic"
    if value < 50000:
        return "legendary"
    return "mythic"


def coin_value(ton: float) -> int:
    raw = ton * COINS_PER_TON
    rounded = int(round(raw / 10.0) * 10)
    return max(500, rounded)


def main() -> None:
    details = load_details()
    available = existing_webp_names()
    os.makedirs(PUBLIC_GIFTS, exist_ok=True)
    os.makedirs(DATA_DIR, exist_ok=True)

    gifts = []
    missing = []
    for item in details["upgraded"]:
        ton = item.get("floor_price_ton")
        if not ton:
            continue
        short = item["short_name"]
        webp_name = f"{short}.webp"
        if webp_name not in available:
            missing.append(short)
            continue
        dest = os.path.join(PUBLIC_GIFTS, webp_name)
        if not os.path.exists(dest) or os.path.getsize(dest) == 0:
            try:
                data = fetch(RAW + "webp/by_name/" + urllib.parse.quote(webp_name))
                with open(dest, "wb") as f:
                    f.write(data)
            except Exception as exc:  # noqa: BLE001
                print("skip (download failed):", short, exc)
                missing.append(short)
                continue
        value = coin_value(float(ton))
        gifts.append(
            {
                "id": short,
                "name": item["full_name"].replace("’", "'"),
                "ton": round(float(ton), 2),
                "value": value,
                "income": max(1, int(round(value * INCOME_RATE_PER_HOUR))),
                "rarity": rarity_for(value),
            }
        )

    gifts.sort(key=lambda g: g["value"])
    out = os.path.join(DATA_DIR, "gifts.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(gifts, f, ensure_ascii=False, indent=2)

    counts: dict[str, int] = {}
    for g in gifts:
        counts[g["rarity"]] = counts.get(g["rarity"], 0) + 1
    total_mb = sum(
        os.path.getsize(os.path.join(PUBLIC_GIFTS, f))
        for f in os.listdir(PUBLIC_GIFTS)
        if f.endswith(".webp")
    ) / 1_000_000
    print(f"gifts: {len(gifts)}, tiers: {counts}, webp: {total_mb:.1f} MB")
    if missing:
        print("missing:", ", ".join(missing))


if __name__ == "__main__":
    sys.exit(main())
