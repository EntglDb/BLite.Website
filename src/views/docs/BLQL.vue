<template>
  <div class="doc-page">
    <h1>BLQL, the BLite Query Language</h1>
    <p class="lead">
      BLQL queries schema-less collections. Modeled on MQL, the MongoDB query language, it filters, sorts,
      projects and pages the <code>BsonDocument</code> results of a <code>DynamicCollection</code>,
      from a JSON string or a fluent C# API, with no compile-time types.
    </p>

    <div class="info-box">
      <div class="info-header">BLQL and LINQ</div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th></th><th>LINQ (<code>DocumentDbContext</code>)</th><th>BLQL (<code>DynamicCollection</code>)</th></tr>
          </thead>
          <tbody>
            <tr><td>Entry point</td><td><code>.AsQueryable()</code></td><td><code>.Query()</code>, <code>.Query(filter)</code>, <code>.Query(filterJson)</code></td></tr>
            <tr><td>Types</td><td>Checked at compile time</td><td><code>BsonDocument</code>, checked at run time</td></tr>
            <tr><td>JSON string queries</td><td>No</td><td>Yes, MQL-style</td></tr>
            <tr><td>Filters in C#</td><td>Lambda expressions</td><td><code>BlqlFilter</code> factories</td></tr>
            <tr><td>Projection</td><td>LINQ <code>Select</code></td><td><code>BlqlProjection.Include</code> / <code>Exclude</code></td></tr>
            <tr><td>Unknown operators</td><td>Not expressible</td><td>Rejected with <code>FormatException</code></td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <section>
      <h2>Getting started</h2>
      <p>Import the namespace and call <code>.Query()</code> on a <code>DynamicCollection</code>:</p>
      <pre><code><span class="keyword">using</span> BLite.Core.Query.Blql;

<span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"data.db"</span>);
<span class="keyword">var</span> col = engine.GetOrCreateCollection(<span class="string">"users"</span>);

<span class="comment">// Option A: JSON string (MQL-style)</span>
<span class="keyword">var</span> docs = col.Query(<span class="string">"""{ "status": "active", "age": { "$gt": 18 } }"""</span>)
              .Sort(<span class="string">"""{ "name": 1 }"""</span>)
              .Skip(<span class="number">0</span>).Take(<span class="number">20</span>)
              .ToList();

<span class="comment">// Option B: fluent C# API</span>
<span class="keyword">var</span> docs = col.Query()
              .Filter(<span class="type">BlqlFilter</span>.And(
                  <span class="type">BlqlFilter</span>.Eq(<span class="string">"status"</span>, <span class="string">"active"</span>),
                  <span class="type">BlqlFilter</span>.Gt(<span class="string">"age"</span>, <span class="number">18</span>)))
              .OrderBy(<span class="string">"name"</span>)
              .Project(<span class="type">BlqlProjection</span>.Include(<span class="string">"name"</span>, <span class="string">"email"</span>))
              .ToList();</code></pre>
    </section>

    <section>
      <h2>Filter operators</h2>

      <h3>Comparison</h3>
      <pre><code><span class="comment">// JSON                                         C#</span>
{ <span class="string">"age"</span>: <span class="number">30</span> }                                 <span class="type">BlqlFilter</span>.Eq(<span class="string">"age"</span>, <span class="number">30</span>)
{ <span class="string">"age"</span>: { <span class="string">"$eq"</span>:  <span class="number">30</span> } }                    <span class="type">BlqlFilter</span>.Eq(<span class="string">"age"</span>, <span class="number">30</span>)
{ <span class="string">"age"</span>: { <span class="string">"$ne"</span>:  <span class="number">30</span> } }                    <span class="type">BlqlFilter</span>.Ne(<span class="string">"age"</span>, <span class="number">30</span>)
{ <span class="string">"age"</span>: { <span class="string">"$gt"</span>:  <span class="number">18</span> } }                    <span class="type">BlqlFilter</span>.Gt(<span class="string">"age"</span>, <span class="number">18</span>)
{ <span class="string">"age"</span>: { <span class="string">"$gte"</span>: <span class="number">18</span> } }                    <span class="type">BlqlFilter</span>.Gte(<span class="string">"age"</span>, <span class="number">18</span>)
{ <span class="string">"age"</span>: { <span class="string">"$lt"</span>:  <span class="number">65</span> } }                    <span class="type">BlqlFilter</span>.Lt(<span class="string">"age"</span>, <span class="number">65</span>)
{ <span class="string">"age"</span>: { <span class="string">"$lte"</span>: <span class="number">65</span> } }                    <span class="type">BlqlFilter</span>.Lte(<span class="string">"age"</span>, <span class="number">65</span>)

