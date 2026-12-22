import Nav from "@/components/Nav";
import DbCard from "@/components/DbCard";

// Works while the database is down: nothing here reads the store.
export const dynamic = "force-dynamic";
export default function DatabasePage() {
  return (
    <>
      <Nav />
      <div className="wrap">
        <div className="ph"><h1>Database</h1></div>
        <div className="sub">Move all data from Upstash to Supabase. Upstash is only read, nothing is deleted there.</div>
        <DbCard />
      </div>
    </>
  );
}
