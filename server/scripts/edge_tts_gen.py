import asyncio
import json
import re
import sys
import edge_tts


def sanitize_text(raw: str) -> str:
    # Strip control chars and normalize whitespace/punctuation that can trip Edge TTS SSML
    cleaned = re.sub(r"[\x00-\x1f\x7f]+", " ", str(raw or ""))
    cleaned = cleaned.replace("&", " và ").replace("<", " ").replace(">", " ")
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


async def synth_once(
    text: str, voice: str, rate: str, pitch: str, mp3_path: str, meta_path: str
) -> None:
    kwargs = {"text": text, "voice": voice}
    if rate and rate != "+0%":
        kwargs["rate"] = rate
    if pitch and pitch != "+0Hz":
        kwargs["pitch"] = pitch

    communicate = edge_tts.Communicate(**kwargs)
    audio_bytes = bytearray()
    word_timings = []
    max_end_sec = 0.0

    async for chunk in communicate.stream():
        ctype = chunk.get("type")
        if ctype == "audio":
            audio_bytes.extend(chunk["data"])
        elif ctype in ("WordBoundary", "SentenceBoundary"):
            offset_sec = float(chunk.get("offset", 0)) / 10_000_000.0
            dur_sec = float(chunk.get("duration", 0)) / 10_000_000.0
            end_sec = offset_sec + dur_sec
            if end_sec > max_end_sec:
                max_end_sec = end_sec
            if ctype == "WordBoundary":
                word_timings.append(
                    {
                        "word": str(chunk.get("text", "")),
                        "startSec": round(offset_sec, 3),
                        "endSec": round(end_sec, 3),
                    }
                )

    if len(audio_bytes) < 256:
        raise RuntimeError(f"Empty audio payload ({len(audio_bytes)} bytes) for voice {voice}")

    # Only write to disk after verifying valid audio bytes in memory (prevents 0-byte corrupted cache files)
    with open(mp3_path, "wb") as audio_file:
        audio_file.write(audio_bytes)

    meta_payload = {
        "duration": round(max_end_sec, 3),
        "wordTimings": word_timings,
    }
    with open(meta_path, "w", encoding="utf-8") as mf:
        json.dump(meta_payload, mf, ensure_ascii=False)


async def run_one(payload: dict) -> None:
    text = sanitize_text(payload["text"])
    if not text:
        raise RuntimeError("Empty dialogue text")

    voice = payload["voice"]
    rate = payload.get("rate", "+0%")
    pitch = payload.get("pitch", "+0Hz")
    mp3_path = payload["mp3"]
    meta_path = payload["meta"]

    # Ranked fallback attempts: exact params -> drop pitch (biggest culprit on vi-VN voices) -> default params -> alt vi-VN voice
    attempts: list[tuple[str, str, str]] = [(voice, rate, pitch)]
    if pitch != "+0Hz":
        attempts.append((voice, rate, "+0Hz"))
    if rate != "+0%":
        attempts.append((voice, "+0%", "+0Hz"))
    if voice == "vi-VN-NamMinhNeural":
        attempts.append(("vi-VN-HoaiMyNeural", "+0%", "+0Hz"))
    elif voice == "vi-VN-HoaiMyNeural":
        attempts.append(("vi-VN-NamMinhNeural", "+0%", "+0Hz"))

    seen = set()
    unique_attempts = []
    for item in attempts:
        if item not in seen:
            seen.add(item)
            unique_attempts.append(item)

    # Đoạn kể dài (trường đoạn 100+ từ) cần nhiều thời gian hơn: ~0.6 giây chờ mỗi từ, tối thiểu 20 giây
    timeout_sec = max(20.0, len(text.split()) * 0.6)
    last_err = None
    for v, r, p in unique_attempts:
        try:
            await asyncio.wait_for(synth_once(text, v, r, p, mp3_path, meta_path), timeout=timeout_sec)
            return
        except Exception as exc:
            last_err = exc
            await asyncio.sleep(0.35)

    raise RuntimeError(f"Edge TTS failed after fallbacks: {type(last_err).__name__} {last_err}")


async def main() -> None:
    raw = sys.stdin.buffer.read().decode("utf-8")
    payload = json.loads(raw)

    # Batch mode: chạy song song nhiều câu trong 1 tiến trình Python và trả tiến độ từng dòng JSON
    if isinstance(payload.get("batch"), list):
        items = payload["batch"]
        concurrency = max(1, min(8, int(payload.get("concurrency", 4))))
        sem = asyncio.Semaphore(concurrency)

        async def worker(item: dict) -> None:
            item_id = item.get("id")
            async with sem:
                try:
                    await run_one(item)
                    print(json.dumps({"id": item_id, "ok": True}, ensure_ascii=False), flush=True)
                except Exception as exc:
                    print(
                        json.dumps({"id": item_id, "ok": False, "error": str(exc)}, ensure_ascii=False),
                        flush=True,
                    )

        await asyncio.gather(*(worker(it) for it in items))
        return

    await run_one(payload)


if __name__ == "__main__":
    asyncio.run(main())
