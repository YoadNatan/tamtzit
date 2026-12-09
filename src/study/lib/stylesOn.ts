import { healthOnce } from "./personalCode";

/** Whether the database has section SM (docs/study/summaries.md): a
 *  summary's style and its versions in another length. Health's schema,
 *  asked once a session; false until part 17 is run. Small on purpose: the
 *  reader asks it from the entry chunk, everything else of SM loads later. */
export function stylesOn(): Promise<boolean> {
  return healthOnce().then((h) => Number(h?.schema?.SM ?? 0) >= 1);
}
