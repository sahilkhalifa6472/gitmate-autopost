import Explore from "@/components/Explore";
import { base, collections } from "@/lib/site";
export const revalidate = 300;
export const metadata = { title: "Explore" };
export default async function Page() {
  const b = await base();
  return <Explore {...b} cols={await collections(b.repos)} />;
}