<span class="comment">// Range: $gte and $lte in one object</span>
{ <span class="string">"age"</span>: { <span class="string">"$gte"</span>: <span class="number">18</span>, <span class="string">"$lte"</span>: <span class="number">65</span> } }        <span class="type">BlqlFilter</span>.Between(<span class="string">"age"</span>, <span class="number">18</span>, <span class="number">65</span>)</code></pre>
      <p>How values compare:</p>
      <ul>
        <li><strong>Range operators match one type class.</strong> <code>$gt</code>, <code>$gte</code>, <code>$lt</code> and <code>$lte</code> match only values of the bound's type class, as in MongoDB: a numeric bound matches Int32, Int64, Double and Decimal128 values; a date bound matches <code>DateTime</code> and <code>DateTimeOffset</code>; any other bound matches its own type. <code>null</code> and values of other types never match a range (since 5.4.0).</li>
        <li><strong>Numbers.</strong> Two integers (Int32 or Int64 in any mix) compare exactly, as <code>long</code> (since 5.3.0); an integer and a Decimal128 compare as <code>decimal</code>; a comparison involving a Double goes through <code>double</code>.</li>
        <li><strong>ObjectIds</strong> compare and sort as <code>ObjectId.CompareTo</code>: timestamp first, then the remaining bytes (since 5.4.0).</li>
        <li><strong>Missing fields.</strong> A document without the field matches only <code>$ne</code>.</li>
        <li><strong>Across types</strong>, <code>$eq</code>, <code>$ne</code> and sorting use one total order: null, Boolean, numbers, String, ObjectId, DateTime.</li>
      </ul>
      <p>JSON numbers are read as Int32 when they fit, then Int64, then Double.</p>

      <h3>Fields inside other documents</h3>
      <p>Since 5.5.0 a field can be a path into nested documents, in filters and in sorts:</p>
      <pre><code>{ <span class="string">"address.city"</span>: <span class="string">"Rome"</span>, <span class="string">"address.zip"</span>: { <span class="string">"$gte"</span>: <span class="number">100</span> } }
