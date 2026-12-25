import { Garden } from "@/components/garden/garden";
import { getEnding, getGardenPages, getRoadStones } from "@/lib/garden";

export default async function GardenPage() {
  const [pages, stones, ending] = await Promise.all([
    getGardenPages(),
    getRoadStones(),
    getEnding(),
  ]);
  return <Garden pages={pages} stones={stones} ending={ending} />;
}
