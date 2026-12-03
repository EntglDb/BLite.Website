<template>
  <div class="doc-page">
    <h1>Spatial indexing</h1>
    <p class="lead">An R-tree index on a latitude/longitude property answers radius (<code>Near</code>) and bounding-box (<code>Within</code>) queries. Distances are great-circle distances in kilometres.</p>

    <section>
      <h2>Coordinate tuples</h2>
      <p>A point is a <code>(double Latitude, double Longitude)</code> tuple. The source generator stores it as a BSON coordinates value, latitude first:</p>
      <pre><code><span class="keyword">public class</span> <span class="type">Location</span>
{
    [<span class="type">Key</span>]
    <span class="keyword">public</span> <span class="type">ObjectId</span> Id { <span class="keyword">get</span>; <span class="keyword">set</span>; }

    <span class="keyword">public string</span> Name { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;

    <span class="keyword">public</span> (<span class="keyword">double</span> Latitude, <span class="keyword">double</span> Longitude) Coordinates { <span class="keyword">get</span>; <span class="keyword">set</span>; }
}</code></pre>
    </section>

    <section>
      <h2>Creating a spatial index</h2>
      <p>Declare the index in <code>OnModelCreating</code>. A declared index is built from the documents already in the collection when the context opens:</p>
      <pre><code><span class="keyword">protected override void</span> OnModelCreating(<span class="type">ModelBuilder</span> builder)
{
    builder.Entity&lt;<span class="type">Location</span>&gt;()
           .HasSpatialIndex(l =&gt; l.Coordinates, name: <span class="string">"idx_coordinates"</span>);
}

<span class="comment">// The collection is a property of your context</span>
<span class="keyword">var</span> locations = db.Locations;  <span class="comment">// DocumentCollection&lt;ObjectId, Location&gt;</span></code></pre>
      <p>On a <code>DynamicCollection</code>, store the field with <code>AddCoordinates</code> and create the index with <code>CreateSpatialIndexAsync("coordinates")</code> (default name <code>idx_spatial_coordinates</code>).</p>
    </section>

    <section>
      <h2>Inserting locations</h2>
      <pre><code><span class="keyword">await</span> locations.InsertAsync(<span class="keyword">new</span> <span class="type">Location</span>
{
    Name = <span class="string">"Colosseum"</span>,
    Coordinates = (<span class="number">41.8902</span>, <span class="number">12.4922</span>)   <span class="comment">// Rome</span>
});

<span class="keyword">await</span> locations.InsertAsync(<span class="keyword">new</span> <span class="type">Location</span>
{
    Name = <span class="string">"Eiffel Tower"</span>,
    Coordinates = (<span class="number">48.8584</span>, <span class="number">2.2945</span>)    <span class="comment">// Paris</span>
});</code></pre>
      <p>Every insert, update and delete also updates the R-tree in the same transaction.</p>
    </section>

    <section>
      <h2>Proximity search</h2>
      <p>Find the locations within a radius, in kilometres. In LINQ, <code>Near</code> is served from the R-tree when the property has a spatial index, and evaluated per document otherwise:</p>
      <pre><code><span class="keyword">var</span> center = (<span class="number">41.9028</span>, <span class="number">12.4964</span>);   <span class="comment">// Vatican City</span>

<span class="keyword">var</span> nearby = <span class="keyword">await</span> locations.AsQueryable()
    .Where(l =&gt; l.Coordinates.Near(center, <span class="number">5.0</span>))
    .ToListAsync();

<span class="comment">// Or by index name, without LINQ</span>
<span class="keyword">await foreach</span> (<span class="keyword">var</span> location <span class="keyword">in</span> locations.NearAsync(<span class="string">"idx_coordinates"</span>, center, radiusKm: <span class="number">5.0</span>))
{
    Console.WriteLine(location.Name);
}</code></pre>
      <p>The index is searched with boxes that cover the circle, and each hit is then checked against the Haversine distance, so points in the corners of the box are not returned. Since 5.3.0 the search covers circles that cross the ±180° meridian (one box on each side) and circles that contain a pole (all longitudes).</p>
    </section>

    <section>
      <h2>Bounding box query</h2>
      <p>Find the locations inside a rectangle given by its south-west and north-east corners:</p>
      <pre><code><span class="keyword">var</span> southWest = (<span class="number">41.85</span>, <span class="number">12.45</span>);   <span class="comment">// (minLat, minLon)</span>
<span class="keyword">var</span> northEast = (<span class="number">41.95</span>, <span class="number">12.55</span>);   <span class="comment">// (maxLat, maxLon)</span>

<span class="keyword">var</span> inBox = <span class="keyword">await</span> locations.AsQueryable()
    .Where(l =&gt; l.Coordinates.Within(southWest, northEast))
    .ToListAsync();

<span class="comment">// Or: locations.WithinAsync("idx_coordinates", southWest, northEast)</span></code></pre>
      <p>The box includes its edges and does not wrap across the ±180° meridian: a minimum longitude greater than the maximum matches nothing. For a region that crosses it, run two queries, one on each side.</p>
    </section>

    <section>
      <h2>Sorted by distance</h2>
      <p>Results come in index order, not by distance. To rank them, compute the distance with <code>SpatialMath.DistanceKm</code>, the same Haversine function the query uses:</p>
      <pre><code><span class="keyword">using</span> BLite.Core.Indexing;

<span class="keyword">var</span> me = (<span class="number">41.9028</span>, <span class="number">12.4964</span>);

<span class="keyword">var</span> nearest = (<span class="keyword">await</span> locations.AsQueryable()
        .Where(l =&gt; l.Coordinates.Near(me, <span class="number">10.0</span>))
        .ToListAsync())
    .Select(l =&gt; (Location: l, Km: <span class="type">SpatialMath</span>.DistanceKm(
        me.Item1, me.Item2, l.Coordinates.Latitude, l.Coordinates.Longitude)))
    .OrderBy(x =&gt; x.Km)
    .Take(<span class="number">10</span>);

<span class="keyword">foreach</span> (<span class="keyword">var</span> (location, km) <span class="keyword">in</span> nearest)
{
    Console.WriteLine(<span class="string">$"{location.Name}: {km:F2} km"</span>);
}</code></pre>
      <p>There is no k-nearest-neighbour query: choose a radius that holds enough candidates, then sort.</p>
    </section>

    <section>
      <h2>How queries run</h2>
      <ul>
        <li>The R-tree visits only the nodes whose bounding boxes intersect the query box, so a small radius reads a small part of the tree.</li>
        <li>A <code>Near</code> query then filters the candidates by exact distance; a <code>Within</code> query returns the box contents as they are.</li>
        <li>Each match is read from its data page and deserialized like any other document.</li>
        <li>Without a spatial index, <code>Near</code> and <code>Within</code> in LINQ still return the right documents, by checking every document.</li>
      </ul>
    </section>

    <section>
      <h2>Combined example</h2>
      <pre><code><span class="keyword">public class</span> <span class="type">Restaurant</span>
{
    [<span class="type">Key</span>]
    <span class="keyword">public</span> <span class="type">ObjectId</span> Id { <span class="keyword">get</span>; <span class="keyword">set</span>; }

    <span class="keyword">public string</span> Name { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;
    <span class="keyword">public</span> (<span class="keyword">double</span> Latitude, <span class="keyword">double</span> Longitude) Location { <span class="keyword">get</span>; <span class="keyword">set</span>; }
    <span class="keyword">public string</span> Category { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;
    <span class="keyword">public double</span> Rating { <span class="keyword">get</span>; <span class="keyword">set</span>; }
}

<span class="comment">// Italian restaurants within 2 km, best rated first</span>
<span class="keyword">var</span> userLocation = (<span class="number">41.9028</span>, <span class="number">12.4964</span>);

<span class="keyword">var</span> italianNearby = <span class="keyword">await</span> restaurants.AsQueryable()
    .Where(r =&gt; r.Location.Near(userLocation, <span class="number">2.0</span>)
             &amp;&amp; r.Category == <span class="string">"Italian"</span>
             &amp;&amp; r.Rating &gt;= <span class="number">4.0</span>)
    .OrderByDescending(r =&gt; r.Rating)
    .Take(<span class="number">5</span>)
    .ToListAsync();</code></pre>
    </section>

    <section>
      <h2>Good practice</h2>
      <ul>
        <li>Keep the radius close to what you need: the candidate set grows with the area of the circle.</li>
        <li>Combine the spatial predicate with ordinary filters in the same <code>Where</code>, as above.</li>
        <li>Remember that each write to an indexed property also writes R-tree pages; for large loads, insert in batches (<code>InsertBulkAsync</code> or one explicit transaction).</li>
        <li>Store points as latitude, longitude. BLQL's <code>$geoNear</code> and <code>$geoWithin</code>, and JSON export, use GeoJSON order (longitude first).</li>
      </ul>
    </section>
  </div>
</template>
