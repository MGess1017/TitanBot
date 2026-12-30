"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_PROFILE_FAVORITES = exports.MAX_FEATURED_ACHIEVEMENTS = exports.MAX_PROFILE_SHOWCASE_ITEMS = exports.MAX_PROFILE_BIO_LENGTH = exports.PROFILE_IDENTITY_VERSION = void 0;
exports.defaultPlayerIdentity = defaultPlayerIdentity;
exports.normalizePlayerIdentity = normalizePlayerIdentity;
exports.updatePlayerBio = updatePlayerBio;
exports.PROFILE_IDENTITY_VERSION = 1;
exports.MAX_PROFILE_BIO_LENGTH = 320;
exports.MAX_PROFILE_SHOWCASE_ITEMS = 3;
exports.MAX_FEATURED_ACHIEVEMENTS = 10;
exports.MAX_PROFILE_FAVORITES = 6;
function defaultPlayerIdentity() {
    return {
        schemaVersion: exports.PROFILE_IDENTITY_VERSION,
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
function cleanStrings(value, max, limit = exports.MAX_PROFILE_FAVORITES) {
    if (!Array.isArray(value))
        return [];
    return [...new Set(value
            .filter((item) => typeof item === "string")
            .map(item => item.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max))
            .filter(Boolean))].slice(0, limit);
}
function normalizeSocialLinks(value) {
    if (!Array.isArray(value))
        return [];
    const links = [];
    for (const raw of value) {
        if (!raw || typeof raw !== "object")
            continue;
        const candidate = raw;
        if (typeof candidate.label !== "string" || typeof candidate.url !== "string")
            continue;
        try {
            const url = new URL(candidate.url);
            if (url.protocol !== "https:" && url.protocol !== "http:")
                continue;
            links.push({
                label: candidate.label.trim().slice(0, 32),
                url: url.toString().slice(0, 512)
            });
        }
        catch {
            // Invalid links are discarded during normalization.
        }
        if (links.length >= exports.MAX_PROFILE_SHOWCASE_ITEMS)
            break;
    }
    return links;
}
function normalizePlayerIdentity(raw) {
    const source = raw && typeof raw === "object" ? raw : {};
    const showcase = source.showcase && typeof source.showcase === "object"
        ? source.showcase
        : {};
    return {
        schemaVersion: exports.PROFILE_IDENTITY_VERSION,
        bio: typeof source.bio === "string"
            ? source.bio.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, exports.MAX_PROFILE_BIO_LENGTH)
            : "",
        socialLinks: normalizeSocialLinks(source.socialLinks),
        favoriteCommands: cleanStrings(source.favoriteCommands, 32),
        favoriteActivities: cleanStrings(source.favoriteActivities, 48),
        favoriteChannelIds: cleanStrings(source.favoriteChannelIds, 21).filter(id => /^\d{17,21}$/.test(id)),
        showcase: {
            achievementIds: cleanStrings(showcase.achievementIds, 80, exports.MAX_FEATURED_ACHIEVEMENTS),
            milestoneIds: cleanStrings(showcase.milestoneIds, 80, exports.MAX_PROFILE_SHOWCASE_ITEMS),
            statisticIds: cleanStrings(showcase.statisticIds, 48, exports.MAX_PROFILE_SHOWCASE_ITEMS),
            emojiIds: cleanStrings(showcase.emojiIds, 80, exports.MAX_PROFILE_SHOWCASE_ITEMS)
        },
        favoriteAchievementId: typeof source.favoriteAchievementId === "string"
            ? source.favoriteAchievementId.slice(0, 80)
            : null
    };
}
function updatePlayerBio(state, bio) {
    return normalizePlayerIdentity({ ...state, bio });
}
