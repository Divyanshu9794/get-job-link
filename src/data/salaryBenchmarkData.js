/**
 * Tech Salary & ATS Keyword Benchmark Data (2026 Edition)
 * 
 * Proprietary compensation percentiles (P25 to P90) and ATS keyword benchmarks
 * across Indian Startups, MNC GCC Tech Centers, and Global Remote contracts.
 */

export const BENCHMARK_ROLES = [
  {
    id: "sde-fresher",
    title: "Fresher / Junior SDE (0–1 Years)",
    category: "Software Engineering",
    description: "Entry-level software engineering roles across campus drives, off-campus hiring, and graduate trainee pipelines.",
    levels: {
      "0-1": {
        tier1: { p25: "8.5 LPA", p50: "14.0 LPA", p75: "22.0 LPA", p90: "32.0 LPA", base: "12-18 LPA", stock: "₹2-6L/yr" },
        tier2: { p25: "6.0 LPA", p50: "10.5 LPA", p75: "15.0 LPA", p90: "20.0 LPA", base: "9-13 LPA", stock: "₹1-3L/yr" },
        remote: { p25: "$24,000", p50: "$42,000", p75: "$65,000", p90: "$85,000", base: "$35k-55k", stock: "Equity grant" }
      }
    },
    topKeywords: [
      { name: "Data Structures & Algorithms", importance: "Critical", reason: "First-round filter on HackerRank/CodeSignal tests." },
      { name: "Object-Oriented Programming (OOP)", importance: "Critical", reason: "Evaluated in LLD & machine coding rounds." },
      { name: "SQL & Relational DBs", importance: "High", reason: "Indexing, normalization, and relational joins." },
      { name: "REST APIs", importance: "High", reason: "Standard communication protocol for modern services." },
      { name: "Git & Version Control", importance: "Mandatory", reason: "Collaboration baseline across team pull requests." },
      { name: "Unit Testing (JUnit / Jest)", importance: "Medium", reason: "Distinguishes self-taught builders from tutorial clones." },
      { name: "Clean Code Principles", importance: "Medium", reason: "Code readability and modular structure in reviews." },
      { name: "Docker Containerization", importance: "Bonus", reason: "Shows local environment reproducibility." },
      { name: "Linux / Shell Scripting", importance: "High", reason: "Server debugging and basic deployment management." },
      { name: "Concurrency Basics", importance: "High", reason: "Threads, race conditions, and asynchronous execution." }
    ],
    interviewFocus: [
      "Two Pointers, Sliding Window & HashMap lookups (O(N) time)",
      "Binary Trees (DFS/BFS traversals, LCA) and Binary Search on arrays",
      "Dynamic Programming (1D patterns: Kadane's, Climbing Stairs)",
      "Database schema normalization and basic index creation",
      "Basic OOP design patterns (Singleton, Factory, Strategy)"
    ],
    recommendedGuide: "fresher-software-engineer-hiring-guide-2026",
    jobCategorySlug: "fresher"
  },
  {
    id: "sde-2-backend",
    title: "SDE-2 / Senior Backend Engineer",
    category: "Backend Systems",
    description: "Core backend engineers owning distributed services, high-throughput APIs, databases, and microservice scale.",
    levels: {
      "2-4": {
        tier1: { p25: "22.0 LPA", p50: "34.0 LPA", p75: "48.0 LPA", p90: "65.0 LPA", base: "26-38 LPA", stock: "₹8-20L/yr" },
        tier2: { p25: "16.0 LPA", p50: "24.0 LPA", p75: "35.0 LPA", p90: "45.0 LPA", base: "20-30 LPA", stock: "₹4-10L/yr" },
        remote: { p25: "$65,000", p50: "$95,000", p75: "$130,000", p90: "$165,000", base: "$80k-120k", stock: "$15k-40k/yr" }
      },
      "5-8": {
        tier1: { p25: "40.0 LPA", p50: "58.0 LPA", p75: "80.0 LPA", p90: "115.0 LPA", base: "45-65 LPA", stock: "₹20-50L/yr" },
        tier2: { p25: "28.0 LPA", p50: "42.0 LPA", p75: "58.0 LPA", p90: "75.0 LPA", base: "32-48 LPA", stock: "₹10-25L/yr" },
        remote: { p25: "$110,000", p50: "$150,000", p75: "$195,000", p90: "$250,000", base: "$130k-175k", stock: "$30k-75k/yr" }
      }
    },
    topKeywords: [
      { name: "Distributed Systems", importance: "Critical", reason: "CAP theorem, consensus, replication, and partitioning." },
      { name: "Microservices Architecture", importance: "Critical", reason: "Domain-driven decomposition and gRPC/REST APIs." },
      { name: "Redis / Memcached Caching", importance: "Critical", reason: "Cache invalidation, write-through, TTL, and cache stamps." },
      { name: "Kafka / RabbitMQ Event Streaming", importance: "Critical", reason: "Decoupled async workflows and consumer lag handling." },
      { name: "PostgreSQL / MySQL Index Tuning", importance: "Critical", reason: "B-Tree vs Hash index, EXPLAIN ANALYZE queries." },
      { name: "Concurrency & Multithreading", importance: "High", reason: "Deadlock prevention, atomics, and thread pools." },
      { name: "Docker & Kubernetes", importance: "High", reason: "Container lifecycle, orchestration, and ingress routing." },
      { name: "System Observability (Prometheus/Grafana)", importance: "High", reason: "P99 latency alerts, RED/USE metrics monitoring." },
      { name: "Rate Limiting & Circuit Breakers", importance: "High", reason: "System resilience against downstream cascade failures." },
      { name: "Database Sharding & Read Replicas", importance: "High", reason: "Horizontal scaling past single-node write ceilings." }
    ],
    interviewFocus: [
      "High-Level Design (HLD): URL Shortener, Uber Dispatcher, WhatsApp Chat",
      "Low-Level Design (LLD): In-Memory Cache with TTL, Elevator Controller",
      "Concurrency: Thread-safe data structures and locks in Go/Java",
      "Database schema optimization and query profiling under heavy load"
    ],
    recommendedGuide: "cracking-tech-interviews-dsa-system-design",
    jobCategorySlug: "backend-developer"
  },
  {
    id: "fullstack-react-node",
    title: "Full-Stack Engineer (React & Node.js)",
    category: "Full Stack",
    description: "End-to-end web engineers bridging interactive modern client UIs with robust Node/TypeScript backend microservices.",
    levels: {
      "2-4": {
        tier1: { p25: "18.0 LPA", p50: "28.0 LPA", p75: "40.0 LPA", p90: "55.0 LPA", base: "22-32 LPA", stock: "₹5-15L/yr" },
        tier2: { p25: "14.0 LPA", p50: "20.0 LPA", p75: "28.0 LPA", p90: "36.0 LPA", base: "16-25 LPA", stock: "₹3-8L/yr" },
        remote: { p25: "$55,000", p50: "$85,000", p75: "$120,000", p90: "$150,000", base: "$70k-110k", stock: "Standard equity" }
      },
      "5-8": {
        tier1: { p25: "35.0 LPA", p50: "50.0 LPA", p75: "70.0 LPA", p90: "95.0 LPA", base: "38-55 LPA", stock: "₹15-35L/yr" },
        tier2: { p25: "24.0 LPA", p50: "36.0 LPA", p75: "48.0 LPA", p90: "62.0 LPA", base: "28-42 LPA", stock: "₹8-18L/yr" },
        remote: { p25: "$95,000", p50: "$135,000", p75: "$175,000", p90: "$225,000", base: "$120k-160k", stock: "$25k-60k/yr" }
      }
    },
    topKeywords: [
      { name: "TypeScript Strict Mode", importance: "Critical", reason: "Standard across modern React and Node codebases." },
      { name: "React 19 & Server Components (RSC)", importance: "Critical", reason: "Next.js App Router and progressive rendering." },
      { name: "State Management (Zustand/Redux)", importance: "High", reason: "Predictable client-side data flows without re-render lag." },
      { name: "Node.js Event Loop & Cluster", importance: "Critical", reason: "Asynchronous non-blocking architecture understanding." },
      { name: "PostgreSQL & Prisma / Drizzle ORM", importance: "High", reason: "Type-safe database migrations and indexing." },
      { name: "WebSockets & Realtime SSE", importance: "High", reason: "Live notifications, real-time collaboration, and chat." },
      { name: "Tailwind CSS & Component Architecture", importance: "High", reason: "Design systems, accessibility (ARIA), and responsiveness." },
      { name: "JWT, OAuth2 & Auth Flow Security", importance: "Critical", reason: "HttpOnly cookies, CSRF protection, and token rotation." },
      { name: "End-to-End Testing (Playwright/Cypress)", importance: "Medium", reason: "Regression test suites in CI pipelines." },
      { name: "Web Vitals & Performance Optimization", importance: "High", reason: "LCP, INP, CLS scores and bundle tree-shaking." }
    ],
    interviewFocus: [
      "Machine Coding: Build an interactive Kanban board or Infinite Scroll feed in 90 mins",
      "React Rendering Internals: Reconciliation, Virtual DOM diffing, and Memoization hooks",
      "Node.js Event Loop Phases (Timers, Poll, Check) and memory leak diagnosis",
      "API Contract Design: Idempotency keys, pagination, and error envelopes"
    ],
    recommendedGuide: "react-node-fullstack-developer-career-path",
    jobCategorySlug: "full-stack-developer"
  },
  {
    id: "devops-cloud-sre",
    title: "Cloud DevOps & Site Reliability Engineer (SRE)",
    category: "Infrastructure",
    description: "Engineers responsible for cloud infrastructure as code, CI/CD pipelines, container orchestration, and zero-downtime availability.",
    levels: {
      "2-4": {
        tier1: { p25: "20.0 LPA", p50: "30.0 LPA", p75: "44.0 LPA", p90: "60.0 LPA", base: "24-35 LPA", stock: "₹6-18L/yr" },
        tier2: { p25: "15.0 LPA", p50: "22.0 LPA", p75: "32.0 LPA", p90: "42.0 LPA", base: "18-28 LPA", stock: "₹4-10L/yr" },
        remote: { p25: "$60,000", p50: "$95,000", p75: "$135,000", p90: "$170,000", base: "$80k-125k", stock: "$15k-45k/yr" }
      },
      "5-8": {
        tier1: { p25: "38.0 LPA", p50: "55.0 LPA", p75: "78.0 LPA", p90: "110.0 LPA", base: "42-62 LPA", stock: "₹18-45L/yr" },
        tier2: { p25: "26.0 LPA", p50: "38.0 LPA", p75: "54.0 LPA", p90: "70.0 LPA", base: "30-46 LPA", stock: "₹8-22L/yr" },
        remote: { p25: "$105,000", p50: "$145,000", p75: "$190,000", p90: "$240,000", base: "$125k-170k", stock: "$30k-70k/yr" }
      }
    },
    topKeywords: [
      { name: "Kubernetes (K8s) Cluster Administration", importance: "Critical", reason: "Pod networking (CNI), ingress controllers, and HPA." },
      { name: "Terraform / OpenTofu (IaC)", importance: "Critical", reason: "Modular cloud provisioning and remote state management." },
      { name: "CI/CD Pipelines (GitHub Actions / GitLab)", importance: "Critical", reason: "Automated linting, testing, and Blue/Green deployment." },
      { name: "AWS Cloud (VPC, EKS, RDS, S3, IAM)", importance: "Critical", reason: "Core foundation of production infrastructure." },
      { name: "Prometheus, Grafana & Loki", importance: "High", reason: "Telemetry metrics, dashboards, and automated PagerDuty alerts." },
      { name: "Docker Multistage Builds", importance: "High", reason: "Minimal attack surfaces and small image footprint." },
      { name: "Helm Charts & ArgoCD (GitOps)", importance: "High", reason: "Declarative continuous delivery to Kubernetes clusters." },
      { name: "Service Mesh (Istio / Linkerd)", importance: "Medium", reason: "mTLS zero-trust security and traffic mirroring." },
      { name: "Linux Kernel & Systemd Tuning", importance: "High", reason: "File descriptors, swap memory, and network socket limits." },
      { name: "Cloud Cost Optimization (FinOps)", importance: "High", reason: "Spot instances, right-sizing workloads, and egress reduction." }
    ],
    interviewFocus: [
      "Live Troubleshooting: Diagnose a Kubernetes CrashLoopBackOff or pod eviction",
      "Terraform Architecture: Build a high-availability VPC across 3 Availability Zones",
      "Zero-downtime deployment strategies (Canary vs Blue-Green vs Rolling)",
      "Disaster Recovery (DR) RPO/RTO calculation and multi-region failover"
    ],
    recommendedGuide: "cloud-devops-sre-career-roadmap",
    jobCategorySlug: "devops-engineer"
  },
  {
    id: "ai-ml-engineer",
    title: "AI & Machine Learning Engineer (LLMs / MLOps)",
    category: "Artificial Intelligence",
    description: "Specialists developing machine learning models, fine-tuning LLMs, building RAG systems, and productionizing AI pipelines.",
    levels: {
      "2-4": {
        tier1: { p25: "24.0 LPA", p50: "36.0 LPA", p75: "52.0 LPA", p90: "75.0 LPA", base: "28-42 LPA", stock: "₹10-25L/yr" },
        tier2: { p25: "18.0 LPA", p50: "26.0 LPA", p75: "38.0 LPA", p90: "50.0 LPA", base: "20-32 LPA", stock: "₹5-12L/yr" },
        remote: { p25: "$75,000", p50: "$110,000", p75: "$155,000", p90: "$200,000", base: "$90k-140k", stock: "$25k-60k/yr" }
      },
      "5-8": {
        tier1: { p25: "45.0 LPA", p50: "68.0 LPA", p75: "95.0 LPA", p90: "140.0 LPA", base: "50-75 LPA", stock: "₹25-65L/yr" },
        tier2: { p25: "32.0 LPA", p50: "48.0 LPA", p75: "68.0 LPA", p90: "90.0 LPA", base: "36-54 LPA", stock: "₹12-30L/yr" },
        remote: { p25: "$125,000", p50: "$175,000", p75: "$230,000", p90: "$300,000", base: "$145k-200k", stock: "$45k-100k/yr" }
      }
    },
    topKeywords: [
      { name: "PyTorch & Transformers", importance: "Critical", reason: "Standard deep learning model implementation library." },
      { name: "RAG Architecture (Retrieval-Augmented)", importance: "Critical", reason: "Hybrid search, reranking, and context chunking." },
      { name: "Vector Databases (Pinecone/Milvus/Qdrant)", importance: "Critical", reason: "High-dimensional embedding indexing and similarity search." },
      { name: "LLM Fine-Tuning (LoRA / QLoRA)", importance: "Critical", reason: "Parameter-efficient adaptation for domain-specific tasks." },
      { name: "vLLM / TensorRT-LLM Inference", importance: "High", reason: "KV cache paging, continuous batching, and GPU optimization." },
      { name: "LangChain / LlamaIndex / DSPy", importance: "High", reason: "Agentic tool calling and structured prompt generation." },
      { name: "Model Evaluation (Ragas / TruLens)", importance: "High", reason: "Faithfulness, hallucinations, and context relevancy metrics." },
      { name: "MLflow / Weights & Biases", importance: "Medium", reason: "Experiment tracking, model registry, and artifact lineage." },
      { name: "CUDA & GPU Resource Profiling", importance: "High", reason: "VRAM footprint optimization and latency benchmarking." },
      { name: "FastAPI / gRPC Model Serving", importance: "High", reason: "High-throughput asynchronous model inference endpoints." }
    ],
    interviewFocus: [
      "Design a production RAG system with multi-stage semantic reranking",
      "Explain KV-Cache memory consumption in Transformer autoregressive generation",
      "Model quantization tradeoffs: FP16 vs INT8 vs INT4 precision and throughput",
      "Evaluation benchmarks: How to measure hallucinations in generative pipelines"
    ],
    recommendedGuide: "cracking-tech-interviews-dsa-system-design",
    jobCategorySlug: "python-developer"
  }
];
