import { ApiError, apiRequest } from "./api";

export { ApiError };

export type PageantCategory = "miss" | "mr";
export type PageantVoteBundle = "free" | "5" | "20" | "50";

export interface PageantVoteBundleSpec {
  bundle: PageantVoteBundle;
  label: string;
  sublabel: string;
  votesCount: number;
  amountKobo: number;
  priceLabel: string;
  ctaLabel: string;
}

export interface PageantEdition {
  id: string;
  slug: string;
  title: string;
  seasonLabel: string;
  status: "open" | "closed" | "archived";
  isActive: boolean;
  votingEndsAt: string | null;
  pastWinner: {
    eyebrow: string;
    title: string;
    name: string;
    message: string;
    photoUrl: string;
  };
}

export interface PageantContestant {
  id: string;
  editionId: string;
  slug: string;
  category: PageantCategory;
  contestantNumber: string;
  displayName: string;
  department: string;
  levelLabel: string;
  quote: string;
  photoUrl: string;
  votesCount: number;
  position: number;
  positionLabel: string;
  sortOrder: number;
}

export interface PageantVoteRecord {
  id: string;
  editionId: string;
  contestantId: string;
  userId: string;
  category: PageantCategory;
  bundle: PageantVoteBundle;
  votesCount: number;
  amountKobo: number;
  paymentReference: string | null;
  createdAt: string;
}

export interface PageantAward {
  id: string;
  editionId: string;
  title: string;
  recipientName: string;
  badgeColor: string;
  iconTone: "light" | "dark";
  sortOrder: number;
}

export interface PageantOverviewResponse {
  success: true;
  authenticated: boolean;
  edition: PageantEdition;
  category: PageantCategory;
  contestants: PageantContestant[];
  freeVoteUsed: {
    miss: boolean;
    mr: boolean;
  };
  freeVoteUsedForCategory: boolean;
}

export interface PageantContestantResponse {
  success: true;
  authenticated: boolean;
  edition: PageantEdition | null;
  contestant: PageantContestant;
  freeVoteUsed: boolean;
  bundles: PageantVoteBundleSpec[];
}

export interface PageantCastVoteResponse {
  success: true;
  vote: PageantVoteRecord;
  contestant: PageantContestant;
}

export interface PageantLeaderboardResponse {
  success: true;
  edition: PageantEdition;
  category: PageantCategory;
  leaderVotes: number;
  standings: PageantContestant[];
  categories: {
    miss: PageantContestant[];
    mr: PageantContestant[];
  };
}

export interface PageantAwardsResponse {
  success: true;
  edition: PageantEdition;
  awards: PageantAward[];
}

export const DEFAULT_VOTE_BUNDLES: PageantVoteBundleSpec[] = [
  {
    bundle: "free",
    label: "Free vote",
    sublabel: "1 vote",
    votesCount: 1,
    amountKobo: 0,
    priceLabel: "Free",
    ctaLabel: "Cast free vote",
  },
  {
    bundle: "5",
    label: "5 votes",
    sublabel: "₦50 each",
    votesCount: 5,
    amountKobo: 25_000,
    priceLabel: "₦250",
    ctaLabel: "Pay ₦250",
  },
  {
    bundle: "20",
    label: "20 votes",
    sublabel: "₦50 each",
    votesCount: 20,
    amountKobo: 100_000,
    priceLabel: "₦1,000",
    ctaLabel: "Pay ₦1,000",
  },
  {
    bundle: "50",
    label: "50 votes",
    sublabel: "₦50 each",
    votesCount: 50,
    amountKobo: 250_000,
    priceLabel: "₦2,500",
    ctaLabel: "Pay ₦2,500",
  },
];

export function formatVotesCount(votes: number): string {
  return votes.toLocaleString("en-US");
}

export const pageantApi = {
  getOverview(category: PageantCategory = "miss") {
    return apiRequest<PageantOverviewResponse>(
      `/pageant?category=${encodeURIComponent(category)}`
    );
  },

  getContestant(slug: string) {
    return apiRequest<PageantContestantResponse>(
      `/pageant/contestants/${encodeURIComponent(slug)}`
    );
  },

  castVote(slug: string, bundle: PageantVoteBundle) {
    return apiRequest<PageantCastVoteResponse>(
      `/pageant/contestants/${encodeURIComponent(slug)}/vote`,
      {
        method: "POST",
        body: JSON.stringify({ bundle }),
      }
    );
  },

  getLeaderboard(category: PageantCategory = "miss") {
    return apiRequest<PageantLeaderboardResponse>(
      `/pageant/leaderboard?category=${encodeURIComponent(category)}`
    );
  },

  getAwards() {
    return apiRequest<PageantAwardsResponse>("/pageant/awards");
  },
};