<span class="type">BlqlFilter</span>.Eq(<span class="string">"address.city"</span>, <span class="string">"Rome"</span>)</code></pre>
      <ul>
        <li>A B-tree index on the same path is used as for any other field.</li>
        <li>A path does not enter the elements of an array: use <code>$elemMatch</code> for those.</li>
        <li>Projections take top-level fields only.</li>
        <li>If a document also has a field whose own name is <code>address.city</code>, the nested value wins.</li>
      </ul>
      <p>Earlier versions accepted such a filter but matched nothing, or every document with <code>$ne</code> and <code>$exists: false</code>.</p>

      <h3>Set operators</h3>
      <pre><code>{ <span class="string">"role"</span>: { <span class="string">"$in"</span>:  [<span class="string">"admin"</span>, <span class="string">"mod"</span>] } }     <span class="type">BlqlFilter</span>.In(<span class="string">"role"</span>, <span class="string">"admin"</span>, <span class="string">"mod"</span>)
{ <span class="string">"role"</span>: { <span class="string">"$nin"</span>: [<span class="string">"banned"</span>] } }           <span class="type">BlqlFilter</span>.Nin(<span class="string">"role"</span>, <span class="string">"banned"</span>)</code></pre>

      <h3>Field tests</h3>
      <pre><code>{ <span class="string">"email"</span>: { <span class="string">"$exists"</span>: <span class="literal">true</span>  } }       <span class="type">BlqlFilter</span>.Exists(<span class="string">"email"</span>)
{ <span class="string">"email"</span>: { <span class="string">"$exists"</span>: <span class="literal">false</span> } }       <span class="type">BlqlFilter</span>.Exists(<span class="string">"email"</span>, shouldExist: <span class="literal">false</span>)
{ <span class="string">"email"</span>: <span class="literal">null</span> }                        <span class="type">BlqlFilter</span>.IsNull(<span class="string">"email"</span>)
{ <span class="string">"age"</span>:   { <span class="string">"$type"</span>: <span class="number">16</span> } }             <span class="type">BlqlFilter</span>.Type(<span class="string">"age"</span>, <span class="type">BsonType</span>.Int32)   <span class="comment">// 16 = 0x10</span></code></pre>

      <h3>Regex</h3>
      <pre><code>{ <span class="string">"name"</span>: { <span class="string">"$regex"</span>: <span class="string">"^Al"</span> } }         <span class="type">BlqlFilter</span>.Regex(<span class="string">"name"</span>, <span class="string">"^Al"</span>)</code></pre>
      <div class="tip-box">
        <div class="tip-header">Backtracking</div>
        <p>
          On .NET 7 and later targets the JSON parser compiles <code>$regex</code> patterns with
          <code>RegexOptions.NonBacktracking</code>, which rules out catastrophic backtracking. On the
          <code>netstandard2.1</code> build it cannot, so do not pass untrusted patterns there. The C# factory
          <code>BlqlFilter.Regex(field, pattern, options)</code> uses the options you give it (plus <code>Compiled</code>).
        </p>
      </div>

      <h3>Logical operators</h3>
      <pre><code><span class="comment">// $and</span>
{ <span class="string">"$and"</span>: [ { <span class="string">"age"</span>: { <span class="string">"$gt"</span>: <span class="number">18</span> } }, { <span class="string">"status"</span>: <span class="string">"active"</span> } ] }
<span class="type">BlqlFilter</span>.And(<span class="type">BlqlFilter</span>.Gt(<span class="string">"age"</span>, <span class="number">18</span>), <span class="type">BlqlFilter</span>.Eq(<span class="string">"status"</span>, <span class="string">"active"</span>))

<span class="comment">// $or</span>
{ <span class="string">"$or"</span>: [ { <span class="string">"role"</span>: <span class="string">"admin"</span> }, { <span class="string">"role"</span>: <span class="string">"superadmin"</span> } ] }
<span class="type">BlqlFilter</span>.Or(<span class="type">BlqlFilter</span>.Eq(<span class="string">"role"</span>, <span class="string">"admin"</span>), <span class="type">BlqlFilter</span>.Eq(<span class="string">"role"</span>, <span class="string">"superadmin"</span>))

<span class="comment">// $nor: none of the filters match</span>
{ <span class="string">"$nor"</span>: [ { <span class="string">"deleted"</span>: <span class="literal">true</span> } ] }
<span class="type">BlqlFilter</span>.Nor(<span class="type">BlqlFilter</span>.Eq(<span class="string">"deleted"</span>, <span class="literal">true</span>))

<span class="comment">// $not: negates a whole filter</span>
{ <span class="string">"$not"</span>: { <span class="string">"status"</span>: <span class="string">"banned"</span> } }
<span class="type">BlqlFilter</span>.Not(<span class="type">BlqlFilter</span>.Eq(<span class="string">"status"</span>, <span class="string">"banned"</span>))

<span class="comment">// Implicit AND: several top-level fields</span>
{ <span class="string">"status"</span>: <span class="string">"active"</span>, <span class="string">"age"</span>: { <span class="string">"$gt"</span>: <span class="number">18</span> } }</code></pre>

      <h3>Fluent combinators</h3>
      <p>Combine filters after building them:</p>
      <pre><code><span class="keyword">var</span> f = <span class="type">BlqlFilter</span>.Gt(<span class="string">"age"</span>, <span class="number">18</span>)
               .AndAlso(<span class="type">BlqlFilter</span>.Eq(<span class="string">"status"</span>, <span class="string">"active"</span>))
               .OrElse(<span class="type">BlqlFilter</span>.Eq(<span class="string">"role"</span>, <span class="string">"admin"</span>));

