import { video } from "./core.js";
export function dateOnly(value) {
  const date =
    typeof value === "string" && value.match(/^\d{4}-\d{2}-\d{2}(?=T|$)/)?.[0];
  if (!date) return "";
  const parsed = new Date(date + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
    ? date
    : "";
}
export function sourceInfo(pack, hi) {
  const url = video(pack.videoUrl);
  const classDate = dateOnly(pack.classDate);
  const upload = url && dateOnly(pack.uploadDate);
  const published = url && dateOnly(pack.publishedDate);
  const dates = [];
  const add = (label, date) =>
    dates.push(
      label +
        " · " +
        new Date(date + "T12:00:00Z").toLocaleDateString(
          hi ? "hi-IN" : "en-GB",
          { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" },
        ),
    );
  if (classDate) add(hi ? "कक्षा की तारीख" : "Class held", classDate);
  if (upload) add(hi ? "अपलोड" : "Uploaded", upload);
  else if (published) add(hi ? "प्रकाशित" : "Published", published);
  const short = url
    ? "https://youtu.be/" + new URL(url).searchParams.get("v")
    : "";
  return { url, short, dates };
}
