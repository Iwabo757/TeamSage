export type ShinyBoardRecord = {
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

export async function getShinyBoardCatches(): Promise<ShinyBoardRecord[]> {
  const response = await fetch("/api/shinyboard");
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `ShinyBoard fetch failed: ${response.status}`);
  }
  const body = await response.json();
  return body.catches || [];
}
