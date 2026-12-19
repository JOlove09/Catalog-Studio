import PublicCatalogue from "@/components/PublicCatalogue";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Product catalogue | Catalog Studio",
  robots: { index: false, follow: false },
};
export default async function PublicPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <PublicCatalogue id={(await params).id} />;
}
