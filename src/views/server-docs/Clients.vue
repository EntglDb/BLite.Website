<template>
  <div class="doc-page">
    <h1>Client SDKs</h1>
    <p class="lead">
      The BLite.Server repository contains clients for .NET, TypeScript and Java. All three speak
      gRPC to port <code>2626</code>; the .NET client is the reference and has the widest coverage.
      This page describes release 1.0.1.
    </p>

    <section>
      <h2>Packages</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Language</th><th>Package</th><th>Published</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>.NET</td>
              <td><code>BLite.Client</code> (with <code>BLite.Proto</code>)</td>
              <td>NuGet, <code>1.0.1</code></td>
            </tr>
            <tr>
              <td>TypeScript / Node.js</td>
              <td><code>@blite/client</code></td>
              <td>npm, <code>1.0.1</code></td>
            </tr>
            <tr>
              <td>Java</td>
              <td><code>io.blite:blite-client-java</code></td>
              <td>Not on Maven Central; build from <code>src/BLite.Client.Java</code></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>The clients are licensed AGPL-3.0, like the server. A Python client is listed in the server's capability matrix as planned.</p>
    </section>

    <section>
      <h2>Feature coverage</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Feature</th>
              <th>.NET</th>
              <th>TypeScript</th>
              <th>Java</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in matrix" :key="row.feature">
              <td>{{ row.feature }}</td>
              <td>{{ row.dotnet }}</td>
              <td>{{ row.ts }}</td>
              <td>{{ row.java }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>Every client defaults to TLS. The shipped server configuration and the Docker image listen on plain HTTP, so set <code>UseTls = false</code> (or <code>useTls: false</code>) when you connect to them directly.</p>
    </section>

    <section>
      <h2>.NET: BLite.Client</h2>
      <p>Targets <code>net10.0</code>. Typed collections use mappers generated from your entity classes and support LINQ, pushed down to the server where it can be.</p>
      <pre><code>dotnet add package BLite.Client</code></pre>

      <h3>Connect and use a schema-less collection</h3>
      <pre><code><span class="keyword">using</span> BLite.Client;

<span class="keyword">await using var</span> client = <span class="keyword">new</span> <span class="type">BLiteClient</span>(<span class="keyword">new</span> <span class="type">BLiteClientOptions</span>
{
    Host   = <span class="string">"localhost"</span>,
    Port   = <span class="number">2626</span>,
    ApiKey = <span class="string">"your-api-key"</span>,
    UseTls = <span class="keyword">false</span>
});

<span class="keyword">var</span> sensors = client.GetDynamicCollection(<span class="string">"sensors"</span>);

<span class="comment">// Field names are registered with the server's key map before use</span>
<span class="keyword">var</span> doc = <span class="keyword">await</span> sensors.NewDocumentAsync([<span class="string">"name"</span>, <span class="string">"temp"</span>], b => b
    .AddString(<span class="string">"name"</span>, <span class="string">"room-1"</span>)
    .AddDouble(<span class="string">"temp"</span>, <span class="number">21.5</span>));

<span class="keyword">var</span> id = <span class="keyword">await</span> sensors.InsertAsync(doc);</code></pre>

      <h3>Typed collections</h3>
      <pre><code><span class="keyword">var</span> users = client.GetDocumentCollection&lt;<span class="type">ObjectId</span>, <span class="type">User</span>&gt;(<span class="keyword">new</span> <span class="type">UserMapper</span>());

<span class="keyword">await</span> users.InsertAsync(<span class="keyword">new</span> <span class="type">User</span> { Id = <span class="type">ObjectId</span>.NewObjectId(), Name = <span class="string">"Alice"</span>, Age = <span class="number">30</span> });

<span class="keyword">var</span> adults = <span class="keyword">await</span> users.AsQueryable()
    .Where(u => u.Age >= <span class="number">18</span>)
    .OrderBy(u => u.Name)
    .ToListAsync();

<span class="comment">// Transactions, key-value store and admin</span>
<span class="keyword">await using var</span> tx = <span class="keyword">await</span> client.BeginTransactionAsync();
<span class="keyword">await</span> users.InsertAsync(bob, tx);
<span class="keyword">await</span> tx.CommitAsync();

<span class="keyword">await</span> client.Kv.SetAsync(<span class="string">"session:abc"</span>, payload);
<span class="keyword">await</span> client.Admin.ProvisionTenantAsync(<span class="string">"tenant-42"</span>);</code></pre>
      <p>There is no dependency-injection extension; register <code>BLiteClient</code> as a singleton yourself so the gRPC channel is reused.</p>
      <p><a href="https://www.nuget.org/packages/BLite.Client" target="_blank" rel="noopener">BLite.Client on NuGet</a></p>
    </section>

    <section>
      <h2>TypeScript: @blite/client</h2>
      <p>Built on <code>@grpc/grpc-js</code>, shipped as CommonJS for Node.js. Methods return promises; queries stream through async generators.</p>
      <pre><code>npm install @blite/client</code></pre>
      <pre><code><span class="keyword">import</span> { <span class="type">BLiteClient</span> } <span class="keyword">from</span> <span class="string">'@blite/client'</span>;

<span class="keyword">const</span> client = <span class="keyword">new</span> <span class="type">BLiteClient</span>({
  host:   <span class="string">'localhost'</span>,
  port:   <span class="number">2626</span>,
  apiKey: <span class="string">'your-api-key'</span>,
  useTls: <span class="keyword">false</span>,
});

<span class="keyword">const</span> orders = client.getCollection(<span class="string">'orders'</span>);

<span class="keyword">const</span> id = <span class="keyword">await</span> orders.insert({ status: <span class="string">'active'</span>, total: <span class="number">99.95</span> });

<span class="keyword">const</span> results = <span class="keyword">await</span> orders.query()
  .whereEq(<span class="string">'status'</span>, <span class="string">'active'</span>)
  .orderByDescending(<span class="string">'createdAt'</span>)
  .take(<span class="number">20</span>)
  .toArray();</code></pre>
      <p>Typed access goes through <code>client.getTypedCollection(mapper)</code> with a <code>CollectionMapper</code> you write. <code>client.admin</code> and <code>client.kv</code> expose the admin and key-value APIs.</p>
      <p><a href="https://www.npmjs.com/package/@blite/client" target="_blank" rel="noopener">@blite/client on npm</a></p>
    </section>

    <section>
      <h2>Java: blite-client-java</h2>
      <p>Built on <code>grpc-java</code> with a Java 21 toolchain. Calls are blocking, and query results are collected into a list before they are returned.</p>
      <div class="note-box">
        <p>The release workflow runs a Maven Central publish job, but no <code>io.blite</code> artifact is listed on Maven Central. Until one is, build the client from <code>src/BLite.Client.Java</code> in the <a href="https://github.com/EntglDb/BLite.Server" target="_blank" rel="noopener">server repository</a>.</p>
      </div>
      <pre><code><span class="keyword">import</span> io.blite.client.BLiteClient;
<span class="keyword">import</span> io.blite.client.BLiteClientOptions;
<span class="keyword">import</span> io.blite.client.bson.BsonId;

<span class="keyword">var</span> options = <span class="keyword">new</span> <span class="type">BLiteClientOptions</span>(<span class="string">"localhost"</span>, <span class="number">2626</span>, <span class="string">"your-api-key"</span>, <span class="keyword">false</span>);

<span class="keyword">try</span> (<span class="keyword">var</span> client = <span class="keyword">new</span> <span class="type">BLiteClient</span>(options)) {
    <span class="keyword">var</span> orders = client.getCollection(<span class="string">"orders"</span>);

    <span class="type">BsonId</span> id = orders.insert(Map.of(<span class="string">"status"</span>, <span class="string">"active"</span>, <span class="string">"total"</span>, <span class="number">99.95</span>));

    List&lt;Map&lt;String, Object&gt;&gt; results = orders.query()
        .whereEq(<span class="string">"status"</span>, <span class="string">"active"</span>)
        .orderByDescending(<span class="string">"createdAt"</span>)
        .take(<span class="number">20</span>)
        .toList();
}</code></pre>

      <h3>Spring Boot</h3>
      <p>With Spring Boot 3.4 on the classpath, auto-configuration creates a <code>BLiteClient</code> and a <code>BLiteTemplate</code> bean from <code>spring.blite.*</code> properties. Spring Data style repositories are enabled with <code>@EnableBLiteRepositories</code>.</p>
      <pre><code><span class="comment"># application.yml</span>
spring:
  blite:
    host: <span class="string">localhost</span>
    port: <span class="number">2626</span>
    api-key: <span class="string">${BLITE_API_KEY}</span>
    use-tls: <span class="keyword">false</span></code></pre>
    </section>

    <section>
      <h2>Admin and key-value APIs</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>API</th><th>.NET</th><th>TypeScript</th><th>Java</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>Admin (users, tenants)</td>
              <td><code>client.Admin</code> (<code>RemoteAdminClient</code>)</td>
              <td><code>client.admin</code> (<code>AdminClient</code>)</td>
              <td><code>client.admin</code> (<code>BLiteAdminClient</code>)</td>
            </tr>
            <tr>
              <td>Key-value store</td>
              <td><code>client.Kv</code> (<code>RemoteKvStore</code>)</td>
              <td><code>client.kv</code> (<code>KvStore</code>)</td>
              <td><code>client.kv</code> (<code>BLiteKvStore</code>)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
interface MatrixRow {
  feature: string
  dotnet: string
  ts: string
  java: string
}

const matrix: MatrixRow[] = [
  { feature: 'Insert, FindById, Update, Delete', dotnet: 'Yes', ts: 'Yes', java: 'Yes' },
  { feature: 'Bulk insert, update, delete', dotnet: 'Yes', ts: 'Yes', java: 'Yes' },
  { feature: 'Server-side query (filter, sort, skip, take)', dotnet: 'LINQ and QueryDescriptor', ts: 'Query builder', java: 'Query builder' },
  { feature: 'Streaming results', dotnet: 'IAsyncEnumerable', ts: 'Async generator', java: 'No, results collected in a list' },
  { feature: 'Typed collections', dotnet: 'Generated mappers', ts: 'Hand-written mapper', java: 'Spring Data repositories' },
  { feature: 'Transactions', dotnet: 'Yes', ts: 'Yes', java: 'Yes' },
  { feature: 'Index management', dotnet: 'Yes', ts: 'Yes', java: 'No' },
  { feature: 'Vector search', dotnet: 'Yes', ts: 'Yes', java: 'No' },
  { feature: 'Change streams (Watch)', dotnet: 'Yes', ts: 'Yes', java: 'No' },
  { feature: 'Key-value store', dotnet: 'Yes', ts: 'Yes', java: 'Yes' },
  { feature: 'Users and tenants (admin)', dotnet: 'Yes', ts: 'Yes', java: 'Yes' },
  { feature: 'Framework integration', dotnet: 'None', ts: 'None', java: 'Spring Boot auto-configuration' },
]
</script>