<span class="comment">// Or on the query itself</span>
col.Query(f).And(<span class="type">BlqlFilter</span>.Exists(<span class="string">"email"</span>)).ToList();</code></pre>

      <h3>String operators</h3>
      <p>Ordinal string comparisons: the operand is a literal, not a pattern.</p>
      <pre><code><span class="comment">// JSON                                          C#</span>
{ <span class="string">"name"</span>:  { <span class="string">"$startsWith"</span>: <span class="string">"Al"</span> } }        <span class="type">BlqlFilter</span>.StartsWith(<span class="string">"name"</span>, <span class="string">"Al"</span>)
{ <span class="string">"email"</span>: { <span class="string">"$endsWith"</span>:   <span class="string">".com"</span> } }      <span class="type">BlqlFilter</span>.EndsWith(<span class="string">"email"</span>, <span class="string">".com"</span>)
{ <span class="string">"bio"</span>:   { <span class="string">"$contains"</span>:   <span class="string">"BLite"</span> } }     <span class="type">BlqlFilter</span>.Contains(<span class="string">"bio"</span>, <span class="string">"BLite"</span>)</code></pre>
      <div class="tip-box">
        <div class="tip-header">No regex engine</div>
        <p>
          <code>$startsWith</code>, <code>$endsWith</code> and <code>$contains</code> use <code>StringComparison.Ordinal</code>.
          A value such as <code>"(a+)+"</code> is matched as those six characters.
        </p>
      </div>

      <h3>Array operators</h3>
      <pre><code><span class="comment">// $elemMatch: at least one element satisfies the condition</span>

<span class="comment">// Scalar array: a score from 80 (inclusive) to 90 (exclusive)</span>
{ <span class="string">"scores"</span>: { <span class="string">"$elemMatch"</span>: { <span class="string">"$gte"</span>: <span class="number">80</span>, <span class="string">"$lt"</span>: <span class="number">90</span> } } }
<span class="type">BlqlFilter</span>.ElemMatch(<span class="string">"scores"</span>,
    <span class="type">BlqlFilter</span>.And(<span class="type">BlqlFilter</span>.Gte(<span class="string">"scores"</span>, <span class="number">80</span>), <span class="type">BlqlFilter</span>.Lt(<span class="string">"scores"</span>, <span class="number">90</span>)))

<span class="comment">// Document array: an embedded document with score &gt;= 90</span>
{ <span class="string">"results"</span>: { <span class="string">"$elemMatch"</span>: { <span class="string">"score"</span>: { <span class="string">"$gte"</span>: <span class="number">90</span> } } } }

<span class="comment">// $size: exactly N elements</span>
{ <span class="string">"tags"</span>: { <span class="string">"$size"</span>: <span class="number">3</span> } }                     <span class="type">BlqlFilter</span>.Size(<span class="string">"tags"</span>, <span class="number">3</span>)

<span class="comment">// $all: contains every listed value</span>
{ <span class="string">"tags"</span>: { <span class="string">"$all"</span>: [<span class="string">"alpha"</span>, <span class="string">"beta"</span>] } }     <span class="type">BlqlFilter</span>.All(<span class="string">"tags"</span>, <span class="string">"alpha"</span>, <span class="string">"beta"</span>)</code></pre>

      <h3>Arithmetic</h3>
      <pre><code><span class="comment">// $mod: field % divisor == remainder</span>
{ <span class="string">"qty"</span>: { <span class="string">"$mod"</span>: [<span class="number">3</span>, <span class="number">0</span>] } }      <span class="type">BlqlFilter</span>.Mod(<span class="string">"qty"</span>, divisor: <span class="number">3</span>, remainder: <span class="number">0</span>)</code></pre>
      <p>
        <code>$mod</code> applies to Int32, Int64 and Double values (a Double is truncated to an integer first).
        In JSON a zero divisor is rejected with <code>FormatException</code> when the filter is parsed; the C# factory does not check it,
        so <code>BlqlFilter.Mod(field, 0, r)</code> fails with <code>DivideByZeroException</code> when the query runs.
      </p>

      <h3>Field-level <code>$not</code></h3>
      <p>Negate the operators of one field instead of a whole filter:</p>
      <pre><code><span class="comment">// Top-level $not: negates a whole sub-filter</span>
{ <span class="string">"$not"</span>: { <span class="string">"status"</span>: <span class="string">"banned"</span> } }
<span class="type">BlqlFilter</span>.Not(<span class="type">BlqlFilter</span>.Eq(<span class="string">"status"</span>, <span class="string">"banned"</span>))

