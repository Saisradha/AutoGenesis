const { createClient } = require("@supabase/supabase-js");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
  console.log("\n--- Testing list projects with order by last_opened_at ---");
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .order("last_opened_at", { ascending: false })
    .limit(1);

  if (error) {
    console.error("Query failed!");
    console.error("Error keys:", Object.getOwnPropertyNames(error));
    console.error("Error details:", JSON.stringify(error, Object.getOwnPropertyNames(error)));
  } else {
    console.log("Query succeeded!");
  }
}

test();
