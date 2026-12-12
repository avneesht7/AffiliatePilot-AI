import type { Metadata } from "next";
import { CreateForm } from "@/components/create/create-form";
import { PageHeader } from "@/components/ui/primitives";
import { MAX_PRODUCTS_PER_BATCH } from "@/lib/config";

export const metadata: Metadata = { title: "Create Content" };

export default function CreatePage() {
  return (
    <>
      <PageHeader
        title="Create Content"
        description={`Enter a product name or URL (up to ${MAX_PRODUCTS_PER_BATCH} in bulk mode). Products are researched one at a time from official and trusted web sources.`}
      />
      <CreateForm />
    </>
  );
}