<span class="comment">// Field-level $not: negates an operator block on one field</span>
{ <span class="string">"age"</span>: { <span class="string">"$not"</span>: { <span class="string">"$gt"</span>: <span class="number">65</span> } } }          <span class="type">BlqlFilter</span>.Not(<span class="type">BlqlFilter</span>.Gt(<span class="string">"age"</span>, <span class="number">65</span>))
{ <span class="string">"name"</span>: { <span class="string">"$not"</span>: { <span class="string">"$startsWith"</span>: <span class="string">"Bot"</span> } } }</code></pre>

      <h3>Geospatial operators</h3>
      <p>
        The field must hold a coordinate pair: a property mapped with <code>[Column(TypeName = "geopoint")]</code> in a typed collection,
        or a value written with <code>BsonValue.FromCoordinates((lat, lon))</code> or the builder's <code>AddCoordinates</code>.
        Stored pairs are (latitude, longitude); the operands of <code>$box</code> and <code>$center</code> are <code>[longitude, latitude]</code>, the GeoJSON order.
      </p>
      <pre><code><span class="comment">// $geoWithin: point inside a box [[minLon, minLat], [maxLon, maxLat]]</span>
{
  <span class="string">"location"</span>: {
    <span class="string">"$geoWithin"</span>: { <span class="string">"$box"</span>: [[<span class="number">9.0</span>, <span class="number">45.0</span>], [<span class="number">10.0</span>, <span class="number">46.0</span>]] }
  }
}
<span class="type">BlqlFilter</span>.GeoWithin(<span class="string">"location"</span>, minLon: <span class="number">9.0</span>, minLat: <span class="number">45.0</span>, maxLon: <span class="number">10.0</span>, maxLat: <span class="number">46.0</span>)

<span class="comment">// $geoNear: point within a radius in km, great-circle (haversine) distance</span>
{
  <span class="string">"location"</span>: {
    <span class="string">"$geoNear"</span>: { <span class="string">"$center"</span>: [<span class="number">9.19</span>, <span class="number">45.46</span>], <span class="string">"$maxDistance"</span>: <span class="number">5.0</span> }
  }
}
<span class="type">BlqlFilter</span>.GeoNear(<span class="string">"location"</span>, lon: <span class="number">9.19</span>, lat: <span class="number">45.46</span>, maxDistanceKm: <span class="number">5.0</span>)</code></pre>
      <p>These operators test each document; they do not use a spatial index. For an R-tree lookup, use <code>NearAsync</code> and <code>WithinAsync</code> on the <router-link to="/docs/dynamic-api">schema-less API</router-link>.</p>

      <h3>Vector search</h3>
      <pre><code>{
  <span class="string">"embedding"</span>: {
    <span class="string">"$nearVector"</span>: {
      <span class="string">"$vector"</span>: [<span class="number">0.1</span>, <span class="number">0.2</span>, <span class="number">0.9</span>],
      <span class="string">"$k"</span>:      <span class="number">10</span>,          <span class="comment">// default 10</span>
      <span class="string">"$metric"</span>: <span class="string">"cosine"</span>     <span class="comment">// optional: the index's metric</span>
    }
  }
}
<span class="type">BlqlFilter</span>.NearVector(<span class="string">"embedding"</span>, queryVec, k: <span class="number">10</span>);</code></pre>
      <p>Since 5.4.1, <code>$nearVector</code> runs on the field's HNSW vector index, which must exist (<code>CreateVectorIndexAsync</code> on the <router-link to="/docs/dynamic-api">schema-less API</router-link>). The query takes the <em>k</em> nearest documents, nearest first:</p>
      <ul>
        <li>Other conditions joined with <code>$and</code> filter those <em>k</em> documents, so fewer than <em>k</em> can come back.</li>
        <li>An explicit sort reorders the <em>k</em> results; <code>Skip</code>, <code>Take</code> and projection apply after it. <code>Count</code>, <code>First</code> and <code>Any</code> work on the same results.</li>
        <li><code>$metric</code> can be <code>"cosine"</code>, <code>"l2"</code> (<code>"euclidean"</code>) or <code>"dotproduct"</code> (<code>"dot"</code>). Leave it out to use the index's metric.</li>
        <li>The query throws when the field has no vector index, when <code>$metric</code> or the vector's length differs from the index, when there is more than one <code>$nearVector</code>, or when it sits inside <code>$or</code>, <code>$nor</code>, <code>$not</code> or <code>$elemMatch</code>.</li>
      </ul>
      <p>In 5.4.0 and earlier, <code>$nearVector</code> matched every document and <code>.Take(k)</code> returned the first <em>k</em> in scan order; on those versions, use <code>VectorSearchAsync</code> on the collection instead.</p>
    </section>

    <section>
      <h2>Sort</h2>
      <pre><code><span class="comment">// One field, ascending</span>
