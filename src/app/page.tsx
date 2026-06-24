import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { t } from "@/lib/i18n";
import { formatCentsSigned } from "@/lib/format";

const previewBalances = [
  { name: "Camille", cents: 18450 },
  { name: "Léa", cents: 4200 },
  { name: "Hugo", cents: -9300 },
  { name: "Pierre", cents: -13350 },
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-2xl text-center">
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

        <Card className="mt-12 border-border/70 bg-card/80 text-left shadow-sm backdrop-blur">
          <CardContent className="p-6">
            <p className="mb-4 font-heading text-sm font-medium text-muted-foreground">
              {t.balances.title}
            </p>
            <ul className="space-y-3">
              {previewBalances.map((b) => {
                const positive = b.cents >= 0;
                return (
                  <li
                    key={b.name}
                    className="flex items-center justify-between gap-4"
                  >
                    <span className="font-medium text-foreground">{b.name}</span>
                    <span
                      className={`rounded-full px-3 py-1 text-sm font-semibold ${
                        positive
                          ? "bg-positive/10 text-positive"
                          : "bg-negative/10 text-negative"
                      }`}
                    >
                      {formatCentsSigned(b.cents)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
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
