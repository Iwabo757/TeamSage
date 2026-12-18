import type { VercelRequest, VercelResponse } from "@vercel/node";

type SBRecord = {
  id: number | string;
  username: string;
  pokemon_id: number;
  pokemon: string;
  status?: string;
  date_found?: string | null;
  screenshot_url?: string | null;
  secret_shiny?: boolean;
  is_alpha?: boolean;
};
type SBPage = { data?: SBRecord[]; current_page?: number; last_page?: number };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const key = process.env.SHINYBOARD_API_KEY;
  if (!key) return res.status(500).json({ error: "Missing SHINYBOARD_API_KEY" });

  try {
    const teamTag = encodeURIComponent("SáGE");
    const records: SBRecord[] = [];
    let page = 1, lastPage = 1;
    do {
      const response = await fetch(
        `https://shinyboard.net/api/v1/manage/teams/${teamTag}/shinies?page=${page}`,
        { headers: { Authorization: `Bearer ${key}`, Accept: "application/json" } }
      );
      if (!response.ok) return res.status(response.status).json({
        error: "ShinyBoard request failed", detail: await response.text()
      });
      const payload = await response.json() as SBPage;
      records.push(...(payload.data || []));
      lastPage = Number(payload.last_page || page);
      page++;
    } while (page <= lastPage);

    const catches = records.filter(r =>
      (r.status == null || r.status === "owned") &&
      Number.isFinite(Number(r.pokemon_id)) && Boolean(r.username)
    );
    return res.status(200).json({ catches, total: catches.length, syncedAt: new Date().toISOString() });
  } catch (e) {
    console.error("ShinyBoard proxy failed", e);
    return res.status(500).json({ error: "Unable to fetch ShinyBoard data" });
  }
}
