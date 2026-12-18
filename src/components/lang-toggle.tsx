import { Segmented } from "@/components/ui/segmented";
import type { Lang } from "@/lib/anime/types";

const OPTIONS: { value: Lang; label: string }[] = [
  { value: "sub", label: "VOSTFR" },
  { value: "dub", label: "VF" },
];

/** Ne propose que les langues qui existent ; rien tant qu'on ne les connaît pas. */
export function LangToggle({
  lang,
  onChange,
  available,
}: {
  lang: Lang;
  onChange: (l: Lang) => void;
  available: { sub: boolean; dub: boolean };
}) {
  const options = OPTIONS.filter((o) => available[o.value]);
  if (!options.length) return null;
  return <Segmented label="Langue" value={lang} options={options} onChange={onChange} />;
}
