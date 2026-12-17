import { redirect } from "next/navigation";

/** The home page goes straight to the budget (which asks visitors to sign in first). */
export default function Home() {
  redirect("/budget");
}