col.Query(filter).OrderBy(<span class="string">"name"</span>).ToList();

<span class="comment">// One field, descending</span>
col.Query(filter).OrderByDescending(<span class="string">"createdAt"</span>).ToList();

<span class="comment">// Several keys in JSON (1 = ascending, -1 = descending)</span>
col.Query(filter).Sort(<span class="string">"""{ "lastName": 1, "age": -1 }"""</span>).ToList();

<span class="comment">// Several keys in C#</span>
col.Query(filter)
   .Sort(<span class="type">BlqlSort</span>.By(<span class="string">"lastName"</span>)
                .ThenBy(<span class="string">"age"</span>, descending: <span class="keyword">true</span>))
   .ToList();</code></pre>
      <p>Documents without the sort field sort as <code>null</code>, before every other value in ascending order.</p>
    </section>

    <section>
      <h2>Index use</h2>
      <p>A query reads through a B-tree index when the whole filter is one comparison (<code>$eq</code>, <code>$gt</code>, <code>$gte</code>, <code>$lt</code>, <code>$lte</code>) on an indexed field, or an AND of two such comparisons on the same field (a range). Any other filter scans the collection. Either way the full filter is applied to every candidate, so an index changes the cost, not the result.</p>
      <ul>
        <li>Only indexes created through the schema-less API are used. On a typed collection a query scans the documents (since 5.5.0), because the order of a typed index depends on the .NET type.</li>
        <li>An ObjectId range does not use the index, because index order is not <code>ObjectId</code> order; an ObjectId equality does.</li>
        <li>A single-key sort is served from the index only when the filter bounds that same field. Otherwise the matches are sorted in memory, which keeps documents that lack the field or hold a type the index does not key (since 5.4.0).</li>
      </ul>
    </section>

    <section>
      <h2>Projection</h2>
      <pre><code><span class="comment">// Only these fields (_id is always kept)</span>
col.Query(filter)
   .Project(<span class="type">BlqlProjection</span>.Include(<span class="string">"name"</span>, <span class="string">"email"</span>, <span class="string">"createdAt"</span>))
   .ToList();

<span class="comment">// Everything except these fields</span>
col.Query(filter)
   .Project(<span class="type">BlqlProjection</span>.Exclude(<span class="string">"password"</span>, <span class="string">"__internal"</span>))
   .ToList();

<span class="comment">// No projection: whole documents (default)</span>
col.Query(filter).ToList();</code></pre>
      <p>A projection builds a new <code>BsonDocument</code> with the engine's shared field dictionary, so field IDs stay the same and nothing is registered again.</p>
    </section>

    <section>
      <h2>Paging</h2>
      <pre><code><span class="keyword">int</span> pageSize = <span class="number">20</span>;
<span class="keyword">int</span> pageNo   = <span class="number">3</span>;   <span class="comment">// 1-based</span>

