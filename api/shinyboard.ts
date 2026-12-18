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

type SBPage = {
  data?: SBRecord[];
  current_page?: number;
  last_page?: number;
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const key = process.env.SHINYBOARD_API_KEY;
  if (!key) {
    return res.status(500).json({ error: "Missing SHINYBOARD_API_KEY in Vercel environment variables" });
  }

  try {
    // Use the exact team tag reported by the API: SÁGE (not SáGE).
    const teamTag = encodeURIComponent("SÁGE");
    const records: SBRecord[] = [];
    let page = 1;
    let lastPage = 1;

    do {
      const url = `https://shinyboard.net/api/v1/manage/teams/${teamTag}/shinies?page=${page}`;
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${key}`,
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        const detail = await response.text();
        console.error("ShinyBoard API error", response.status, detail);
        return res.status(response.status).json({
          error: `ShinyBoard API returned HTTP ${response.status}`,
          detail,
          requestedTeam: "SÁGE",
          page,
        });
      }

      const payload = (await response.json()) as SBPage;
      if (!Array.isArray(payload.data)) {
        console.error("Unexpected ShinyBoard response shape", payload);
        return res.status(502).json({
          error: "Unexpected ShinyBoard response: expected a data array",
          page,
        });
      }

      records.push(...payload.data);
      lastPage = Number(payload.last_page || page);
      page++;
    } while (page <= lastPage);

    const catches = records.filter(
      (record) =>
        (record.status == null || record.status === "owned") &&
        Number.isFinite(Number(record.pokemon_id)) &&
        Boolean(record.username?.trim())
    );

    return res.status(200).json({
      catches,
      total: catches.length,
      syncedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("ShinyBoard proxy failed", error);
    return res.status(500).json({
      error: "Unable to fetch ShinyBoard data",
      detail: error instanceof Error ? error.message : String(error),
    });
  }
}
