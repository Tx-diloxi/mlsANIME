import { Segmented } from "@/components/ui/segmented";
import type { Lang } from "@/lib/anime/types";

const OPTIONS: { value: Lang; label: string }[] = [
  { value: "sub", label: "VOSTFR" },
  { value: "dub", label: "VF" },
];

export function LangToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return <Segmented label="Langue" value={lang} options={OPTIONS} onChange={onChange} />;
}
