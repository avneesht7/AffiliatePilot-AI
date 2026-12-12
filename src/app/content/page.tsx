import type { Metadata } from "next";
import { JobsList } from "@/components/research/jobs-list";
import { PageHeader } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Generated Content" };

export default function GeneratedContentPage() {
  return (
    <>
      <PageHeader
        title="Generated Content"
        description="Review research, sources and (from later milestones) articles and videos before exporting. Editing approved content resets its approval."
      />
      <JobsList />
    </>
  );
}