<span class="keyword">var</span> page = col.Query(filter)
              .OrderBy(<span class="string">"createdAt"</span>)
              .Skip((pageNo - <span class="number">1</span>) * pageSize)
              .Take(pageSize)     <span class="comment">// alias: .Limit(pageSize)</span>
              .ToList();</code></pre>
    </section>

    <section>
      <h2>Terminal methods</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Method</th><th>Returns</th><th>Description</th></tr>
          </thead>
          <tbody>
            <tr><td><code>AsAsyncEnumerable(ct)</code></td><td><code>IAsyncEnumerable&lt;BsonDocument&gt;</code></td><td>Streams results; the other terminals build on it</td></tr>
            <tr><td><code>ToList()</code></td><td><code>List&lt;BsonDocument&gt;</code></td><td>All results</td></tr>
            <tr><td><code>AsEnumerable()</code></td><td><code>IEnumerable&lt;BsonDocument&gt;</code></td><td>All results, read into a list first</td></tr>
            <tr><td><code>Count()</code> / <code>CountAsync(ct)</code></td><td><code>int</code></td><td>Documents matching the filter; ignores <code>Skip</code> and <code>Take</code></td></tr>
            <tr><td><code>FirstOrDefault()</code> / <code>FirstOrDefaultAsync(ct)</code></td><td><code>BsonDocument?</code></td><td>The first result as <code>ToList()</code> would return it (sort and skip applied, since 5.3.0), or <code>null</code></td></tr>
            <tr><td><code>First()</code> / <code>FirstAsync(ct)</code></td><td><code>BsonDocument</code></td><td>Same, but throws <code>InvalidOperationException</code> when there is none</td></tr>
            <tr><td><code>Any()</code> / <code>AnyAsync(ct)</code></td><td><code>bool</code></td><td>Whether <code>ToList()</code> would return anything, with <code>Skip</code> and <code>Take</code> applied (since 5.4.0); stops at the first hit</td></tr>
            <tr><td><code>None()</code> / <code>NoneAsync(ct)</code></td><td><code>bool</code></td><td><code>!Any()</code></td></tr>
          </tbody>
        </table>
      </div>
      <p>The synchronous terminals wait on the async path. Prefer the async ones in ASP.NET Core and Blazor; in the browser, <code>ToList()</code> and <code>AsEnumerable()</code> fail (see <router-link to="/docs/wasm">Blazor WebAssembly</router-link>).</p>

      <h3>Async streaming</h3>
      <pre><code><span class="keyword">await foreach</span> (<span class="keyword">var</span> doc <span class="keyword">in</span> col.Query(filter)
                                  .OrderBy(<span class="string">"createdAt"</span>)
                                  .AsAsyncEnumerable(ct))
{
    Process(doc);
}</code></pre>
    </section>

    <section>
      <h2>Creating documents</h2>
      <p>
        Field names are stored once per database. <code>BLiteEngine.CreateDocument</code> registers them in the engine's shared
        dictionary and builds the <code>BsonDocument</code> in one call:
      </p>
      <pre><code><span class="keyword">var</span> doc = engine.CreateDocument(
    [<span class="string">"name"</span>, <span class="string">"age"</span>, <span class="string">"status"</span>, <span class="string">"role"</span>],
    b =&gt; b.AddString(<span class="string">"name"</span>,   <span class="string">"Alice"</span>)
          .AddInt32(<span class="string">"age"</span>,    <span class="number">30</span>)
          .AddString(<span class="string">"status"</span>, <span class="string">"active"</span>)
          .AddString(<span class="string">"role"</span>,   <span class="string">"admin"</span>));

<span class="keyword">await</span> col.InsertAsync(doc);   <span class="comment">// commits on its own outside a transaction</span></code></pre>
    </section>

    <section>
      <h2>Injection protection</h2>
      <p>The JSON filter parser rejects anything it does not know instead of passing it through, which closes the BLQL counterpart of NoSQL injection:</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Input</th><th>Result</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>Unknown top-level <code>$</code> operators (<code>$where</code>, <code>$expr</code>, <code>$function</code>, ...)</td>
              <td><code>FormatException</code>; only <code>$and</code>, <code>$or</code>, <code>$nor</code>, <code>$not</code> are accepted</td>
            </tr>
            <tr>
              <td>Unknown field-level operators (<code>$lookup</code>, <code>$match</code>, ...)</td>
              <td><code>FormatException</code></td>
            </tr>
            <tr>
              <td>Wrong operand type (<code>"$exists": 1</code>, <code>"$startsWith": 42</code>, <code>"$mod": "bad"</code>, <code>"$in": "x"</code>)</td>
              <td><code>FormatException</code> at parse time. Numeric operands such as <code>$size</code> and <code>$type</code> fail in <code>System.Text.Json</code> (<code>InvalidOperationException</code> or <code>FormatException</code>), also before any document is read</td>
            </tr>
            <tr>
              <td>Zero divisor in <code>"$mod": [0, 0]</code></td>
              <td><code>FormatException</code> at parse time</td>
            </tr>
            <tr>
              <td>Catastrophic backtracking in <code>$regex</code></td>
              <td><code>RegexOptions.NonBacktracking</code> on .NET 7 and later targets</td>
            </tr>
            <tr>
              <td>Regex metacharacters in <code>$startsWith</code> / <code>$endsWith</code> / <code>$contains</code></td>
              <td>Matched literally with <code>StringComparison.Ordinal</code></td>
            </tr>
            <tr>
              <td>JSON nested deeper than 64 levels</td>
              <td><code>JsonException</code> from <code>System.Text.Json</code>, before evaluation</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>When engine metrics are on (<code>engine.EnableMetrics()</code>), a filter string rejected by <code>Query(filterJson)</code> also counts in <code>SecurityFailedQueriesTotal</code> of <code>GetMetrics()</code>.</p>

      <pre><code><span class="comment">// Each of these throws FormatException; none is evaluated</span>
