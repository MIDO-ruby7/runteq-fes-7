export type EntryType = "individual" | "team";

export type StampCount = { stamp: string; count: number };

export type PublicEntry = {
  id: string;
  name: string;
  description: string;
  appUrl: string;
  repoUrl: string | null;
  imageUrl: string | null;
  ogImage: string | null;
  techStack: string;
  entryType: EntryType;
  teamMemberNames: string;
  category: string;
  ownerName: string;
  ownerLogin: string;
  createdAt: number;
  displayName: string;
  devStyle: "solo" | "team";
  iconUrl: string;
  authorIcon: string;
  nameReading: string;
  appReading: string;
  xUrl: string | null;
  publicTimes: string | null;
  highlights: string;
  whyMade: string;
  techComposition: string;
  craftPoints: string;
  youtubeId: string;
  teamName: string;
  memberLine: string;
  repName: string;
  clipPath: string | null;
  clipMime: string | null;
};

export type VotingEntry = PublicEntry & {
  votedByMe: boolean;
  myComment: string | null;
  block: "self" | "team" | null;
};

export type EntryDetail = PublicEntry & {
  hidden: boolean;
  verified: boolean;
  ownerId: string;
  teamGithubLogins: string[];
  iconPath: string;
  iconSource: string;
  cohort: string;
  timesUrl: string | null;
  showTimes: string;
  memberTimes: string;
  repoPublic: boolean;
  repoNone: boolean;
  organizerNote: string;
  whyMade: string;
  techComposition: string;
  craftPoints: string;
};

export type AdminEntry = EntryDetail & {
  voteCount: number;
};

export type EntryDraft = {
  name: string;
  description: string;
  appUrl: string;
  repoUrl: string;
  imageUrl: string;
  techStack: string;
  entryType: EntryType;
  teamMemberNames: string;
  teamGithubLogins: string;
  category: string;
  displayName: string;
  nameReading: string;
  appReading: string;
  iconPath: string;
  iconSource: string;
  cohort: string;
  xUrl: string;
  timesUrl: string;
  showTimes: string;
  teamName: string;
  memberLine: string;
  repName: string;
  memberTimes: string;
  repoPublic: boolean;
  repoNone: boolean;
  highlights: string;
  organizerNote: string;
  whyMade: string;
  techComposition: string;
  craftPoints: string;
  youtubeId: string;
};
