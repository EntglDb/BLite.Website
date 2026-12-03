<template>
  <div class="doc-page">
    <h1>Protocol and API</h1>
    <p class="lead">BLite.Server exposes a gRPC endpoint for the client SDKs and a JSON REST API under <code>/api/v1</code>. Both use the same API keys and permissions. This page describes release 1.0.1.</p>

    <section>
      <h2>Authentication</h2>
      <p>Every request carries an API key:</p>
      <pre><code><span class="comment"># gRPC metadata and REST</span>
x-api-key: your-api-key

<span class="comment"># REST only</span>
Authorization: Bearer your-api-key</code></pre>
      <p>Keys are stored as SHA-256 hashes in the system database. The plaintext is returned once, when a user is created or a key is rotated.</p>
      <div class="info-box">
        <div class="info-header">Open mode</div>
        <p>While no user exists, every request is accepted as a synthetic root user with all permissions. Configuring <code>Auth:RootKey</code> or completing the Studio setup ends it.</p>
      </div>
    </section>

    <section>
      <h2>Permissions</h2>
      <p>Each user holds a list of entries, each a collection name and a set of flags:</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Flag</th><th>Value</th><th>Allows</th></tr>
          </thead>
          <tbody>
            <tr><td><code>Query</code></td><td><code>1</code></td><td>FindById, queries, vector search; key-value Get, Exists, ScanKeys</td></tr>
            <tr><td><code>Insert</code></td><td><code>2</code></td><td>Insert and bulk insert; key-value Set</td></tr>
            <tr><td><code>Update</code></td><td><code>4</code></td><td>Update and bulk update; key-value Refresh and Batch</td></tr>
            <tr><td><code>Delete</code></td><td><code>8</code></td><td>Delete and bulk delete; key-value Delete</td></tr>
            <tr><td><code>Drop</code></td><td><code>16</code></td><td>Drop collections</td></tr>
            <tr><td><code>Admin</code></td><td><code>32</code></td><td>User and tenant management, PurgeExpired, reserved collections</td></tr>
            <tr><td><code>Write</code></td><td><code>14</code></td><td>Insert, Update and Delete</td></tr>
            <tr><td><code>All</code></td><td><code>63</code></td><td>Every flag</td></tr>
          </tbody>
        </table>
      </div>
      <p>The collection <code>*</code> matches every collection. Collections whose names start with <code>_</code> are reserved and need <code>Admin</code> on <code>*</code> or on that collection. A user's namespace prefix is applied on the server; clients use logical names.</p>
    </section>

    <section>
      <h2>gRPC on port 2626</h2>
      <p>The contracts are in <code>blite.proto</code> (package <code>blite.v1</code>) in the <code>BLite.Proto</code> project. The endpoint is HTTP/2 only.</p>
      <ul>
        <li>Documents travel as BSON bytes in the engine's compact C-BSON format, with field names replaced by numeric keys from a shared key map.</li>
        <li>Queries travel as a <code>QueryDescriptor</code> serialized with MessagePack: filter, projection, sort, skip and take. The server runs it against the engine without instantiating your types.</li>
        <li>The target database comes from the API key: a user with a <code>DatabaseId</code> works in that tenant, other users in the system database.</li>
      </ul>

      <h3>Services</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Service</th><th>Operations</th></tr>
          </thead>
          <tbody>
            <tr>
              <td><code>DynamicService</code></td>
              <td>Schema-less CRUD, bulk insert, update and delete, streaming <code>Query</code> and <code>VectorSearch</code>, collection and index management, <code>QueryIndex</code>, vector source, time series, <code>Watch</code> change streams, schemas</td>
            </tr>
            <tr>
              <td><code>DocumentService</code></td>
              <td>Typed path for the client mappers: <code>Query</code>, <code>Insert</code>, <code>Update</code>, <code>Delete</code>, <code>InsertBulk</code></td>
            </tr>
            <tr>
              <td><code>MetadataService</code></td>
              <td><code>RegisterKeys</code> and <code>GetKeyMap</code> keep the client's field-name key map in step with the server</td>
            </tr>
            <tr>
              <td><code>AdminService</code></td>
              <td>Users (create, revoke, rotate key, list, update permissions) and tenants (provision, deprovision, list). Requires <code>Admin</code>.</td>
            </tr>
            <tr>
              <td><code>TransactionService</code></td>
              <td><code>Begin</code>, <code>Commit</code>, <code>Rollback</code></td>
            </tr>
            <tr>
              <td><code>KvService</code></td>
              <td>Key-value store: <code>Get</code>, <code>Exists</code>, <code>ScanKeys</code>, <code>Set</code>, <code>Delete</code>, <code>Refresh</code>, <code>Batch</code>, <code>PurgeExpired</code></td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3>grpcurl</h3>
      <p>Server reflection is enabled only when the server runs in the Development environment. Against a production server, pass the proto file:</p>
      <pre><code>grpcurl -plaintext -import-path src/BLite.Proto/Protos -proto blite.proto \
  -H <span class="string">"x-api-key: your-key"</span> \
  localhost:2626 blite.v1.DynamicService/ListCollections</code></pre>
    </section>

    <section>
      <h2>REST API on port 2627</h2>
      <p>All routes live under <code>/api/v1</code>. The OpenAPI document is at <code>/openapi/v1.json</code> and the Scalar UI at <code>/scalar</code>. In paths, <code>default</code> stands for the system database; other <code>dbId</code> values are tenant IDs. Errors come back as RFC 9457 problem details.</p>

      <h3>Databases</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Method</th><th>Path</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>GET</code></td><td><code>/databases</code></td><td>List tenant databases</td></tr>
            <tr><td><code>POST</code></td><td><code>/databases</code></td><td>Provision a tenant database</td></tr>
            <tr><td><code>DELETE</code></td><td><code>/databases/{dbId}</code></td><td>Deprovision a tenant database</td></tr>
            <tr><td><code>GET</code></td><td><code>/databases/{dbId}/backup</code></td><td>Download a hot backup as a ZIP file</td></tr>
          </tbody>
        </table>
      </div>

      <h3>Collections</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Method</th><th>Path</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>GET</code></td><td><code>/{dbId}/collections</code></td><td>List collections</td></tr>
            <tr><td><code>POST</code></td><td><code>/{dbId}/collections</code></td><td>Create a collection</td></tr>
            <tr><td><code>DELETE</code></td><td><code>/{dbId}/collections/{col}</code></td><td>Drop a collection</td></tr>
            <tr><td><code>GET</code> <code>PUT</code> <code>DELETE</code></td><td><code>/{dbId}/{col}/vector-source</code></td><td>Read, set or clear the vector source</td></tr>
            <tr><td><code>GET</code> <code>PUT</code></td><td><code>/{dbId}/{col}/timeseries</code></td><td>Read or configure time series retention</td></tr>
            <tr><td><code>POST</code></td><td><code>/{dbId}/{col}/timeseries/prune</code></td><td>Force a retention prune</td></tr>
            <tr><td><code>GET</code> <code>PUT</code></td><td><code>/{dbId}/{col}/schema</code></td><td>Read the schema, or set or append a version</td></tr>
          </tbody>
        </table>
      </div>

      <h3>Documents</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Method</th><th>Path</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>GET</code></td><td><code>/{dbId}/{col}/documents?skip=0&amp;limit=50</code></td><td>List documents; <code>limit</code> up to 1000</td></tr>
            <tr><td><code>POST</code></td><td><code>/{dbId}/{col}/documents</code></td><td>Insert a document</td></tr>
            <tr><td><code>GET</code></td><td><code>/{dbId}/{col}/documents/{id}</code></td><td>Get a document by ID</td></tr>
            <tr><td><code>PUT</code></td><td><code>/{dbId}/{col}/documents/{id}</code></td><td>Replace a document</td></tr>
            <tr><td><code>DELETE</code></td><td><code>/{dbId}/{col}/documents/{id}</code></td><td>Delete a document</td></tr>
            <tr><td><code>POST</code></td><td><code>/{dbId}/{col}/vector-search</code></td><td>Nearest-neighbour vector search</td></tr>
          </tbody>
        </table>
      </div>

      <h3>BLQL queries</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Method</th><th>Path</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>POST</code></td><td><code>/{dbId}/{col}/query</code></td><td>Filter, sort, page and project (JSON body)</td></tr>
            <tr><td><code>GET</code></td><td><code>/{dbId}/{col}/query?filter=…&amp;sort=…&amp;skip=0&amp;limit=50</code></td><td>Same, with URL-encoded JSON in the query string</td></tr>
            <tr><td><code>POST</code></td><td><code>/{dbId}/{col}/query/count</code></td><td>Count the documents matching a filter</td></tr>
          </tbody>
        </table>
      </div>

      <h3>Key-value store</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Method</th><th>Path</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>GET</code></td><td><code>/{dbId}/kv?prefix=</code></td><td>Scan keys</td></tr>
            <tr><td><code>GET</code></td><td><code>/{dbId}/kv/{key}</code></td><td>Get a value (Base64)</td></tr>
            <tr><td><code>PUT</code></td><td><code>/{dbId}/kv/{key}</code></td><td>Set a value, with optional <code>ttlMs</code></td></tr>
            <tr><td><code>DELETE</code></td><td><code>/{dbId}/kv/{key}</code></td><td>Delete a key</td></tr>
            <tr><td><code>PATCH</code></td><td><code>/{dbId}/kv/{key}</code></td><td>Refresh the TTL</td></tr>
            <tr><td><code>POST</code></td><td><code>/{dbId}/kv/purge</code></td><td>Purge expired entries</td></tr>
            <tr><td><code>POST</code></td><td><code>/{dbId}/kv/batch</code></td><td>Atomic batch of sets and deletes</td></tr>
          </tbody>
        </table>
      </div>

      <h3>Users</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Method</th><th>Path</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>GET</code></td><td><code>/users</code></td><td>List users</td></tr>
            <tr><td><code>POST</code></td><td><code>/users</code></td><td>Create a user; returns its key</td></tr>
            <tr><td><code>DELETE</code></td><td><code>/users/{username}</code></td><td>Delete a user</td></tr>
            <tr><td><code>PUT</code></td><td><code>/users/{username}/permissions</code></td><td>Replace a user's permissions</td></tr>
          </tbody>
        </table>
      </div>
      <p>Key rotation is available through the gRPC <code>AdminService.RotateKey</code> and the Studio, not over REST.</p>
    </section>

    <section>
      <h2>BLQL over REST</h2>
      <p>The query endpoints accept the engine's <router-link to="/docs/blql">BLQL</router-link> filter and sort syntax. Every body field is optional:</p>
      <pre><code>POST /api/v1/default/orders/query
