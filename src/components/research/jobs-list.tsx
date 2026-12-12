"use client";

import Link from "next/link";
import { JobProgress } from "@/components/create/job-progress";
import { EmptyState } from "@/components/ui/primitives";
import { removeJob, useJobStore } from "@/lib/jobs/store";

export function JobsList() {
  const { jobs, runningJobId } = useJobStore();

  if (!jobs.length) {
    return (
      <EmptyState
        title="No generated content yet"
        description="Research results (and later articles, videos and social copy) appear here after you run a generation. Results are stored in this browser only."
        action={
          <Link href="/create" className="text-sm font-semibold text-indigo-600 hover:text-indigo-500">
            Create your first piece →
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {jobs.map((job) => (
        <div key={job.id}>
          <JobProgress job={job} />
          <div className="mt-1 text-right">
            <button
              type="button"
              disabled={runningJobId === job.id}
              onClick={() => removeJob(job.id)}
              className="text-xs text-slate-500 hover:text-rose-600 disabled:opacity-40"
            >
              Remove from this browser
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
