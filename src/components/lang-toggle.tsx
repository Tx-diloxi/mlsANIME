import { LANG_OPTIONS } from "@/lib/anime/lang";
import { Segmented } from "@/components/ui/segmented";
import type { Lang } from "@/lib/anime/types";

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
  const options = LANG_OPTIONS.filter((o) => available[o.value]);
  if (!options.length) return null;
  return <Segmented label="Langue" value={lang} options={options} onChange={onChange} />;
}
