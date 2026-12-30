import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { RequestMethod } from "@discordjs/rest";
import { MessageFlags } from "discord.js";
import { componentsV2Payload, installComponentsV2 } from "../bot/ui/componentsV2";
import {
    B3AR_SANTA_ATTACHMENT_NAME, getBrandLogoAttachmentUrl,
    getDigitalBannerUrl, getDigitalCommandTheme, referencedBrandFiles
} from "../bot/ui/brand";
import {
    BRAND_BANNERS, BRAND_COLOR_PRESETS, BRAND_EMOJIS, BRAND_LOGOS, DEFAULT_BRAND_DRAFT,
    getActiveBrandHoliday, listBrandHolidays
} from "../features/brandSettings";

const converted = componentsV2Payload({
    content: "Status ready",
    embeds: [{
        color: 0x123456,
        title: "Operations",
        description: "All systems normal.",
        fields: [{ name: "Region", value: "North" }],
        image: { url: "attachment://status.png" }
    }],
    components: [{ type: 1, components: [{ type: 2, custom_id: "continue", label: "Continue", style: 1 }] }],
    files: [{ attachment: Buffer.from("image"), name: "status.png" }],
    allowedMentions: { parse: [] }
});

assert.equal("content" in converted, false);
assert.equal("embeds" in converted, false);
assert.equal(converted.flags, MessageFlags.IsComponentsV2);
assert.ok(Array.isArray(converted.components));
const components = converted.components as Array<Record<string, unknown>>;
assert.equal(components[0].type, 17);
assert.equal(components[components.length - 1].type, 1);
assert.equal(JSON.stringify(components).includes("All systems normal."), true);
assert.equal(JSON.stringify(components).includes("attachment://status.png"), true);
assert.ok(Array.isArray(converted.files));
assert.deepEqual(converted.allowedMentions, { parse: [] });

const mascotDirectory = path.resolve(__dirname, "..", "..", "assets", "mascot");
const mascotGif = fs.statSync(path.join(mascotDirectory, B3AR_SANTA_ATTACHMENT_NAME));
const animatedBannerFiles = fs.readdirSync(mascotDirectory)
    .filter(name => /^fnt-(lightning-run|plasma-blue|void-purple|toxic-green|ember-orange|frost-cyan|royal-gold|winter-white|neon-pink|stealth-crimson|firework-finale)\.gif$/.test(name));
assert.ok(mascotGif.size > 0 && mascotGif.size < 256 * 1024,
    "the animated B3AR emoji must fit Discord's custom emoji size limit");
assert.equal(animatedBannerFiles.length, 11, "Brand Studio must ship eleven animated banner GIFs");
for (const filename of animatedBannerFiles) {
    const file = fs.readFileSync(path.join(mascotDirectory, filename));
    assert.equal(file.subarray(0, 6).toString("ascii"), "GIF89a");
    assert.ok(file.length > 0 && file.length < 8 * 1024 * 1024,
        `${filename} must fit a standard Discord upload`);
}
assert.ok(BRAND_LOGOS.length >= 12, "Owner Brand Studio must provide at least twelve logo profiles");
assert.equal(BRAND_BANNERS.length, 11, "Owner Brand Studio must provide the fireworks banner family");
assert.ok(BRAND_COLOR_PRESETS.length >= 16, "Owner Brand Studio must provide at least sixteen palettes");
assert.equal(BRAND_COLOR_PRESETS.length, 25, "Brand Studio palettes must fill the Discord select limit without overflow");
assert.ok(["Midnight Spectrum", "Rose Nebula", "Emerald Luck", "Spring Aurora", "Liberty Spectrum", "Haunted Neon", "Harvest Aurora"]
    .every(name => BRAND_COLOR_PRESETS.some(preset => preset.name === name)), "expanded seasonal color systems must be selectable");
assert.ok(BRAND_EMOJIS.length >= 16, "Owner Brand Studio must provide at least sixteen emoji choices");
assert.ok(listBrandHolidays(Date.UTC(2026, 11, 30), "UTC").length >= 11, "major holiday schedule must include the annual themes");
assert.equal(new Set(listBrandHolidays(Date.UTC(2026, 11, 30), "UTC").map(item => item.id)).size, 11,
    "automatic branding must cover the complete major-holiday set");
assert.equal(getActiveBrandHoliday(Date.UTC(2026, 11, 30), "UTC")?.id, "new-year", "New Year fireworks must supersede Christmas after December 25");
assert.equal(getActiveBrandHoliday(Date.UTC(2026, 11, 30), "UTC")?.draft.logo, "new-year-operator");
assert.equal(getActiveBrandHoliday(Date.UTC(2026, 11, 30), "UTC")?.draft.banner, "firework-finale");
assert.equal(getActiveBrandHoliday(Date.UTC(2026, 11, 25), "UTC")?.id, "christmas");
for (const logo of BRAND_LOGOS.map(item => `b3ar-${item.id}.gif`)) {
    assert.ok(fs.statSync(path.join(mascotDirectory, logo)).size < 256 * 1024,
        `${logo} must fit Discord's animated emoji limit`);
}

