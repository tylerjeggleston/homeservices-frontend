import { headers } from "next/headers";
import { getStateFromHeaders } from "../../lib/geoState";
import SolarSplash from "../../components/SolarSplash";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Remodel Wiz | Solar Panels For No Upfront Cost",
  description: "Check if no-upfront-cost solar is available for your home. Free to check, no obligation.",
};

export default async function SolarSavingsPage() {
  const userState = await getStateFromHeaders(await headers(), { allowMobile: true });
  return <SolarSplash stateName={userState || null} />;
}
