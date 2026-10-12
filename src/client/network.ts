import type { IconName } from "~/client/components/ui";

export const WORK_FIELDS = [
  { key: "SOFTWARE", label: "Software & IT", icon: "code" },
  { key: "ENGINEERING", label: "Engineering", icon: "cog" },
  { key: "MEDICINE", label: "Medicine & health", icon: "medical" },
  { key: "LAW", label: "Law", icon: "scale" },
  { key: "GOVERNMENT", label: "Government & public service", icon: "landmark" },
  { key: "EDUCATION", label: "Education & research", icon: "cap" },
  { key: "FINANCE", label: "Finance & accounting", icon: "rupee" },
  { key: "BUSINESS", label: "Business & entrepreneurs", icon: "briefcase" },
  { key: "MEDIA_ARTS", label: "Media, design & arts", icon: "brush" },
  { key: "SCIENCE", label: "Science", icon: "flask" },
  { key: "AGRICULTURE", label: "Agriculture", icon: "sprout" },
  { key: "DEFENCE", label: "Armed forces & police", icon: "shield" },
  { key: "HOSPITALITY", label: "Hospitality & travel", icon: "cup" },
  { key: "REAL_ESTATE", label: "Real estate & construction", icon: "home" },
  { key: "HOME_CARE", label: "Home & caregiving", icon: "heart" },
  { key: "STUDENT", label: "Students", icon: "book" },
  { key: "RETIRED", label: "Retired", icon: "clock" },
  { key: "OTHER", label: "Other work", icon: "sparkle" },
] as const satisfies readonly { key: string; label: string; icon: IconName }[];

export type WorkField = (typeof WORK_FIELDS)[number]["key"];

const byKey = new Map<string, (typeof WORK_FIELDS)[number]>(WORK_FIELDS.map((f) => [f.key, f]));

export function fieldLabel(key: string | null | undefined) {
  return key ? byKey.get(key)?.label ?? key : "";
}

export function fieldIcon(key: string | null | undefined): IconName {
  return key ? byKey.get(key)?.icon ?? "briefcase" : "briefcase";
}

export interface DirectoryPerson {
  id: string;
  name: string;
  gender: string;
  dateOfBirth: string | null;
  dateOfDeath: string | null;
  profileMediaId: string | null;
  occupation: string | null;
  organization: string | null;
  workField: WorkField | null;
  city: string | null;
  educationDegree: string | null;
  educationInstitution: string | null;
  skills: string[];
  helpTopics: string[];
  openToHelp: boolean;
  email: string | null;
  phone: string | null;
  matchedOn?: string[];
}

export interface HelpRequest {
  id: string;
  familyId: string;
  familyName?: string;
  title: string;
  details: string | null;
  workField: WorkField | null;
  skill: string | null;
  city: string | null;
  status: "OPEN" | "RESOLVED";
  createdAt: string;
  resolvedAt: string | null;
  author: { id: string; displayName: string } | null;
  replyCount: number;
  offerCount: number;
}

/** "Engineering manager at Infosys", or whichever half is known. */
export function roleLine(p: { occupation?: string | null; organization?: string | null }) {
  if (p.occupation && p.organization) return { role: p.occupation, org: p.organization };
  if (p.occupation) return { role: p.occupation, org: null };
  if (p.organization) return { role: "Works", org: p.organization };
  return null;
}

const MATCH_LABELS: Record<string, string> = {
  field: "same field",
  skill: "has the skill",
  city: "same city",
  organization: "works there",
  keywords: "related experience",
  open: "open to help",
};

export function matchSummary(reasons: string[] | undefined) {
  return (reasons ?? [])
    .map((r) => MATCH_LABELS[r])
    .filter(Boolean)
    .slice(0, 3)
    .join(" · ");
}
