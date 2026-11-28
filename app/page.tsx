import { requireChatGPTUser } from "./chatgpt-auth";
import Diary from "./ui/diary";
import selection from "../public/selection.json";
import basics from "../public/basics.json";
import type { Product } from "./model";
export const dynamic = "force-dynamic";
export default async function Home() {
  await requireChatGPTUser("/");
  return <Diary selected={[...selection, ...basics] as Product[]} />;
}