const calls: Array<{ route: string; body: unknown; files?: unknown }> = [];
const rest = {
    request: async (options: { fullRoute: `/${string}`; method: RequestMethod; body?: unknown; files?: unknown }) => {
        calls.push({ route: options.fullRoute, body: options.body, files: options.files });
        return {};
    },
    post(fullRoute: `/${string}`, options: { body?: unknown; files?: unknown } = {}) {
        return this.request({ ...options, fullRoute, method: RequestMethod.Post });
    },
    patch(fullRoute: `/${string}`, options: { body?: unknown; files?: unknown } = {}) {
        return this.request({ ...options, fullRoute, method: RequestMethod.Patch });
    }
};
installComponentsV2(rest);

async function assertNoCoolColor(file: Buffer, label: string): Promise<void> {
    const image = await loadImage(file);
    const canvas = createCanvas(image.width, image.height);
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let coolPixels = 0;
    for (let index = 0; index < pixels.length; index += 4) {
        if (pixels[index + 3] < 16) continue;
        if (pixels[index + 2] > pixels[index] * 1.12 || pixels[index + 1] > pixels[index] * 1.12) {
            coolPixels++;
        }
    }
    assert.equal(coolPixels, 0, `${label} must not contain a blue, cyan or green cast`);
}

void (async () => {
    const seasonalLogoIds = new Set(["new-year-operator", "crimson-cupid", "lucky-warden", "spring-sentinel", "service-guardian", "liberty-vanguard", "forge-operator", "hallow-warden", "honor-guard", "harvest-chief"]);
    for (const logo of BRAND_LOGOS.filter(item => !seasonalLogoIds.has(item.id)).map(item => `b3ar-${item.id}.png`)) {
        await assertNoCoolColor(fs.readFileSync(path.join(mascotDirectory, logo)), logo);
    }
    for (const logo of seasonalLogoIds) {
        const png = await loadImage(fs.readFileSync(path.join(mascotDirectory, `b3ar-${logo}.png`)));
        assert.equal(png.width, 192);
        assert.equal(png.height, 192);
    }
    for (const banner of BRAND_BANNERS) {
        const draft = { ...DEFAULT_BRAND_DRAFT, banner: banner.id };
        const theme = getDigitalCommandTheme("brand operations", draft);
        const file = referencedBrandFiles({
            image: { url: getDigitalBannerUrl(theme) }
        })[0];
        assert.ok(file, `${banner.name} banner must resolve to an attachment`);
        assert.equal(file.contentType, "image/gif");
        assert.equal(file.data.subarray(0, 6).toString("ascii"), "GIF89a");
        if (banner.id === "lightning-run") {
            await assertNoCoolColor(file.data, `${banner.name} default banner`);
        }
    }

    await rest.post("/interactions/1/token/callback", {
        body: { type: 5, data: { flags: MessageFlags.Ephemeral } }
    });
    await rest.post("/channels/1/messages", { body: { embeds: [{ title: "Panel" }] } });
    await rest.patch("/channels/1/messages/2", {
        body: { content: "Updated" },
        files: [{ name: "details.txt", data: Buffer.from("details") }]
    });
    await rest.post("/applications/1/commands", { body: { name: "test" } });

    const deferred = calls[0].body as { type: number; data: Record<string, unknown> };
    assert.equal(deferred.data.flags, MessageFlags.Ephemeral);
    assert.equal("components" in deferred.data, false);
    for (const call of calls.slice(1, 3)) {
        const body = call.body as Record<string, unknown>;
        assert.equal(body.flags, MessageFlags.IsComponentsV2);
        assert.equal("content" in body, false);
        assert.equal("embeds" in body, false);
    }
    const edited = calls[2].body as { components: Array<Record<string, unknown>> };
    assert.equal(edited.components[edited.components.length - 1].type, 13);
    assert.deepEqual(calls[3].body, { name: "test" });

    await rest.post("/interactions/2/token/callback", {
        body: {
            type: 7,
            data: {
                embeds: [{
                    title: "Pet Actions",
                    image: { url: "attachment://pet-65636000-468c-4bf6-b07a-0493dbf60615.gif" }
                }]
            }
        },
        files: [{
            name: "pet-65636000-468c-4bf6-b07a-0493dbf60615-2604246f.gif",
            data: Buffer.from("pet-card")
        }]
    });
    const petCallback = calls[calls.length - 1];
    assert.match(JSON.stringify(petCallback.body),
        /attachment:\/\/pet-65636000-468c-4bf6-b07a-0493dbf60615-2604246f\.gif/);
    assert.doesNotMatch(JSON.stringify(petCallback.body),
        /attachment:\/\/pet-65636000-468c-4bf6-b07a-0493dbf60615\.gif/);

    await rest.post("/interactions/3/token/callback", {
        body: {
            type: 7,
            data: {
                embeds: [{
                    title: "Choose the first parent",
                    description: "Breeding Lab"
                }],
                components: [{
                    type: 1,
                    components: [{
                        type: 2,
                        custom_id: "pet:breed_restart",
                        label: "Choose Again",
                        style: 2
                    }]
                }]
            }
        }
    });
    const breedingCallback = calls[calls.length - 1];
    const breedingFiles = breedingCallback.files as Array<{ name: string; data: Buffer }>;
    const breedingData = (breedingCallback.body as {
        data: { attachments?: Array<{ id: string }> };
    }).data;
    assert.equal(breedingFiles.length, 2, "Breeding Lab must attach the B3AR logo and banner");
    assert.deepEqual(
        breedingData.attachments?.map(attachment => attachment.id),
        ["0", "1"],
        "interaction callbacks need attachment IDs for every post-resolution brand file"
    );
    assert.match(JSON.stringify(breedingCallback.body), /attachment:\/\/b3ar-/);
    assert.match(JSON.stringify(breedingCallback.body), /attachment:\/\/fnt-brand-/);

    await rest.post("/channels/1/messages", {
        body: {
            embeds: [{
                title: "Branded command",
                thumbnail: { url: getBrandLogoAttachmentUrl(DEFAULT_BRAND_DRAFT) },
                image: { url: getDigitalBannerUrl(getDigitalCommandTheme("holiday announcement", DEFAULT_BRAND_DRAFT)) }
            }]
        }
    });
    const brandedCall = calls[calls.length - 1];
    const brandedFiles = brandedCall.files as Array<{ name: string; data: Buffer }>;
    assert.ok(brandedFiles.some(file => file.name === getBrandLogoAttachmentUrl(DEFAULT_BRAND_DRAFT).slice("attachment://".length)));
    assert.ok(brandedFiles.some(file =>
        file.name === getDigitalBannerUrl(getDigitalCommandTheme("holiday announcement", DEFAULT_BRAND_DRAFT)).slice("attachment://".length)));
    assert.equal(brandedFiles.every(file => file.data.byteLength > 0), true);
    const brandedData = brandedCall.body as { attachments?: Array<{ id: string }> };
    assert.deepEqual(brandedData.attachments?.map(attachment => attachment.id), ["0", "1"],
        "channel messages also need metadata for files added after MessagePayload resolution");
    await assertNoCoolColor(
        brandedFiles.find(file =>
            file.name === getDigitalBannerUrl(getDigitalCommandTheme("holiday announcement", DEFAULT_BRAND_DRAFT)).slice("attachment://".length))!.data,
        "default black/red command banner"
    );
    const brandedBody = brandedCall.body as {
        components: Array<{
            type: number;
            components: Array<{
                type: number;
                components?: Array<{ type: number; content?: string }>;
                accessory?: { type: number; media?: { url: string } };
                items?: Array<{ media: { url: string } }>;
            }>;
        }>;
    };
    const brandedContainer = brandedBody.components[0];
    const section = brandedContainer.components.find(component => component.type === 9);
    const gallery = brandedContainer.components.find(component => component.type === 12);
    assert.ok(section, "embed thumbnails must render as compact Section accessories");
    assert.equal(section.accessory?.type, 11);
    assert.match(section.accessory?.media?.url || "", /attachment:\/\/b3ar-/);
    assert.equal(section.components?.length, 1);
    assert.ok(gallery, "the banner must remain the only full-width gallery item");
    assert.equal(gallery.items?.length, 1);
    assert.doesNotMatch(gallery.items?.[0].media.url || "", /b3ar-.*\.gif/,
        "the mascot must never be placed in a full-width media gallery");

    const previewDraft = {
        ...DEFAULT_BRAND_DRAFT,
        logo: "winter-watch" as const,
        banner: "winter-white" as const,
        primaryColor: "#B91C1C",
        secondaryColor: "#050505",
        accentColor: "#7F1D1D"
    };
    const previewTheme = getDigitalCommandTheme("pet sanctuary", previewDraft);
    await rest.post("/channels/1/messages", {
        body: {
            embeds: [{
                title: "Unsaved owner brand preview",
                color: previewTheme.color,
                thumbnail: { url: getBrandLogoAttachmentUrl(previewDraft) },
                image: { url: getDigitalBannerUrl(previewTheme) }
            }]
        }
    });
    const previewCall = calls[calls.length - 1];
    const previewFiles = previewCall.files as Array<{ name: string; data: Buffer }>;
    assert.ok(previewFiles.some(file =>
        file.name === getBrandLogoAttachmentUrl(previewDraft).slice("attachment://".length)));
    assert.ok(previewFiles.some(file =>
        file.name === getDigitalBannerUrl(previewTheme).slice("attachment://".length)));
    assert.equal(
        (previewCall.body as { components: Array<{ accent_color?: number }> }).components[0].accent_color,
        Number.parseInt(previewDraft.primaryColor.slice(1), 16),
        "Brand Studio drafts must preserve their exact live preview accent"
    );

    await rest.patch("/channels/1/messages/3", {
        body: {
            embeds: [{
                title: "Missing attachment",
                image: { url: "attachment://never-supplied.gif" }
            }]
        }
    });
    assert.doesNotMatch(JSON.stringify(calls[calls.length - 1].body), /never-supplied\.gif/,
        "a missing attachment must be removed instead of reaching Discord");

    await rest.patch("/channels/1/messages/missing-thumbnail", {
        body: {
            embeds: [{
                title: "Compact thumbnail fallback",
                description: "The text remains readable.",
                thumbnail: { url: "attachment://missing-logo.gif" },
                image: { url: "attachment://safe-banner.png" }
            }]
        },
        files: [{ name: "safe-banner.png", data: Buffer.from("banner") }]
    });
    const missingThumbnailBody = JSON.stringify(calls[calls.length - 1].body);
    assert.doesNotMatch(missingThumbnailBody, /missing-logo\.gif/,
        "a missing compact thumbnail must never reach Discord");
    assert.match(missingThumbnailBody, /The text remains readable/);
    assert.match(missingThumbnailBody, /attachment:\/\/safe-banner\.png/);

    await rest.patch("/channels/1/messages/4", {
        body: {
            embeds: [{
                title: "Ambiguous cache key",
                image: { url: "attachment://pet-owner.gif" }
            }]
        },
        files: [
            { name: "pet-owner-first.gif", data: Buffer.from("first") },
            { name: "pet-owner-second.gif", data: Buffer.from("second") }
        ]
    });
    assert.doesNotMatch(JSON.stringify(calls[calls.length - 1].body), /attachment:\/\/pet-owner\.gif/,
        "an ambiguous stale name must not be mapped to an arbitrary file");
    assert.match(JSON.stringify(calls[calls.length - 1].body), /attachment:\/\/pet-owner-first\.gif/);
    assert.match(JSON.stringify(calls[calls.length - 1].body), /attachment:\/\/pet-owner-second\.gif/);

    await rest.post("/channels/1/messages", {
        body: {
            components: [{
                type: 1,
                components: [
                    { type: 2, custom_id: "pet:breed", label: "Breed", style: 1 },
                    { type: 2, custom_id: "pet:breed", label: "Duplicate", style: 2 }
                ]
            }]
        }
    });
    const duplicateJson = JSON.stringify(calls[calls.length - 1].body);
    assert.equal(duplicateJson.match(/"custom_id":"pet:breed"/g)?.length, 1,
        "duplicate custom IDs must be removed before Discord validation");

    const migrationCalls: Array<{ method: RequestMethod; route: string }> = [];
    const migrationRest = {
        request: async (options: { fullRoute: `/${string}`; method: RequestMethod; body?: unknown }) => {
            migrationCalls.push({ method: options.method, route: options.fullRoute });
            if (options.method === RequestMethod.Patch) {
                throw Object.assign(new Error("embeds[MESSAGE_CANNOT_USE_LEGACY_FIELDS_WITH_COMPONENTS_V2]"), { code: 50035 });
            }
            return { id: options.method === RequestMethod.Post ? "replacement" : "deleted" };
        },
        patch(fullRoute: `/${string}`, options: { body?: unknown }) {
            return this.request({ ...options, fullRoute, method: RequestMethod.Patch });
        }
    };
    installComponentsV2(migrationRest);
    const migrated = await migrationRest.patch("/channels/1/messages/old", {
        body: { embeds: [{ title: "Legacy" }] }
    }) as { id: string };
    assert.equal(migrated.id, "replacement");
    assert.deepEqual(migrationCalls.map(call => call.method), [
        RequestMethod.Patch,
        RequestMethod.Post,
        RequestMethod.Delete
    ]);
    assert.equal(migrationCalls[1].route, "/channels/1/messages");
    console.log("components v2 conversion checks passed");
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
