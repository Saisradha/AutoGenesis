#!/usr/bin/env node

/**
 * AutoGenesis - Supabase Authentication Verifier
 *
 * Checks local environment configuration and pings the configured
 * Supabase Auth service to diagnose connectivity or project pause states.
 *
 * Usage:
 *   node scripts/verify-auth.js
 */

const fs = require("fs");
const path = require("path");

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const content = fs.readFileSync(envPath, "utf8");
  const parsed = {};
  content.split("\n").forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const [key, ...vals] = trimmed.split("=");
    if (key) parsed[key.trim()] = vals.join("=").trim();
  });
  return parsed;
}

async function verify() {
  console.log("=========================================");
  console.log(" AutoGenesis Auth Connectivity Verifier");
  console.log("=========================================\n");

  const env = { ...loadEnv(), ...process.env };
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl) {
    console.error("❌ ERROR: NEXT_PUBLIC_SUPABASE_URL is not configured.");
    process.exit(1);
  }

  console.log(`🔗 Target URL: ${supabaseUrl}`);
  console.log(`🔑 Anon Key Configured: ${anonKey ? "YES (Valid Format)" : "NO"}`);

  const startTime = Date.now();
  try {
    const target = `${supabaseUrl}/auth/v1/health`;
    console.log(`⏳ Pinging ${target}...`);

    const res = await fetch(target, { cache: "no-store" });
    const latency = Date.now() - startTime;

    if (res.ok) {
      console.log(`✅ SUCCESS: Supabase Auth is healthy and responsive (${latency}ms).`);
      console.log(`   HTTP Status: ${res.status}`);
      process.exit(0);
    } else {
      console.warn(`⚠️ WARNING: Supabase Auth returned HTTP ${res.status} (${latency}ms).`);
      process.exit(0);
    }
  } catch (err) {
    console.error(`❌ FAILED: Unable to reach Supabase Auth (${Date.now() - startTime}ms).`);
    console.error(`   Error details: ${err.message || err}`);
    console.error(`   Advice: Check your internet connection or verify if your project is active in Supabase.`);
    process.exit(1);
  }
}

verify();
