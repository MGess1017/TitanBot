import assert from "node:assert/strict";
import {
    buildIgnGamesNewsContent, buildIgnGamesNewsEmbed,     getUnseenIgnItems, parseArticleImageUrl, parseIgnGamesFeed, publishNewIgnItems,
    type IgnGamesFeedCursor, type IgnGamesFeedItem
} from "../features/ignGamesFeed";

async function runIgnGamesFeedTests(): Promise<void> {
    const parsed = parseIgnGamesFeed(`<?xml version="1.0"?>
        <rss><channel>
          <item><guid>article-2</guid><title><![CDATA[New &amp; notable]]></title>
            <link>https://www.ign.com/articles/new</link>
            <description>&lt;p&gt;A &amp; B&lt;/p&gt;</description>
            <pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate>
            <dc:creator>IGN Reporter</dc:creator>
            <media:content url="https://assets.ign.com/article.jpg" type="image/jpeg"/>
          </item>
          <item><guid>article-1</guid><title>Older story</title>
            <link>https://www.ign.com/articles/old</link>
            <pubDate>Mon, 30 Nov 2026 10:00:00 GMT</pubDate>
          </item>
          <item><title>Invalid link</title><link>javascript:alert(1)</link></item>
        </channel></rss>`);

    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].title, "New & notable");
    assert.equal(parsed[0].description, "A & B");
    assert.equal(parsed[0].publishedAt, Date.parse("Tue, 01 Dec 2026 10:00:00 GMT"));
    assert.equal(parsed[0].creator, "IGN Reporter");
    assert.equal(parsed[0].imageUrl, "https://assets.ign.com/article.jpg");
    const embed = buildIgnGamesNewsEmbed(parsed[0]).toJSON();
    assert.match(embed.title || "", /New & notable/);
    assert.equal(embed.image?.url, "https://assets.ign.com/article.jpg");
    assert.match(embed.description || "", /THE HEADLINE/);
    assert.match(buildIgnGamesNewsContent(), /IGN \/\/ DROP ZONE/);
    assert.equal(
        parseArticleImageUrl('<meta property="og:image" content="/images/story.jpg">', "https://www.ign.com/articles/story"),
        "https://www.ign.com/images/story.jpg"
    );
    assert.deepEqual(getUnseenIgnItems(parsed, { id: "article-1", publishedAt: parsed[1].publishedAt }), [parsed[0]]);
    assert.deepEqual(getUnseenIgnItems(parsed, { id: "article-2", publishedAt: parsed[0].publishedAt }), []);

    const agedOutCursor: IgnGamesFeedCursor = { id: "older-no-longer-in-feed", publishedAt: Date.parse("Mon, 30 Nov 2026 10:00:00 GMT") };
    assert.deepEqual(getUnseenIgnItems(parsed, agedOutCursor), [parsed[0]]);
    const noDateItem: IgnGamesFeedItem = { ...parsed[0], id: "undated", publishedAt: null };
    assert.deepEqual(getUnseenIgnItems([noDateItem], agedOutCursor), []);
    assert.deepEqual(getUnseenIgnItems(parsed, null), []);

    let cursor: IgnGamesFeedCursor | null = null;
    const cursorStore = {
        get: () => cursor,
        markSeen: (item: IgnGamesFeedItem) => { cursor = { id: item.id, publishedAt: item.publishedAt }; }
    };
    const published: string[] = [];
    await publishNewIgnItems(parsed, cursorStore, async item => { published.push(item.id); });
    assert.deepEqual(published, []);
    assert.equal(cursor?.id, "article-2");

    const newest = { ...parsed[0], id: "article-3", title: "Newest story" };
    await publishNewIgnItems([newest, ...parsed], cursorStore, async item => { published.push(item.id); });
    assert.deepEqual(published, ["article-3"]);
    assert.equal(cursor?.id, "article-3");

    const failedArticle = { ...newest, id: "article-4" };
    await assert.rejects(
        publishNewIgnItems([failedArticle, newest, ...parsed], cursorStore, async () => { throw new Error("send failed"); }),
        /send failed/
    );
    assert.equal(cursor?.id, "article-3", "failed sends must not advance the cursor");
}

void runIgnGamesFeedTests().then(() => {
    console.log("IGN Games feed tests passed");
}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
