import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { RELEASES } from "@/lib/changelog";
import { formatDate } from "@/lib/format";
import { t } from "@/lib/i18n";

export default function ChangelogPage() {
  return (
    <div>
      <PageHeader title={t.changelog.title} description={t.changelog.subtitle} />

      <ol className="relative space-y-8 border-l border-border pl-6">
        {RELEASES.map((release) => (
          <li key={release.version} className="relative">
            <span className="absolute -left-[1.6rem] top-1.5 size-3 rounded-full border-2 border-primary bg-background" />
            <div className="mb-2 flex flex-wrap items-center gap-3">
              <Badge className="font-medium">
                {t.changelog.version} {release.version}
              </Badge>
              <span className="text-sm text-muted-foreground">
                {formatDate(release.date)}
              </span>
            </div>
            <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
              {release.changes.map((change, i) => (
                <li key={i}>{change}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
