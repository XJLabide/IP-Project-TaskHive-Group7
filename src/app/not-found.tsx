import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function NotFound() {
  return (
    <main className="grid min-h-[60vh] place-items-center p-6">
      <Card className="w-full max-w-md">
        <CardContent className="grid gap-4 p-6 text-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#D19300] dark:text-[#FFD50D]">
              TaskHive
            </p>
            <h1 className="mt-2 text-2xl font-bold">Page not found</h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
              The page you are looking for does not exist or is no longer available.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/tasks">Browse tasks</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Go home</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
