/**
 * Serverless fallback download route (/api/download?id=<circular_id>)
 * Compatible with Vercel / Node serverless platforms.
 * Always responds with Content-Disposition: attachment so the browser downloads the PDF.
 */
import fs from "node:fs";
import path from "node:path";

export default async function handler(req, res) {
  const id = String((req.query && req.query.id) || "").trim();
  if (!id || !/^[a-zA-Z0-9_-]{3,40}$/.test(id)) {
    return res.status(400).json({ error: "Invalid circular id." });
  }

  const root = process.cwd();
  const feedPath = path.join(root, "public", "circulars", "feed.json");

  let feed = [];
  try {
    feed = JSON.parse(fs.readFileSync(feedPath, "utf-8"));
  } catch (err) {
    return res.status(500).json({ error: "Circular manifest not available." });
  }

  const item = feed.find((entry) => entry && entry.id === id);
  if (!item || !item.fileUrl) {
    return res.status(404).json({ error: "Circular not found." });
  }

  const safeName =
    "VTU_Circular_" +
    String(item.title || id)
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 60) +
    ".pdf";

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
  res.setHeader("X-Content-Type-Options", "nosniff");

  // Remote object storage URL (Supabase / S3 / R2)
  if (/^https:\/\//i.test(item.fileUrl)) {
    try {
      const upstream = await fetch(item.fileUrl);
      if (!upstream.ok) {
        return res.status(502).json({ error: "Failed to fetch mirrored PDF." });
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      return res.status(200).send(buf);
    } catch (err) {
      return res.status(502).json({ error: "Upstream storage unavailable." });
    }
  }

  // Local mirrored PDF inside public/circulars/
  const relPath = item.fileUrl.replace(/^\/+/, "");
  const absPath = path.resolve(root, relPath);
  const allowedDir = path.resolve(root, "public", "circulars");
  if (!absPath.startsWith(allowedDir) || !fs.existsSync(absPath)) {
    return res.status(404).json({ error: "Mirrored PDF file missing." });
  }

  const fileBuf = fs.readFileSync(absPath);
  return res.status(200).send(fileBuf);
}
