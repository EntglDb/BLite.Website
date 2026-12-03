<template>
  <div class="doc-page">
    <h1>Full-text search</h1>
    <p class="lead">A full-text index is an inverted index on a string property. It finds the documents that contain the words of a query, accent- and case-insensitively, and ranks them with BM25. Available on typed and schema-less collections since 5.3.0.</p>

    <section>
      <h2>Declare an index</h2>
      <p>Declare the index in <code>OnModelCreating</code>. When the context opens, the index is created and filled from the documents already in the collection.</p>
      <pre><code><span class="keyword">using</span> BLite.Bson;
<span class="keyword">using</span> BLite.Core;
<span class="keyword">using</span> BLite.Core.Collections;
<span class="keyword">using</span> BLite.Core.Metadata;

<span class="keyword">public partial class</span> <span class="type">BlogContext</span> : <span class="type">DocumentDbContext</span>
{
    <span class="keyword">public</span> <span class="type">DocumentCollection</span>&lt;<span class="type">ObjectId</span>, <span class="type">Article</span>&gt; Articles { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="keyword">null</span>!;

    <span class="keyword">public</span> BlogContext(<span class="keyword">string</span> path) : <span class="keyword">base</span>(path) { }

    <span class="keyword">protected override void</span> OnModelCreating(<span class="type">ModelBuilder</span> modelBuilder)
    {
        <span class="comment">// Default name: "idx_fts_Body"</span>
        modelBuilder.Entity&lt;<span class="type">Article</span>&gt;()
            .HasFullTextIndex(a => a.Body);
    }
}</code></pre>
      <p>The default name is <code>idx_fts_</code> followed by the property name, as written in C#. Pass a second argument to choose another: <code>HasFullTextIndex(a => a.Body, "body_text")</code>. A property can have a full-text index and a B-tree index at the same time; equality and range conditions use the B-tree.</p>
    </section>

    <section>
      <h2>Create an index at runtime</h2>
      <pre><code><span class="keyword">await</span> db.Articles.CreateFullTextIndexAsync(a => a.Body);</code></pre>
      <p>The index is filled from the existing documents while writers to the collection wait. If an index of that name already exists and is a full-text index, it is returned; if it is another kind of index, the call throws <code>InvalidOperationException</code>.</p>
    </section>

    <section>
      <h2>Filter with FullTextMatch</h2>
      <p><code>FullTextMatch</code> is an extension on <code>string?</code> in the <code>BLite.Core</code> namespace. In a LINQ <code>Where</code> it keeps the documents whose property contains every term of the query.</p>
      <pre><code><span class="keyword">using</span> BLite.Core;         <span class="comment">// FullTextMatch</span>
<span class="keyword">using</span> BLite.Core.Query;   <span class="comment">// ToListAsync</span>

<span class="keyword">var</span> hits = db.Articles.AsQueryable()
    .Where(a => a.Body.FullTextMatch(<span class="string">"quick fox"</span>))
    .ToList();

<span class="comment">// Combined with other conditions</span>
<span class="keyword">var</span> recent = <span class="keyword">await</span> db.Articles.AsQueryable()
    .Where(a => a.Body.FullTextMatch(<span class="string">"fox"</span>) &amp;&amp; a.Year > <span class="number">2000</span>)
    .ToListAsync();

<span class="keyword">int</span> count = db.Articles.AsQueryable().Count(a => a.Body.FullTextMatch(<span class="string">"quick"</span>));</code></pre>
      <ul>
        <li>At the top of a <code>Where</code>, or as one side of <code>&amp;&amp;</code>, the match is served by the full-text index; the other conditions are checked on the documents it returns.</li>
        <li>Under <code>||</code> or <code>!</code>, or on a property without a full-text index, it is evaluated per document with the same rules, and the results are the same.</li>
        <li><code>FullTextMatch</code> returns results in no particular order and without scores. To rank, use <code>FullTextSearchAsync</code>.</li>
      </ul>
    </section>

    <section>
      <h2>Ranked search</h2>
      <p><code>FullTextSearchAsync(indexName, query, k, matchAllTerms)</code> returns the <code>k</code> best matches, best first, as <code>FullTextSearchResult&lt;T&gt;</code> values with a <code>Document</code> and its BM25 <code>Score</code>.</p>
      <pre><code><span class="comment">// The 10 best matches containing every term</span>
<span class="keyword">await foreach</span> (<span class="keyword">var</span> hit <span class="keyword">in</span> db.Articles.FullTextSearchAsync(<span class="string">"idx_fts_Body"</span>, <span class="string">"quick fox"</span>, k: <span class="number">10</span>))
{
    Console.WriteLine($<span class="string">"{hit.Score:F2} {hit.Document.Title}"</span>);
}

<span class="comment">// Documents with any of the terms; those with more, and rarer, terms rank higher</span>
<span class="keyword">var</span> anyTerm = db.Articles.FullTextSearchAsync(<span class="string">"idx_fts_Body"</span>, <span class="string">"quick fox"</span>, k: <span class="number">10</span>, matchAllTerms: <span class="keyword">false</span>);</code></pre>
      <ul>
        <li><code>matchAllTerms</code> defaults to <code>true</code>: only documents containing every query term qualify.</li>
        <li>Scores use BM25 with <code>k1 = 1.2</code> and <code>b = 0.75</code>. A higher score is more relevant. Scores compare only within one search, not across searches or indexes.</li>
        <li>An unknown index name throws <code>ArgumentException</code>.</li>
        <li>The method takes an optional <code>CancellationToken</code> as its last argument.</li>
      </ul>
    </section>

    <section>
      <h2>How text is analyzed</h2>
      <p>Documents and queries go through the same steps, so a document matches a query exactly when it contains every query term, with or without an index:</p>
      <ol>
        <li>Accents are removed (Unicode decomposition, then combining marks dropped).</li>
        <li>Letters are lowercased with the invariant culture.</li>
        <li>Every character that is not a letter or a digit separates terms: spaces, punctuation, symbols, and characters outside the Basic Multilingual Plane such as emoji.</li>
        <li>A term longer than 32 bytes of UTF-8 is cut to that length, at a character boundary.</li>
      </ol>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Text</th><th>Terms</th></tr></thead>
          <tbody>
            <tr><td><code>"Café, au lait!"</code></td><td><code>cafe</code> <code>au</code> <code>lait</code></td></tr>
            <tr><td><code>"Naïve résumé (2024)"</code></td><td><code>naive</code> <code>resume</code> <code>2024</code></td></tr>
            <tr><td><code>"e-mail C# .NET"</code></td><td><code>e</code> <code>mail</code> <code>c</code> <code>net</code></td></tr>
            <tr><td><code>"Straße"</code></td><td><code>straße</code> (does not match <code>strasse</code>)</td></tr>
            <tr><td><code>"東京タワー"</code></td><td><code>東京タワー</code> (one term)</td></tr>
          </tbody>
        </table>
      </div>
      <p>A document whose text has no term is not indexed, and a query without any term matches nothing. A <code>null</code> property never matches.</p>
    </section>

    <section>
      <h2>Schema-less collections</h2>
      <p>On a <code>DynamicCollection</code>, index a field by name, with dot notation for nested fields, and search it the same way. Results are <code>FullTextSearchResult&lt;BsonDocument&gt;</code>.</p>
      <pre><code><span class="keyword">var</span> notes = engine.GetOrCreateCollection(<span class="string">"notes"</span>);
<span class="keyword">await</span> notes.CreateFullTextIndexAsync(<span class="string">"text"</span>);   <span class="comment">// default name: "idx_fts_text"</span>

<span class="keyword">await foreach</span> (<span class="keyword">var</span> hit <span class="keyword">in</span> notes.FullTextSearchAsync(<span class="string">"idx_fts_text"</span>, <span class="string">"quick fox"</span>, k: <span class="number">10</span>))
{
    <span class="keyword">if</span> (hit.Document.TryGetString(<span class="string">"title"</span>, <span class="keyword">out var</span> title))
        Console.WriteLine($<span class="string">"{hit.Score:F2} {title}"</span>);
}</code></pre>
      <p>Field names are lowercased, so the default name of an index on <code>"Text"</code> is also <code>idx_fts_text</code>. The index is filled from the documents already in the collection.</p>
    </section>

    <section>
      <h2>Limitations</h2>
      <ul>
        <li><strong>Whole terms only.</strong> No stemming, phrase, prefix or fuzzy matching: <code>"run"</code> does not match <code>"running"</code>.</li>
        <li><strong>No word segmentation</strong> for scripts written without spaces, such as Chinese or Japanese: each run of letters is one term, cut to 32 bytes (about ten ideographs).</li>
        <li><strong>Only <code>FullTextSearchAsync</code> ranks.</strong> <code>FullTextMatch</code> filters without scores.</li>
        <li><strong>BLQL has no full-text operator.</strong> Use the typed or <code>DynamicCollection</code> methods.</li>
        <li><strong>Write cost.</strong> Each document touches one index page per distinct term, so single-document writes cost noticeably more than without the index. Insert and update in batches (<code>InsertBulkAsync</code>, or one explicit transaction) where possible.</li>
      </ul>
    </section>

    <section>
      <h2>Compatibility</h2>
      <p>A collection with a full-text index records that it requires the feature, so 5.3 and later versions without it refuse to open the database. Releases before 5.3 cannot refuse: do not open a database that has a full-text index for writing with BLite older than 5.3.</p>
    </section>

    <section>
      <h2>Next steps</h2>
      <div class="next-links">
        <router-link to="/docs/querying" class="next-card">
          <h4>Querying</h4>
          <p>LINQ over B-tree indexes, projections and async terminals</p>
        </router-link>
        <router-link to="/docs/dynamic-api" class="next-card">
          <h4>Schema-less API</h4>
          <p>BLiteEngine and DynamicCollection</p>
        </router-link>
      </div>
    </section>
  </div>
</template>
