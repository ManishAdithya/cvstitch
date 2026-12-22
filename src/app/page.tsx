import { sampleState } from "@/domain/sample";
import { Landing } from "@/features/landing/Landing";

// Built once with the site, so the examples are part of the page and never flash in.
const sample = sampleState();

export default function Page() {
  return <Landing sample={sample} />;
}
