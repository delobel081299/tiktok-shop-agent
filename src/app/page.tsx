import { redirect } from "next/navigation";
import { getSession } from "@/server/auth/context";

export default async function Home() {
  redirect((await getSession()) ? "/tableau-de-bord" : "/connexion");
}
