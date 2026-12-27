import { type RouteRecordRaw } from 'vue-router'
import Home from '../views/Home.vue'
import Docs from '../views/Docs.vue'
import Studio from '../views/Studio.vue'
import VsCode from '../views/VsCode.vue'
import ServerDocs from '../views/ServerDocs.vue'
import ServerOverview from '../views/server-docs/Overview.vue'
import ServerInstallation from '../views/server-docs/ServerInstallation.vue'
import ServerProtocol from '../views/server-docs/Protocol.vue'
import ServerStudio from '../views/server-docs/ServerStudio.vue'
import ServerClients from '../views/server-docs/Clients.vue'
import ServerVersionMatrix from '../views/server-docs/VersionMatrix.vue'
import GettingStarted from '../views/docs/GettingStarted.vue'
import Installation from '../views/docs/Installation.vue'
import Transactions from '../views/docs/Transactions.vue'
import CRUD from '../views/docs/CRUD.vue'
import Querying from '../views/docs/Querying.vue'
import Generators from '../views/docs/Generators.vue'
import CDC from '../views/docs/CDC.vue'
import Spatial from '../views/docs/Spatial.vue'
import Architecture from '../views/docs/Architecture.vue'
import Converters from '../views/docs/Converters.vue'
import Benchmarks from '../views/docs/Benchmarks.vue'
import DynamicAPI from '../views/docs/DynamicAPI.vue'
import Comparisons from '../views/docs/Comparisons.vue'
import BLQL from '../views/docs/BLQL.vue'
import TimeSeries from '../views/docs/TimeSeries.vue'
import KvStore from '../views/docs/KvStore.vue'
import WasmSupport from '../views/docs/WasmSupport.vue'
import Encryption from '../views/docs/Encryption.vue'
import AuditTrail from '../views/docs/AuditTrail.vue'
import GDPR from '../views/docs/GDPR.vue'
import MultiProcess from '../views/docs/MultiProcess.vue'
import FullTextSearch from '../views/docs/FullTextSearch.vue'

export const DEFAULT_TITLE = 'BLite – Embedded NoSQL Database for .NET'
export const DEFAULT_DESC = 'BLite is an embedded document database for .NET: a BSON store in your process with ACID transactions, LINQ over indexes, CDC streams and full-text search. No server, no cloud. Install via NuGet.'

