import Explore from "@/components/Explore";
import { base, collections } from "@/lib/site";
export const revalidate = 3600;
export async function generateMetadata() {
  const { settings } = await base();
  return { title: "Explore free open-source apps", description: "Browse every app from the @git.mate reels: real screenshots, live GitHub stars and easy install steps for Windows, Mac, Linux and Android.", alternates: { canonical: settings.mode === "live" ? "/" : "/explore" } };
}
export default async function Page() {
  const b = await base();
  return <Explore {...b} cols={await collections(b.repos)} />;
}
