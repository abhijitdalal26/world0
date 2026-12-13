import profiles from "./teamProfiles.json";
type Profile = {
  name: string;
  aliases?: string[];
  x: string;
  about: string;
  source: string;
};
const directory: Record<string, Profile[]> = profiles;
export const teamFor = (id: string) => directory[id] ?? [];
