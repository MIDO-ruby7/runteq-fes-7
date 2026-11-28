export type EntryType = "individual" | "team";

export type PublicEntry = {
  id: string;
  name: string;
  description: string;
  appUrl: string;
  repoUrl: string | null;
  imageUrl: string | null;
  techStack: string;
  entryType: EntryType;
  teamMemberNames: string;
  category: string;
  ownerName: string;
  ownerLogin: string;
  createdAt: number;
};

export type VotingEntry = PublicEntry & {
  votedByMe: boolean;
  block: "self" | "team" | null;
};

export type EntryDetail = PublicEntry & {
  hidden: boolean;
  ownerId: string;
  teamGithubLogins: string[];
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
};
