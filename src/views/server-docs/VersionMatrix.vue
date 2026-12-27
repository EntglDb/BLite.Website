<template>
  <div class="doc-page">
    <h1>Version matrix</h1>
    <p class="lead">Each BLite.Server release is built against one version of the BLite engine and publishes client SDKs with the same version number. This page lists the released combinations.</p>

    <section>
      <h2>Server and engine</h2>
      <p>The engine version is the <code>BLite</code> package reference in <code>src/BLite.Server/BLite.Server.csproj</code> at each release tag. Dates are the GitHub release dates.</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>BLite.Server</th>
              <th>BLite engine</th>
              <th>Released</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in serverMatrix" :key="row.server">
              <td class="nowrap"><code>{{ row.server }}</code> <span v-if="row.latest" class="badge">latest</span></td>
              <td class="nowrap"><code>{{ row.engine }}</code></td>
              <td class="nowrap offset">{{ row.date }}</td>
              <td>{{ row.notes }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>Releases 0.0.4 to 0.1.6 also referenced the engine source tree next to the server checkout, so their binaries were built from the engine sources of that day; the version shown is the NuGet reference in the project file.</p>
    </section>

    <section>
      <h2>Current engine releases</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>BLite engine</th><th>BLite.Server</th></tr>
          </thead>
          <tbody>
            <tr>
              <td class="nowrap"><code>5.5.0</code></td>
              <td>No server release yet</td>
            </tr>
            <tr>
              <td class="nowrap"><code>5.4.1</code></td>
              <td>No server release yet</td>
            </tr>
            <tr>
              <td class="nowrap"><code>5.4.0</code></td>
              <td>No server release yet</td>
            </tr>
            <tr>
              <td class="nowrap"><code>5.0.0</code></td>
              <td>No server release yet. The server repository has an untagged <code>2.0.0</code> commit on its main branch (2026-06-02) that references BLite 5.0.0; it has no GitHub release, Docker image or packages.</td>
            </tr>
            <tr>
              <td class="nowrap"><code>4.1.1</code></td>
              <td>BLite.Server <code>1.0.1</code></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>Engine features added after 4.1.1, such as encryption at rest, full-text search and WAL sync modes, are not available through any released server.</p>
    </section>

    <section>
      <h2>Client SDKs</h2>
      <p>The release workflow publishes every client with the server's version number. Use the client version that matches your server.</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>BLite.Server</th>
              <th>BLite.Client (NuGet)</th>
              <th>@blite/client (npm)</th>
              <th>io.blite:blite-client-java</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in clientMatrix" :key="row.server">
              <td class="nowrap"><code>{{ row.server }}</code></td>
              <td>{{ row.dotnet }}</td>
              <td>{{ row.npm }}</td>
              <td>{{ row.java }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>The Java client is built and its publish job runs in each release, but no <code>io.blite</code> artifact is listed on Maven Central. Build it from <code>src/BLite.Client.Java</code> in the server repository until it is.</p>
    </section>

    <section>
      <h2>Runtime requirements</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Component</th><th>Requirement</th></tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>BLite.Server</strong></td>
              <td>Self-contained <code>linux-x64</code> and <code>win-x64</code> builds that bundle the .NET 10 runtime. The Docker image is <code>linux/amd64</code> only, based on <code>mcr.microsoft.com/dotnet/aspnet:10.0</code>.</td>
            </tr>
            <tr>
              <td><strong>BLite.Client (.NET)</strong></td>
              <td>Targets <code>net10.0</code> only.</td>
            </tr>
            <tr>
              <td><strong>@blite/client</strong></td>
              <td>Node.js, CommonJS build (ES2020). The package declares no minimum Node.js version.</td>
            </tr>
            <tr>
              <td><strong>blite-client-java</strong></td>
              <td>Java 21 toolchain. Spring Boot 3.4 auto-configuration is optional.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <h2>Compatibility policy</h2>
      <p>BLite.Server does not publish a wire-compatibility policy. The gRPC contracts live in the <code>blite.v1</code> protobuf package, and 1.0.0 was marked as a breaking release in the changelog. Run a client with the same version as the server and test before upgrading either one.</p>
    </section>
  </div>
</template>

<script setup lang="ts">
interface ServerRow {
  server: string
  engine: string
  date: string
  notes: string
  latest?: boolean
}

interface ClientRow {
  server: string
  dotnet: string
  npm: string
  java: string
}

const serverMatrix: ServerRow[] = [
  {
    server: '1.0.1',
    engine: '4.1.1',
    date: '2026-04-03',
    latest: true,
    notes: 'Engine 4.1.1 (async-only CRUD API). Async I/O, zero-copy gRPC responses, HTTP/2 tuning and index seeks in the query executor.',
  },
  {
    server: '1.0.0',
    engine: '3.8.0',
    date: '2026-03-23',
    notes: 'Studio server metrics dashboard with sparkline charts. Marked as a breaking release.',
  },
  {
    server: '0.3.3 – 0.3.4',
    engine: '3.8.0',
    date: '2026-03-23',
    notes: 'Engine 3.8.0. 0.3.4 installs CA certificates in the Docker image so the license hub heartbeat can connect.',
  },
  {
    server: '0.3.1 – 0.3.2',
    engine: '3.8.0-preview.3',
    date: '2026-03-22 – 23',
    notes: 'Engine preview update.',
  },
  {
    server: '0.3.0',
    engine: '3.8.0-preview.1',
    date: '2026-03-22',
    notes: 'Per-transaction BLiteSession and the multi-file storage layout.',
  },
  {
    server: '0.2.1',
    engine: '3.7.0',
    date: '2026-03-17',
    notes: 'Engine 3.7.0.',
  },
  {
    server: '0.2.0',
    engine: '3.6.6',
    date: '2026-03-16',
    notes: 'Restrictions driven by the license hub heartbeat and by a missing AGPL source URL.',
  },
  {
    server: '0.1.7',
    engine: '3.6.6',
    date: '2026-03-15',
    notes: 'Project reference fixes.',
  },
  {
    server: '0.1.0 – 0.1.6',
    engine: '3.6.4',
    date: '2026-03-13 – 15',
    notes: 'First 0.1 releases: gRPC, REST, Studio, multi-tenancy, transactions, key-value store.',
  },
  {
    server: '0.0.4 – 0.0.5',
    engine: '3.4.2',
    date: '2026-03-10 – 11',
    notes: 'Early releases.',
  },
]

const clientMatrix: ClientRow[] = [
  { server: '1.0.1', dotnet: '1.0.1', npm: '1.0.1', java: 'Not on Maven Central' },
  { server: '1.0.0', dotnet: '1.0.0', npm: '1.0.0', java: 'Not on Maven Central' },
  { server: '0.3.0 – 0.3.4', dotnet: 'Same version', npm: 'Same version', java: 'Not on Maven Central' },
  { server: '0.2.0 – 0.2.1', dotnet: 'Same version', npm: 'Same version', java: 'Not on Maven Central' },
  { server: '0.1.4 – 0.1.7', dotnet: 'Same version', npm: 'Same version', java: 'Not on Maven Central' },
  { server: '0.1.0 – 0.1.1', dotnet: 'Not published', npm: 'Not published', java: 'Not on Maven Central' },
]
</script>

<style scoped>
.nowrap {
  white-space: nowrap;
}
</style>