export const routes: RouteRecordRaw[] = [
    {
        path: '/',
        name: 'home',
        component: Home,
        meta: {
            title: 'BLite – Embedded NoSQL Database for .NET | BSON Document Store',
            description: 'BLite is an embedded document database for .NET. A BSON store in your process with ACID transactions, LINQ over B-tree indexes, full-text, vector and spatial search, and source-generated mappers. Install via NuGet.'
        }
    },
    {
        path: '/docs',
        component: Docs,
        redirect: '/docs/getting-started',
        children: [
            {
                path: 'getting-started',
                component: GettingStarted,
                meta: {
                    title: 'Getting Started with BLite – Embedded NoSQL for .NET',
                    description: 'Get up and running with BLite — the embedded NoSQL database for .NET — in minutes. Install via NuGet, define your models, and perform your first ACID-safe CRUD operations.'
                }
            },
            {
                path: 'installation',
                component: Installation,
                meta: {
                    title: 'Install BLite – Embedded NoSQL Database for .NET via NuGet',
                    description: 'Install BLite in your .NET project via NuGet. One package brings the embedded engine, the BSON serializer and the compile-time source generators, for net10.0, net11.0 and netstandard2.1.'
                }
            },
            {
                path: 'transactions',
                component: Transactions,
                meta: {
                    title: 'ACID Transactions in BLite – WAL, Snapshot Isolation & Implicit Commits',
                    description: 'BLite supports full ACID transactions with Write-Ahead Logging and Snapshot Isolation. Learn implicit SaveChanges() and explicit BeginTransaction() patterns for .NET embedded databases.'
                }
            },
            {
                path: 'crud',
                component: CRUD,
                meta: {
                    title: 'CRUD Operations in BLite – Insert, Query, Update & Delete Documents',
                    description: 'Perform type-safe Insert, FindById, Update and Delete operations in BLite. No reflection — all BSON serialization is generated at compile time via C# source generators.'
                }
            },
            {
                path: 'querying',
                component: Querying,
                meta: {
                    title: 'LINQ Queries in BLite – IQueryable, B-Tree Index Optimization & Async',
                    description: 'BLite ships a full LINQ IQueryable provider with automatic B-Tree index usage, async streaming, GroupBy, Join, projection push-down, and nested property index support.'
                }
            },
            {
                path: 'generators',
                component: Generators,
                meta: {
                    title: 'C# Source Generators in BLite – Zero-Reflection Compile-Time BSON Mappers',
                    description: 'BLite uses Roslyn source generators to produce compile-time BSON serializers. Zero reflection, zero overhead — supports nested objects, self-referencing types, enums, and nullable collections.'
                }
            },
            {
                path: 'cdc',
                component: CDC,
                meta: {
                    title: 'Change Data Capture (CDC) in BLite – Real-Time Document Change Streams',
                    description: 'Subscribe to transactional document change events in BLite. Watch() on any collection returns an IObservable of inserts, updates and deletes; events fire only after a successful commit.'
                }
            },
            {
                path: 'spatial',
                component: Spatial,
                meta: {
                    title: 'Geospatial Indexing in BLite – R-Tree, Bounding Box & Proximity Search',
                    description: 'BLite includes an R-tree for geospatial queries. Search by bounding box or Haversine radius from LINQ, with Near covering the antimeridian and the poles.'
                }
            },
            {
                path: 'architecture',
                component: Architecture,
                meta: {
                    title: 'BLite Architecture – Span-based I/O, WAL, B-Tree Indexes & Source Generators',
                    description: "Deep dive into BLite's internals: the Span<byte> I/O pipeline, Write-Ahead Log protocol, B-Tree / R-Tree / HNSW index structures, and how Roslyn source generators eliminate reflection."
                }
            },
            {
                path: 'converters',
                component: Converters,
                meta: {
                    title: 'Custom Type Converters in BLite – ValueObject & BSON Type Mapping',
                    description: 'Register custom BSON type converters and ValueObject converters (HasConversion) in BLite to control exactly how your domain types are serialized and deserialized without allocations.'
                }
            },
            {
                path: 'benchmarks',
                component: Benchmarks,
                meta: {
                    title: 'BLite vs LiteDB vs SQLite – Embedded NoSQL .NET Benchmarks',
                    description: 'Benchmark results comparing BLite against LiteDB and SQLite+JSON. Throughput, latency and allocations measured with BenchmarkDotNet, with the hardware and versions used.'
                }
            },
            {
                path: 'dynamic-api',
                component: DynamicAPI,
                meta: {
                    title: 'Schema-less API (BLiteEngine) – BLite',
                    description: 'Use BLiteEngine and DynamicCollection for schema-less BSON queries without compile-time types. Ideal for server mode, migrations, and scripting.'
                }
            },
            {
                path: 'blql',
                component: BLQL,
                meta: {
                    title: 'BLQL — BLite Query Language',
                    description: 'BLQL is the MQL-inspired query language for DynamicCollection. Filter, sort, project, and page BsonDocument results using JSON strings or the fluent C# API. Built-in injection and ReDoS protection.'
                }
            },
            {
                path: 'timeseries',
                component: TimeSeries,
                meta: {
                    title: 'Native TimeSeries in BLite – Append-Only Storage with Automatic Retention',
                    description: 'BLite 3.0 ships a dedicated TimeSeries page type for high-throughput time-ordered data. Append-only layout, page-level retention pruning, SetTimeSeries() and ForcePrune() APIs — no background threads.'
                }
            },
            {
                path: 'kv-store',
                component: KvStore,
                meta: {
                    title: 'Embedded Key-Value Store in BLite – IBLiteKvStore, TTL & Batches',
                    description: 'BLite 1.13 ships a persistent key-value store co-located in the same database file. Zero extra processes — raw byte values, optional TTL, atomic batches, prefix scan via IBLiteKvStore.'
                }
            },
            {
                path: 'wasm',
                component: WasmSupport,
                meta: {
                    title: 'BLite in Blazor WebAssembly – OPFS & IndexedDB Storage Backends',
                    description: 'Run BLite directly in the browser with Blazor WASM. BLite.Wasm provides OPFS and IndexedDB storage backends with automatic selection, a pluggable IPageStorage abstraction, and AddBLiteWasm() DI integration.'
                }
            },
            {
                path: 'encryption',
                component: Encryption,
                meta: {
                    title: 'Encryption at Rest in BLite – AES-256-GCM Per-Page Encryption',
                    description: 'BLite 5.0.0 adds AES-256-GCM authenticated encryption at rest. Every database page is encrypted before being written to disk, transparently to application code, pluggable via IBLiteCryptoProvider.'
                }
            },
            {
                path: 'audit-trail',
                component: AuditTrail,
                meta: {
                    title: 'Audit Trail in BLite – IBLiteAuditSink, Metrics & OpenTelemetry',
                    description: 'BLite 5.0.0 ships a pluggable write-audit subsystem. Attach any IBLiteAuditSink to record every insert, update and delete with caller context. OTel-compatible ActivitySource spans and BLiteMetrics counters included.'
                }
            },
            {
                path: 'gdpr',
                component: GDPR,
                meta: {
                    title: 'GDPR Compliance in BLite – Art. 30 Inspection, Subject Export & Retention',
                    description: 'BLite 5.0.0 includes a complete GDPR toolkit: [PersonalData] field tagging, Art. 30 database inspection, Art. 15/20 subject data export, configurable retention policies, secure erase, and GdprMode.Strict enforcement.'
                }
            },
            {
                path: 'full-text-search',
                component: FullTextSearch,
                meta: {
                    title: 'Full-Text Search in BLite – BM25 Ranking on Embedded .NET Collections',
                    description: 'Add a full-text index to a string property in BLite and search it with BM25 ranking: accent- and case-insensitive terms, FullTextMatch in LINQ, FullTextSearchAsync on typed and schema-less collections.'
                }
            },
            {
                path: 'multi-process',
                component: MultiProcess,
                meta: {
                    title: 'Multi-Process Access in BLite – Shared WAL, Cross-Process Locking & Crash Safety',
                    description: 'Open the same BLite database from multiple processes simultaneously. AllowMultiProcessAccess enables shared WAL coordination via .wal-shm, named Mutex on Windows and fcntl OFD locks on Linux/macOS, with automatic crash recovery.'
                }
            }
        ]
    },
    {
        path: '/comparisons',
        name: 'comparisons',
        component: Comparisons,
        meta: {
            title: 'BLite vs LiteDB vs SQLite – Best Embedded NoSQL Database for .NET',
            description: 'Side-by-side comparison of BLite with LiteDB, SQLite and other embedded databases for .NET. Allocation count, throughput, ACID support, API ergonomics and feature set.'
        }
    },
    {
        path: '/studio',
        name: 'studio',
        component: Studio,
        meta: {
            title: 'BLite Studio – GUI for Embedded NoSQL Databases (.NET)',
            description: 'Download BLite Studio, the official cross-platform GUI for browsing, querying, and managing BLite embedded NoSQL databases. Available for Windows, Linux, and macOS.'
        }
    },
    {
        path: '/vscode',
        name: 'vscode',
        component: VsCode,
        meta: {
            title: 'BLite for VS Code – Browse, Query & Edit Embedded .NET Databases',
            description: 'A Visual Studio Code extension for BLite databases: a fast document grid with simple filters, JSON editing that keeps BSON types, undo, indexes, import, export and C# class generation.'
        }
    },
    {
        path: '/server',
        component: ServerDocs,
        redirect: '/server/overview',
        children: [
            {
                path: 'overview',
                component: ServerOverview,
                meta: {
                    title: 'BLite.Server – Networked BLite Database Server (Preview)',
                    description: 'BLite.Server exposes the embedded BLite engine as a gRPC + REST network service with multi-tenancy, API-key auth, ACID transactions, and a built-in Blazor Web Studio. Currently in public preview.'
                }
            },
            {
                path: 'installation',
                component: ServerInstallation,
                meta: {
                    title: 'Install BLite.Server – Docker, Windows, Linux (Preview)',
                    description: 'Install BLite.Server using Docker, the Windows installer, or the Linux binary with systemd. Configure ports, data directories, and TLS for the gRPC, REST, and Blazor Studio endpoints.'
                }
            },
            {
                path: 'protocol',
                component: ServerProtocol,
                meta: {
                    title: 'BLite.Server Protocol & REST API – gRPC, BLQL, Authentication',
                    description: 'BLite.Server gRPC services, REST /api/v1 endpoints, API-key authentication, permission flags, BLQL filter operators, and ACID transaction protocol.'
                }
            },
            {
                path: 'studio',
                component: ServerStudio,
                meta: {
                    title: 'BLite Web Studio – Browser-Based Database Management UI',
                    description: 'BLite.Server ships a Blazor Server management UI at port 2628. Browse databases, edit documents, run BLQL queries, and manage users — no desktop app required.'
                }
            },
            {
                path: 'clients',
                component: ServerClients,
                meta: {
                    title: 'BLite Client SDKs – .NET, TypeScript, Java',
                    description: 'Official BLite.Server client SDKs for .NET (NuGet BLite.Client), TypeScript/Node.js (@blite/client), and Java (io.blite:blite-client-java). Feature matrix and quick-start code.'
                }
            },
            {
                path: 'version-matrix',
                component: ServerVersionMatrix,
                meta: {
                    title: 'BLite.Server Version Matrix – Engine & Client Compatibility',
                    description: 'Match BLite.Server releases to the underlying BLite engine version and compatible client SDKs for .NET, TypeScript, and Java.'
                }
            }
        ]
    }
]


