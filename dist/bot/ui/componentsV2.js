"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMessageTitles = getMessageTitles;
exports.messageHasTitle = messageHasTitle;
exports.componentsV2Payload = componentsV2Payload;
exports.installComponentsV2 = installComponentsV2;
const discord_js_1 = require("discord.js");
const rest_1 = require("@discordjs/rest");
const brand_1 = require("./brand");
const COMPONENTS_V2_FLAG = discord_js_1.MessageFlags.IsComponentsV2;
const CONTAINER_TYPE = 17;
const SECTION_TYPE = 9;
const TEXT_DISPLAY_TYPE = 10;
const THUMBNAIL_TYPE = 11;
const MEDIA_GALLERY_TYPE = 12;
const FILE_TYPE = 13;
const MAX_TEXT_LENGTH = 4000;
const MAX_CONTAINER_COMPONENTS = 10;
function getMessageTitles(message) {
    const titles = message.embeds.map(embed => embed.title).filter((title) => Boolean(title));
    const pending = [...message.components];
    while (pending.length) {
        const component = pending.shift();
        if (!isRecord(component))
            continue;
        if (typeof component.content === "string") {
            for (const line of component.content.split("\n")) {
                const heading = line.match(/^#{1,6}\s+(.+)$/)?.[1]?.trim();
                if (heading)
                    titles.push(heading);
            }
        }
        if (Array.isArray(component.components))
            pending.push(...component.components);
    }
    return titles;
}
function messageHasTitle(message, title) {
    return getMessageTitles(message).includes(title);
}
function isRecord(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function toJson(value) {
    if (isRecord(value) && typeof value.toJSON === "function") {
        return value.toJSON();
    }
    return value;
}
function componentFrom(value) {
    const json = toJson(value);
    return isRecord(json) && typeof json.type === "number" ? json : null;
}
function chunkText(value, limit = MAX_TEXT_LENGTH) {
    const chunks = [];
    let remaining = value.trim();
    while (remaining.length > limit) {
        let splitAt = remaining.lastIndexOf("\n", limit);
        if (splitAt < Math.floor(limit / 2))
            splitAt = remaining.lastIndexOf(" ", limit);
        if (splitAt < 1)
            splitAt = limit;
        chunks.push(remaining.slice(0, splitAt).trimEnd());
        remaining = remaining.slice(splitAt).trimStart();
    }
    if (remaining)
        chunks.push(remaining);
    return chunks;
}
function embedLines(value) {
    const embed = toJson(value);
    if (!isRecord(embed))
        return [];
    const lines = [];
    const author = isRecord(embed.author) && typeof embed.author.name === "string" ? embed.author.name : "";
    const title = typeof embed.title === "string" ? embed.title : "";
    const titleUrl = typeof embed.url === "string" ? embed.url : "";
    const description = typeof embed.description === "string" ? embed.description : "";
    const footer = isRecord(embed.footer) && typeof embed.footer.text === "string" ? embed.footer.text : "";
    if (author)
        lines.push(`-# ${author}`);
    if (title)
        lines.push(titleUrl ? `## [${title}](${titleUrl})` : `## ${title}`);
    if (description)
        lines.push(description);
    if (Array.isArray(embed.fields)) {
        for (const valueField of embed.fields) {
            if (!isRecord(valueField))
                continue;
            const name = typeof valueField.name === "string" ? valueField.name : "Field";
            const fieldValue = typeof valueField.value === "string" ? valueField.value : "-";
            lines.push(`**${name}**\n${fieldValue}`);
        }
    }
    if (footer)
        lines.push(`-# ${footer}`);
    if (typeof embed.timestamp === "string" && embed.timestamp) {
        const timestamp = Date.parse(embed.timestamp);
        if (Number.isFinite(timestamp))
            lines.push(`-# <t:${Math.floor(timestamp / 1000)}:f>`);
    }
    return lines;
}
function embedImageMedia(value) {
    const embed = toJson(value);
    if (!isRecord(embed))
        return [];
    const media = [];
    const item = embed.image;
    if (isRecord(item) && typeof item.url === "string" && item.url) {
        media.push({ media: { url: item.url } });
    }
    return media.slice(0, 10);
}
function embedThumbnail(value) {
    const embed = toJson(value);
    if (!isRecord(embed) || !isRecord(embed.thumbnail))
        return null;
    const url = embed.thumbnail.url;
    return typeof url === "string" && url
        ? { media: { url }, description: "B3AR brand mark" }
        : null;
}
function embedAccent(value) {
    const embed = toJson(value);
    return isRecord(embed) && typeof embed.color === "number" ? embed.color : undefined;
}
function brandedEmbed(value) {
    const embed = toJson(value);
    if (!isRecord(embed))
        return value;
    const scope = [
        typeof embed.title === "string" ? embed.title : "",
        isRecord(embed.author) && typeof embed.author.name === "string" ? embed.author.name : ""
    ].join(" ");
    const theme = (0, brand_1.getDigitalCommandTheme)(scope);
    const isBrandPreview = isRecord(embed.image)
        && typeof embed.image.url === "string"
        && embed.image.url.startsWith("attachment://fnt-brand-")
        && typeof embed.color === "number";
    return {
        ...embed,
        color: isBrandPreview ? embed.color : theme.color,
        thumbnail: isRecord(embed.thumbnail) && typeof embed.thumbnail.url === "string"
            ? embed.thumbnail
            : { url: (0, brand_1.getBrandLogoAttachmentUrl)() },
        image: isRecord(embed.image) && typeof embed.image.url === "string"
            ? embed.image
            : { url: (0, brand_1.getDigitalBannerUrl)(theme) }
    };
}
function containerFor(text, accentColor, media = [], thumbnail = null) {
    const containers = [];
    const textChunks = chunkText(text || "No message content.");
    const textComponents = [];
    if (thumbnail) {
        textComponents.push({
            type: SECTION_TYPE,
            components: [{ type: TEXT_DISPLAY_TYPE, content: textChunks.shift() || "No message content." }],
            accessory: { type: THUMBNAIL_TYPE, ...thumbnail }
        });
    }
    textComponents.push(...textChunks.map(content => ({ type: TEXT_DISPLAY_TYPE, content })));
    if (media.length)
        textComponents.push({ type: MEDIA_GALLERY_TYPE, items: media });
    for (let offset = 0; offset < textComponents.length; offset += MAX_CONTAINER_COMPONENTS) {
        const batch = textComponents.slice(offset, offset + MAX_CONTAINER_COMPONENTS);
        const container = { type: CONTAINER_TYPE, components: batch };
        if (accentColor !== undefined)
            container.accent_color = accentColor;
        containers.push(container);
    }
    return containers;
}
function componentsV2Payload(payload) {
    const raw = toJson(payload);
    const data = isRecord(raw) ? { ...raw } : { content: String(raw ?? "") };
    const content = typeof data.content === "string" ? data.content.trim() : "";
    const embeds = Array.isArray(data.embeds) ? data.embeds : [];
    const existingComponents = Array.isArray(data.components)
        ? data.components.map(componentFrom).filter((component) => Boolean(component))
        : [];
    const generated = [];
    if (content)
        generated.push(...containerFor(content));
    for (const embed of embeds) {
        const branded = brandedEmbed(embed);
        const text = embedLines(branded).join("\n\n");
        const converted = containerFor(text, embedAccent(branded), embedImageMedia(branded), embedThumbnail(branded));
        generated.push(...converted);
    }
    delete data.content;
    delete data.embeds;
    delete data.poll;
    delete data.stickers;
    const components = [...generated, ...existingComponents];
    data.components = components.length ? components : containerFor("No message content.");
    data.flags = (typeof data.flags === "number" ? data.flags : 0) | COMPONENTS_V2_FLAG;
    return data;
}
function isMessageRoute(route) {
    return route.includes("/channels/") && route.includes("/messages")
        || route.includes("/webhooks/")
        || route.endsWith("/callback");
}
const OMIT = Symbol("omit-invalid-attachment-reference");
function fileName(file) {
    if (!isRecord(file) || typeof file.name !== "string" || !file.name)
        return null;
    return file.name;
}
function fileNames(files) {
    return Array.isArray(files)
        ? files.map(fileName).filter((name) => Boolean(name))
        : [];
}
function attachmentName(url) {
    if (!url.startsWith("attachment://"))
        return null;
    const name = url.slice("attachment://".length);
    try {
        return decodeURIComponent(name);
    }
    catch {
        return name;
    }
}
function cachedAttachmentCandidate(staleName, availableNames) {
    if (availableNames.includes(staleName))
        return staleName;
    const slashless = staleName.replace(/^attachment:\/\//, "");
    const extensionAt = slashless.lastIndexOf(".");
    const extension = extensionAt >= 0 ? slashless.slice(extensionAt).toLowerCase() : "";
    const stem = extensionAt >= 0 ? slashless.slice(0, extensionAt) : slashless;
    const candidates = availableNames.filter(name => {
        if (extension && !name.toLowerCase().endsWith(extension))
            return false;
        const candidateStem = name.slice(0, name.length - extension.length);
        return candidateStem.startsWith(`${stem}-`) || candidateStem.startsWith(stem);
    });
    return candidates.length === 1 ? candidates[0] : null;
}
function validAttachmentName(staleName, availableNames) {
    return cachedAttachmentCandidate(staleName, availableNames);
}
function sanitizeAttachmentReferences(value, availableNames) {
    if (Array.isArray(value)) {
        return value
            .map(item => sanitizeAttachmentReferences(item, availableNames))
            .filter((item) => item !== OMIT);
    }
    if (!isRecord(value))
        return value;
    const sanitized = {};
    for (const [key, child] of Object.entries(value)) {
        const result = sanitizeAttachmentReferences(child, availableNames);
        if (result !== OMIT)
            sanitized[key] = result;
    }
    if ("media" in value && !isRecord(sanitized.media))
        return OMIT;
    if ("file" in value && !isRecord(sanitized.file))
        return OMIT;
    if (typeof sanitized.url === "string") {
        const stale = attachmentName(sanitized.url);
        if (stale) {
            const replacement = validAttachmentName(stale, availableNames);
            if (!replacement)
                return OMIT;
            sanitized.url = `attachment://${replacement}`;
        }
    }
    if (typeof sanitized.type === "number" && sanitized.type === MEDIA_GALLERY_TYPE) {
        const items = Array.isArray(sanitized.items) ? sanitized.items : [];
        if (!items.length)
            return OMIT;
    }
    if (typeof sanitized.type === "number" && sanitized.type === THUMBNAIL_TYPE) {
        if (!isRecord(sanitized.media)
            || typeof sanitized.media.url !== "string"
            || !sanitized.media.url) {
            return OMIT;
        }
    }
    if (typeof sanitized.type === "number" && sanitized.type === SECTION_TYPE) {
        const sectionComponents = Array.isArray(sanitized.components) ? sanitized.components : [];
        if (!isRecord(sanitized.accessory)) {
            const text = sectionComponents
                .filter(isRecord)
                .map(component => typeof component.content === "string" ? component.content : "")
                .filter(Boolean)
                .join("\n\n") || "Brand image unavailable.";
            return { type: TEXT_DISPLAY_TYPE, content: text };
        }
        if (!sectionComponents.length)
            return OMIT;
    }
    if (typeof sanitized.type === "number" && sanitized.type === FILE_TYPE && !isRecord(sanitized.file)) {
        return OMIT;
    }
    return sanitized;
}
function sanitizePayloadAttachments(payload, files) {
    const sanitized = sanitizeAttachmentReferences(payload, fileNames(files));
    return sanitized === OMIT ? { flags: COMPONENTS_V2_FLAG, components: containerFor("Attachment display unavailable.") } : sanitized;
}
function dedupeComponentIds(value, seen) {
    if (Array.isArray(value)) {
        return value
            .map(item => dedupeComponentIds(item, seen))
            .filter((item) => item !== OMIT);
    }
    if (!isRecord(value))
        return value;
    if (typeof value.custom_id === "string") {
        if (seen.has(value.custom_id)) {
            console.warn(`[components-v2] Removed duplicate component custom_id ${value.custom_id}.`);
            return OMIT;
        }
        seen.add(value.custom_id);
    }
    const deduped = {};
    for (const [key, child] of Object.entries(value)) {
        const result = dedupeComponentIds(child, seen);
        if (result !== OMIT)
            deduped[key] = result;
    }
    if (typeof deduped.type === "number" && deduped.type === 1
        && Array.isArray(deduped.components) && !deduped.components.length) {
        return OMIT;
    }
    return deduped;
}
function safeComponentPayload(payload) {
    const safe = dedupeComponentIds(payload, new Set());
    return safe === OMIT ? { flags: COMPONENTS_V2_FLAG, components: containerFor("No interactive controls available.") } : safe;
}
function withAttachmentMetadata(payload, files) {
    if (!Array.isArray(files) || !files.length)
        return payload;
    const attachments = Array.isArray(payload.attachments)
        ? [...payload.attachments.filter(isRecord)]
        : [];
    const ids = new Set(attachments.map(item => String(item.id ?? "")));
    for (let index = 0; index < files.length; index++) {
        const id = String(index);
        if (ids.has(id))
            continue;
        attachments.push({ id });
        ids.add(id);
    }
    return { ...payload, attachments };
}
function addUnreferencedFileComponents(payload, files) {
    const sanitized = safeComponentPayload(sanitizePayloadAttachments(payload, files));
    if (!Array.isArray(files) || !files.length)
        return sanitized;
    const components = Array.isArray(sanitized.components) ? [...sanitized.components] : [];
    const rendered = JSON.stringify(components);
    for (const file of files) {
        const name = fileName(file);
        if (!name)
            continue;
        const url = `attachment://${name}`;
        if (rendered.includes(url))
            continue;
        components.push({ type: FILE_TYPE, file: { url } });
    }
    return withAttachmentMetadata({ ...sanitized, components }, files);
}
function withReferencedBrandFiles(payload, files) {
    const merged = Array.isArray(files) ? [...files] : [];
    const existingNames = new Set(fileNames(merged));
    for (const file of (0, brand_1.referencedBrandFiles)(payload)) {
        if (existingNames.has(file.name))
            continue;
        existingNames.add(file.name);
        merged.push(file);
    }
    return merged;
}
function convertRestOptions(route, options) {
    if (!isRecord(options.body) || !isMessageRoute(route))
        return options;
    const body = { ...options.body };
    if (route.endsWith("/callback")) {
        const responseType = body.type;
        if (responseType !== 4 && responseType !== 7)
            return options;
        const data = isRecord(body.data) ? componentsV2Payload(body.data) : componentsV2Payload({});
        const files = withReferencedBrandFiles(data, options.files);
        return {
            ...options,
            files,
            body: { ...body, data: addUnreferencedFileComponents(data, files) }
        };
    }
    const data = componentsV2Payload(body);
    const files = withReferencedBrandFiles(data, options.files);
    return { ...options, files, body: addUnreferencedFileComponents(data, files) };
}
function isLegacyFieldConflict(error) {
    return error instanceof Error
        && "code" in error
        && error.code === 50035
        && error.message.includes("MESSAGE_CANNOT_USE_LEGACY_FIELDS_WITH_COMPONENTS_V2");
}
function installComponentsV2(rest) {
    const state = rest;
    if (state.__componentsV2Installed)
        return;
    state.__componentsV2Installed = true;
    const request = rest.request.bind(rest);
    rest.request = async (options) => {
        const converted = {
            ...options,
            ...convertRestOptions(options.fullRoute, options)
        };
        try {
            return await request(converted);
        }
        catch (error) {
            if (options.method !== rest_1.RequestMethod.Patch || !isLegacyFieldConflict(error))
                throw error;
            const match = options.fullRoute.match(/^\/channels\/([^/]+)\/messages\/[^/]+$/);
            if (!match || !isRecord(converted.body))
                throw error;
            const replacement = await request({
                ...converted,
                fullRoute: `/channels/${match[1]}/messages`,
                method: rest_1.RequestMethod.Post
            });
            try {
                await request({
                    fullRoute: options.fullRoute,
                    method: rest_1.RequestMethod.Delete
                });
            }
            catch (deleteError) {
                console.error("[components-v2] Replacement posted, but the legacy message could not be deleted:", deleteError);
            }
            return replacement;
        }
    };
}
