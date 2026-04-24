const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://shkuwehjachzparmabut.supabase.co',
  'sb_publishable_mE5nhzU6COcxkyzwCu-Z3Q_nrKnL48a'
);

async function checkStatus() {
  console.log("🔍 Checking Database Tables...\n");

  // Check products table
  const { error: prodErr } = await supabase.from('products').select('id').limit(1);
  console.log(prodErr ? "❌ products table: " + prodErr.message : "✅ products table exists");

  // Check retailers table
  const { error: retErr } = await supabase.from('retailers').select('id').limit(1);
  console.log(retErr ? "❌ retailers table: " + retErr.message : "✅ retailers table exists");

  // Check price_snapshots table
  const { error: snapErr } = await supabase.from('price_snapshots').select('id').limit(1);
  console.log(snapErr ? "❌ price_snapshots table: " + snapErr.message : "✅ price_snapshots table exists");

  // Check price_recommendations table
  const { error: recErr } = await supabase.from('price_recommendations').select('id').limit(1);
  console.log(recErr ? "❌ price_recommendations table: " + recErr.message : "✅ price_recommendations table exists");

  // Check alerts table
  const { error: alertErr } = await supabase.from('alerts').select('id').limit(1);
  console.log(alertErr ? "❌ alerts table: " + alertErr.message : "✅ alerts table exists");

  // Check rate_limits table
  const { error: rlErr } = await supabase.from('rate_limits').select('identifier').limit(1);
  console.log(rlErr ? "❌ rate_limits table: " + rlErr.message : "✅ rate_limits table exists");

  // Check job_queue table
  const { error: jqErr } = await supabase.from('job_queue').select('id').limit(1);
  console.log(jqErr ? "❌ job_queue table: " + jqErr.message : "✅ job_queue table exists");

  // Test signup
  console.log("\n🔍 Testing Email Signup...");
  const { data, error: signupErr } = await supabase.auth.signUp({
    email: 'testcheck_' + Date.now() + '@example.com',
    password: 'password12345'
  });

  if (signupErr) {
    console.log("❌ Signup failed:", signupErr.message);
  } else if (data.session) {
    console.log("✅ Signup works! Email confirmation is disabled. Session created.");
  } else {
    console.log("⚠️  Signup returned but no session — email confirmation might still be ON.");
  }
}

checkStatus();
