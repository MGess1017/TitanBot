import assert from "node:assert/strict";
import {
    buildRoleStudioHome, buildRoleStudioRegion, COUNTRY_ROLES, GAME_ROLES, ROLE_STUDIO_REGIONS, SPECIAL_ROLES
} from "../features/roleStudio";

const home = buildRoleStudioHome();
assert.equal(COUNTRY_ROLES.length, 197, "the studio covers all 193 UN member states, observer states, Taiwan and Kosovo");
assert.equal(new Set(COUNTRY_ROLES.map(country => country.code)).size, COUNTRY_ROLES.length, "country codes must be unique");
assert.equal(SPECIAL_ROLES.length, 25, "the signal, identity and region catalog fits one Discord select menu");
assert.equal(new Set(SPECIAL_ROLES.map(role => role.id)).size, SPECIAL_ROLES.length);
assert.ok(SPECIAL_ROLES.some(role => role.id === "updates_ping"));
assert.equal(GAME_ROLES.length, 4);
assert.equal(GAME_ROLES.find(role => role.id === "rob_run")?.color, 0x8b5cf6);
assert.equal(GAME_ROLES.find(role => role.id === "escape_from_tarkov")?.name, "🎒 EFT");
assert.equal(home.components.length, 3);
assert.equal(home.components[1].components.length, 1);
assert.equal(home.components[1].components[0].options.length, 25);
assert.equal(home.components[2].components[0].options.length, 4);

for (const region of ROLE_STUDIO_REGIONS) {
    const countries = COUNTRY_ROLES.filter(country => country.region === region.id);
    const pages = Math.ceil(countries.length / 25);
    const renderedCodes = new Set<string>();
    for (let page = 0; page < pages; page++) {
        const payload = buildRoleStudioRegion(region.id, page);
        assert.equal(payload.embeds.length, 1);
        const select = payload.components[0].components[0];
        assert.ok(select.options.length > 0 && select.options.length <= 25);
        for (const option of select.options) renderedCodes.add(option.value);
    }
    assert.equal(renderedCodes.size, countries.length, `${region.label} must expose every country exactly once`);
    assert.ok(buildRoleStudioRegion(region.id, -4).embeds[0].description?.includes("Page **1/"));
}

assert.throws(() => buildRoleStudioRegion("invalid"), /no longer exists/);
console.log("Role Studio catalog and pagination tests passed");
