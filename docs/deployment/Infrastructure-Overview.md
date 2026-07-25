# Infrastructure Overview & Architecture

---

## 1. System Components

- **Edge Proxy**: Nginx (Reverse Proxy, SSL Termination, Compression, Rate Limiting).
- **Frontend App**: Next.js 16 (App Router), React 19, Monaco Code Editor, Sucrase AST preview.
- **Backend Core**: Express 5, Socket.io 4.8 real-time streaming, Node.js >= 20.
- **AI Infrastructure**: OpenRouter API (`google/gemini-2.0-flash-exp:free`, `meta-llama/llama-4-maverick:free`).
- **Database & Auth**: Supabase PostgreSQL database with Row Level Security (RLS) and SSR auth cookies.
- **Observability**: Prometheus metrics (`/metrics`), Winston JSON structured logging, Grafana dashboard.

---

## 2. Port Allocation Table

| Service | Internal Port | External Exposed Port | Purpose |
| :--- | :--- | :--- | :--- |
| **Nginx Proxy** | `80` / `443` | `80` / `443` | Edge HTTP/HTTPS traffic & SSL termination |
| **Next.js Frontend** | `3000` | Internal network only | SSR pages, UI rendering, static assets |
| **Express Backend** | `5000` | Internal network only | REST APIs, Socket.io WebSockets, `/metrics` |
| **Prometheus** | `9090` | Optional | Metrics collection engine |
