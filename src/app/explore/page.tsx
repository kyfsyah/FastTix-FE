import React, { Suspense } from "react";
import Navbar from "@/app/components/common/Navbar";
import Footer from "@/app/components/common/Footer";
import ExplorePage from "@/app/components/explore/ExplorePage";

export const metadata = {
  title: "Explore Events - FastTix",
  description: "Discover and browse all upcoming live music festivals, concerts, and tickets on FastTix.",
};

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

async function ExploreContent({ searchParams }: PageProps) {
  const resolvedParams = await searchParams;
  const categoryParam =
    typeof resolvedParams.category === "string"
      ? resolvedParams.category
      : Array.isArray(resolvedParams.category)
      ? resolvedParams.category[0]
      : undefined;
  const queryParam =
    typeof resolvedParams.q === "string"
      ? resolvedParams.q
      : Array.isArray(resolvedParams.q)
      ? resolvedParams.q[0]
      : undefined;

  return (
    <ExplorePage
      initialCategory={categoryParam}
      initialQuery={queryParam}
    />
  );
}

export default function ExploreRoute({ searchParams }: PageProps) {
  return (
    <div className="min-h-screen bg-white flex flex-col font-sans text-slate-800 overflow-x-hidden">
      {/* Reusable Navbar */}
      <Navbar />

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 py-8">
        <Suspense fallback={<div className="py-16 text-center text-slate-400 text-sm font-medium">Loading explore...</div>}>
          <ExploreContent searchParams={searchParams} />
        </Suspense>
      </main>

      {/* Reusable Footer */}
      <Footer />
    </div>
  );
}