<span class="type">BlqlFilterParser</span>.Parse(<span class="string">"""{ "$where":    "this.age > 0" }"""</span>);
<span class="type">BlqlFilterParser</span>.Parse(<span class="string">"""{ "$function": { "body": "return true;" } }"""</span>);
<span class="type">BlqlFilterParser</span>.Parse(<span class="string">"""{ "$expr":    { "$gt": ["$age", 0] } }"""</span>);
<span class="type">BlqlFilterParser</span>.Parse(<span class="string">"""{ "name": { "$exists": 1 } }"""</span>);</code></pre>
    </section>

    <section>
      <h2>Full example</h2>
      <pre><code><span class="keyword">using</span> BLite.Core.Query.Blql;

<span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"shop.db"</span>);
<span class="keyword">var</span> orders = engine.GetOrCreateCollection(<span class="string">"orders"</span>);

<span class="comment">// Insert some documents</span>
<span class="keyword">foreach</span> (<span class="keyword">var</span> status <span class="keyword">in</span> <span class="keyword">new</span>[] { <span class="string">"pending"</span>, <span class="string">"shipped"</span>, <span class="string">"pending"</span> })
{
    <span class="keyword">var</span> doc = engine.CreateDocument(
        [<span class="string">"status"</span>, <span class="string">"total"</span>, <span class="string">"currency"</span>],
        b =&gt; b.AddString(<span class="string">"status"</span>,   status)
              .AddDouble(<span class="string">"total"</span>,    <span class="number">199.99</span>)
              .AddString(<span class="string">"currency"</span>, <span class="string">"EUR"</span>));
    <span class="keyword">await</span> orders.InsertAsync(doc);
}

<span class="comment">// JSON filter, sort and paging</span>
<span class="keyword">await foreach</span> (<span class="keyword">var</span> doc <span class="keyword">in</span> orders
    .Query(<span class="string">"""{ "status": "pending", "total": { "$gte": 100 } }"""</span>)
    .Sort(<span class="string">"""{ "total": -1 }"""</span>)
    .Skip(<span class="number">0</span>).Take(<span class="number">10</span>)
    .Project(<span class="type">BlqlProjection</span>.Include(<span class="string">"status"</span>, <span class="string">"total"</span>))
    .AsAsyncEnumerable())
{
    Console.WriteLine(<span class="string">$"status={doc.GetValue("status").AsString} total={doc.GetValue("total").AsDouble}"</span>);
}

<span class="comment">// Count</span>
<span class="keyword">int</span> pendingCount = <span class="keyword">await</span> orders.Query(<span class="string">"""{ "status": "pending" }"""</span>).CountAsync();
Console.WriteLine(<span class="string">$"Pending orders: {pendingCount}"</span>);</code></pre>
    </section>

    <section>
      <h2>Next steps</h2>
      <div class="next-links">
        <router-link to="/docs/dynamic-api" class="next-card">
          <h4>Schema-less API</h4>
          <p>The full BLiteEngine and DynamicCollection surface</p>
        </router-link>
        <router-link to="/docs/querying" class="next-card">
          <h4>LINQ querying</h4>
          <p>Typed queries with IQueryable on a DocumentDbContext</p>
        </router-link>
      </div>
    </section>
  </div>
</template>
