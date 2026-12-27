import test from "node:test";
import assert from "node:assert/strict";
import { dateOnly, sourceInfo } from "../src/sourceInfo.js";
import { lectureMetadata } from "../src/duration.js";
const videoUrl = "https://youtu.be/rfscVS0vtbw";
test("source strips tracking and separates class and upload dates", () => {
  const info = sourceInfo({
    videoUrl: videoUrl + "?t=50",
    classDate: "2024-02-29",
    uploadDate: "2024-03-01",
    publishedDate: "2024-03-02",
  });
  assert.equal(info.short, videoUrl);
  assert.deepEqual(info.dates, [
    "Class held · 29 February 2024",
    "Uploaded · 1 March 2024",
  ]);
});
test("invalid or absent source never substitutes a notes date", () => {
  assert.equal(dateOnly("2025-02-29"), "");
  const info = sourceInfo({
    videoUrl: "javascript:alert(1)",
    uploadDate: "2026-01-01",
    date: "2026-01-01",
  });
  assert.ok(!info.url);
  assert.deepEqual(info.dates, []);
});
test("YouTube publication day stays distinct from a class or upload", async () => {
  const meta = await lectureMetadata(videoUrl, "key", async () =>
    Response.json({
      items: [
        {
          contentDetails: { duration: "PT3H" },
          snippet: { publishedAt: "2024-12-30T23:00:00Z" },
        },
      ],
    }),
  );
  assert.deepEqual(sourceInfo({ videoUrl, ...meta }).dates, [
    "Published · 30 December 2024",
  ]);
});
test("public upload date is displayed in Hindi", async () => {
  const meta = await lectureMetadata(
    videoUrl,
    "",
    async () =>
      new Response(
        '<meta itemprop="duration" content="PT3H"><meta content="2018-07-11" itemprop="uploadDate">',
      ),
  );
  assert.match(
    sourceInfo({ videoUrl, ...meta }, true).dates[0],
    /^अपलोड .*2018/,
  );
});
