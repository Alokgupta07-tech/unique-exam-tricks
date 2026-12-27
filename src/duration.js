import { dateOnly } from "./sourceInfo.js";
import { parseChapters } from "./lecture.js";
import { video } from "./core.js";

export function parseDuration(iso) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!m) return 0;
  const value =
    Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
  return value > 0 && value <= 86400 ? value : 0;
}

export async function detectDuration(raw, key, get = fetch) {
  return (await lectureMetadata(raw, key, get)).duration;
}
export async function lectureMetadata(raw, key, get = fetch) {
  const url = video(raw);
  if (!url) throw Error("Invalid video");
  const id = new URL(url).searchParams.get("v");
  const options = { redirect: "error", signal: AbortSignal.timeout(12000) };
  if (key) {
    try {
      const response = await get(
        "https://www.googleapis.com/youtube/v3/videos?part=contentDetails,snippet&id=" +
          id,
        { ...options, headers: { "X-Goog-Api-Key": key } },
      );
      if (response.ok) {
        const item = (await response.json()).items?.[0];
        const duration = parseDuration(item?.contentDetails?.duration);
        if (duration)
          return {
            duration,
            publishedDate: dateOnly(item.snippet?.publishedAt),
            chapters: parseChapters(item?.snippet?.description || ""),
          };
      }
    } catch {
      /* Public metadata may still be available. */
    }
  }
  const response = await get(url, options);
  if (!response.ok) throw Error("Video unavailable");
  const html = await response.text();
  const tag = html.match(/<meta\b[^>]*\bitemprop=["']duration["'][^>]*>/i)?.[0];
  const seconds = parseDuration(tag?.match(/\bcontent=["']([^"']+)["']/i)?.[1]);
  if (!seconds) throw Error("Duration unavailable");
  let description = "";
  try {
    const match = html.match(/"shortDescription"\s*:\s*("(?:[^"\\]|\\.)*")/);
    if (match) description = JSON.parse(match[1]);
  } catch {
    /* Duration remains usable when the description is malformed. */
  }
  function metaDate(name) {
    const meta = html.match(
      new RegExp("<meta\\b[^>]*itemprop=[\"']" + name + "[\"'][^>]*>", "i"),
    )?.[0];
    return dateOnly(meta?.match(/\bcontent=["']([^"']+)["']/i)?.[1]);
  }
  return {
    duration: seconds,
    chapters: parseChapters(description),
    uploadDate: metaDate("uploadDate"),
    publishedDate: metaDate("datePublished"),
  };
}
