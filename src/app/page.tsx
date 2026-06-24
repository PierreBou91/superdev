import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-xl text-center">
        <MountainMark className="mx-auto mb-8 h-20 w-20 text-primary" />
        <p className="font-heading text-sm uppercase tracking-[0.3em] text-muted-foreground">
          {t.app.place}
        </p>
        <h1 className="mt-2 font-heading text-5xl font-semibold text-foreground sm:text-6xl">
          {t.app.name}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-lg text-muted-foreground">
          {t.app.tagline}
        </p>

        <div className="mt-8">
          <Button
            size="lg"
            nativeButton={false}
            className="rounded-full px-8"
            render={<Link href="/login" />}
          >
            {t.auth.signIn}
          </Button>
        </div>
      </div>
    </main>
  );
}

function MountainMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M6 52 L26 16 L38 38 L46 24 L58 52 Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path
        d="M6 52 L26 16 L38 38 L46 24 L58 52"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M21 24 L26 16 L31 24"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