Content-Type: application/json
x-api-key: your-key

{
  <span class="keyword">"filter"</span>:  { <span class="string">"status"</span>: <span class="string">"active"</span>, <span class="string">"total"</span>: { <span class="string">"$gt"</span>: <span class="number">100</span> } },
  <span class="keyword">"sort"</span>:    { <span class="string">"createdAt"</span>: -<span class="number">1</span> },
  <span class="keyword">"skip"</span>:    <span class="number">0</span>,
  <span class="keyword">"limit"</span>:   <span class="number">20</span>,
  <span class="keyword">"include"</span>: [<span class="string">"_id"</span>, <span class="string">"status"</span>, <span class="string">"total"</span>]
}</code></pre>
      <p><code>limit</code> defaults to 50 and is capped at 1000. Use <code>include</code> or <code>exclude</code> for projection. The response is <code>{ "count", "skip", "limit", "documents" }</code>.</p>
      <p>Server 1.0.1 runs BLite 4.1.1, whose BLQL parser accepts comparison (<code>$eq</code>, <code>$ne</code>, <code>$gt</code>, <code>$gte</code>, <code>$lt</code>, <code>$lte</code>, <code>$in</code>, <code>$nin</code>), logical (<code>$and</code>, <code>$or</code>, <code>$nor</code>, <code>$not</code>), element (<code>$exists</code>, <code>$type</code>), string (<code>$startsWith</code>, <code>$endsWith</code>, <code>$contains</code>, <code>$regex</code>), array (<code>$elemMatch</code>, <code>$size</code>, <code>$all</code>), <code>$mod</code>, geospatial (<code>$geoWithin</code>, <code>$geoNear</code>) and vector (<code>$nearVector</code>) operators.</p>
    </section>

    <section>
      <h2>Transactions over gRPC</h2>
      <p>Transactions are available over gRPC only. <code>Begin</code> returns a transaction ID; pass it in the <code>transaction_id</code> field of write requests, then call <code>Commit</code> or <code>Rollback</code>. Writes without an ID commit on their own.</p>
      <pre><code><span class="keyword">var</span> txn = <span class="keyword">await</span> transactions.BeginAsync(<span class="keyword">new</span> <span class="type">BeginTransactionRequest</span>(), headers);

<span class="keyword">await</span> dynamic.InsertAsync(<span class="keyword">new</span> <span class="type">InsertRequest</span>
{
    Collection    = <span class="string">"orders"</span>,
    BsonPayload   = bsonBytes,
    TransactionId = txn.TransactionId
}, headers);

<span class="keyword">await</span> transactions.CommitAsync(<span class="keyword">new</span> <span class="type">TransactionRequest</span> { TransactionId = txn.TransactionId }, headers);</code></pre>
      <p>The client SDKs wrap this: <code>BeginTransactionAsync()</code> in .NET, <code>beginTransaction()</code> in TypeScript and Java.</p>
      <p>Since 0.3.0 each transaction runs in its own engine session, so several clients can hold open transactions on the same database at once. Only the user who began a transaction can commit or roll it back. A transaction idle for longer than <code>Transactions:TimeoutSeconds</code> (60 by default) is rolled back.</p>
    </section>
  </div>
</template>
