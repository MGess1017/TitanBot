export const PROFILE_IDENTITY_VERSION = 1;
export const MAX_PROFILE_BIO_LENGTH = 320;
export const MAX_PROFILE_SHOWCASE_ITEMS = 3;
export const MAX_FEATURED_ACHIEVEMENTS = 10;
export const MAX_PROFILE_FAVORITES = 6;

export type ProfileSocialLink = {
    label: string;
    url: string;
};

export type ProfileShowcaseState = {
    achievementIds: string[];
    milestoneIds: string[];
    statisticIds: string[];
    emojiIds: string[];
};

export type PlayerIdentityState = {
    schemaVersion: typeof PROFILE_IDENTITY_VERSION;
    bio: string;
    socialLinks: ProfileSocialLink[];
    favoriteCommands: string[];
    favoriteActivities: string[];
    favoriteChannelIds: string[];
    showcase: ProfileShowcaseState;
    favoriteAchievementId: string | null;
};

export function defaultPlayerIdentity(): PlayerIdentityState {
    return {
        schemaVersion: PROFILE_IDENTITY_VERSION,
        bio: "",
        socialLinks: [],
        favoriteCommands: [],
        favoriteActivities: [],
        favoriteChannelIds: [],
        showcase: {
            achievementIds: [],
            milestoneIds: [],
            statisticIds: [],
            emojiIds: []
        },
        favoriteAchievementId: null
    };
}

function cleanStrings(value: unknown, max: number, limit = MAX_PROFILE_FAVORITES): string[] {
    if (!Array.isArray(value)) return [];
    return [...new Set(value
        .filter((item): item is string => typeof item === "string")
        .map(item => item.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max))
        .filter(Boolean)
    )].slice(0, limit);
}

function normalizeSocialLinks(value: unknown): ProfileSocialLink[] {
    if (!Array.isArray(value)) return [];
    const links: ProfileSocialLink[] = [];
    for (const raw of value) {
        if (!raw || typeof raw !== "object") continue;
        const candidate = raw as Partial<ProfileSocialLink>;
        if (typeof candidate.label !== "string" || typeof candidate.url !== "string") continue;
        try {
            const url = new URL(candidate.url);
            if (url.protocol !== "https:" && url.protocol !== "http:") continue;
            links.push({
                label: candidate.label.trim().slice(0, 32),
                url: url.toString().slice(0, 512)
            });
        } catch {
            // Invalid links are discarded during normalization.
        }
        if (links.length >= MAX_PROFILE_SHOWCASE_ITEMS) break;
    }
    return links;
}

export function normalizePlayerIdentity(raw: unknown): PlayerIdentityState {
    const source = raw && typeof raw === "object" ? raw as Partial<PlayerIdentityState> : {};
    const showcase: Partial<ProfileShowcaseState> = source.showcase && typeof source.showcase === "object"
        ? source.showcase
        : {};
    return {
        schemaVersion: PROFILE_IDENTITY_VERSION,
        bio: typeof source.bio === "string"
            ? source.bio.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, MAX_PROFILE_BIO_LENGTH)
            : "",
        socialLinks: normalizeSocialLinks(source.socialLinks),
        favoriteCommands: cleanStrings(source.favoriteCommands, 32),
        favoriteActivities: cleanStrings(source.favoriteActivities, 48),
        favoriteChannelIds: cleanStrings(source.favoriteChannelIds, 21).filter(id => /^\d{17,21}$/.test(id)),
        showcase: {
            achievementIds: cleanStrings(showcase.achievementIds, 80, MAX_FEATURED_ACHIEVEMENTS),
            milestoneIds: cleanStrings(showcase.milestoneIds, 80, MAX_PROFILE_SHOWCASE_ITEMS),
            statisticIds: cleanStrings(showcase.statisticIds, 48, MAX_PROFILE_SHOWCASE_ITEMS),
            emojiIds: cleanStrings(showcase.emojiIds, 80, MAX_PROFILE_SHOWCASE_ITEMS)
        },
        favoriteAchievementId: typeof source.favoriteAchievementId === "string"
            ? source.favoriteAchievementId.slice(0, 80)
            : null
    };
}

export function updatePlayerBio(state: PlayerIdentityState, bio: string): PlayerIdentityState {
    return normalizePlayerIdentity({ ...state, bio });
}
