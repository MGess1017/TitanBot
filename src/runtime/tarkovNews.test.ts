import assert from "node:assert/strict";
import {
    buildTarkovChannelIntro, buildTarkovNewsEmbed, getUnseenTarkovItems,
    parseNikitaTweets, parseTarkovArticleImage, parseTarkovWikiNews, publishTarkovStream,
    type TarkovNewsCursor, type TarkovNewsItem
} from "../features/tarkovNews";

async function runTarkovNewsTests(): Promise<void> {
    const wikiItems = parseTarkovWikiNews(`<ul>
      <li id="n-100" class="card">
        <div class="mb-1.5 flex flex-wrap items-center gap-2">
          <span>Patch</span><span>Battlestate Games</span>
          <time dateTime="2026-11-24T12:33:03+00:00">Nov 24</time>
        </div>
        <h3><a href="https://steam.example/patch-135">Patch 1.3.5.0</a></h3>
        <p>Loading improvements &amp; fixes.</p>
      </li>
      <li id="n-99" class="card">
        <div class="mb-1.5 flex flex-wrap items-center gap-2">
          <span>Battlestate Games</span><time dateTime="2026-11-23T12:00:00+00:00">Nov 23</time>
        </div>
        <h3><a href="https://steam.example/event">Tarkov City Drops!</a></h3>
        <p>Event details &amp; rewards.</p>
      </li>
      <li id="n-98" class="card"><h3><a href="javascript:bad()">Unsafe</a></h3></li>
    </ul>`);
    assert.equal(wikiItems.length, 2);
    assert.equal(wikiItems[0].kind, "patch");
    assert.equal(wikiItems[0].summary, "Loading improvements & fixes.");
    assert.equal(wikiItems[0].creator, "Battlestate Games");
    assert.equal(wikiItems[1].kind, "news");
    assert.equal(wikiItems[1].title, "Tarkov City Drops!");
    assert.equal(
        parseTarkovArticleImage('<meta name="twitter:image" content="https://cdn.example/tarkov.jpg">', "https://example/article"),
        "https://cdn.example/tarkov.jpg"
    );

    const tweetItems = parseNikitaTweets({
        data: [{
            id: "2000000000000000001",
            text: "Studio update: https://t.co/example",
            created_at: "2026-12-04T17:00:00.000Z",
            attachments: { media_keys: ["photo-1"] }
        }],
        includes: {
            users: [{ id: "123", profile_image_url: "https://pbs.twimg.com/profile.jpg" }],
            media: [{ media_key: "photo-1", type: "photo", url: "https://pbs.twimg.com/media/photo.jpg" }]
        }
    });
    assert.equal(tweetItems.length, 1);
    assert.equal(tweetItems[0].url, "https://x.com/nikgeneburn/status/2000000000000000001");
    assert.equal(tweetItems[0].imageUrl, "https://pbs.twimg.com/media/photo.jpg");
    assert.equal(tweetItems[0].avatarUrl, "https://pbs.twimg.com/profile.jpg");

    const firstColor = buildTarkovNewsEmbed(wikiItems[0], () => 0).toJSON().color;
    const secondColor = buildTarkovNewsEmbed(wikiItems[0], () => 0.99).toJSON().color;
    assert.notEqual(firstColor, secondColor, "embed colors should vary with the injected random source");
    assert.match(buildTarkovChannelIntro("patch"), /PATCH BAY/);
    assert.equal(getUnseenTarkovItems(wikiItems, { id: wikiItems[1].id, publishedAt: wikiItems[1].publishedAt })[0].id, wikiItems[0].id);

    let cursor: TarkovNewsCursor | null = null;
    const cursorStore = {
        get: (_stream: string) => cursor,
        markSeen: (_stream: string, item: TarkovNewsItem) => { cursor = { id: item.id, publishedAt: item.publishedAt }; }
    };
    const sent: string[] = [];
    await publishTarkovStream("guild:patch", wikiItems, cursorStore, async item => { sent.push(item.id); });
    assert.deepEqual(sent, [wikiItems[0].id], "first poll should seed one latest article, not the full backlog");
    await publishTarkovStream("guild:patch", wikiItems, cursorStore, async item => { sent.push(item.id); });
    assert.equal(sent.length, 1, "repeated polls should not repost the cursor item");
}

void runTarkovNewsTests().then(() => {
    console.log("Tarkov news feed tests passed");
}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
