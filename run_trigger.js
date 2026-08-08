const { Pool } = require('pg');
const fs = require('fs');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const client = await pool.connect();
  try {
    console.log("Applying auth trigger...");
    const sql = fs.readFileSync('supabase/migrations/20260803_auth_trigger.sql', 'utf8');
    await client.query(sql);
    console.log("Success! Trigger created.");
    
    console.log("Checking if we need to backfill Profiles...");
    const users = await client.query('SELECT id, email, raw_user_meta_data, raw_app_meta_data FROM auth.users');
    for (const user of users.rows) {
        console.log(`Backfilling profile for ${user.email}...`);
        await client.query(`
            INSERT INTO public."Profile" (id, email, "avatarUrl", "fullName", "username", "provider", "createdAt", "updatedAt")
            VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
            ON CONFLICT (id) DO NOTHING
        `, [
            user.id, 
            user.email, 
            user.raw_user_meta_data?.avatar_url || null, 
            user.raw_user_meta_data?.full_name || null, 
            user.raw_user_meta_data?.user_name || null, 
            user.raw_app_meta_data?.provider || 'email'
        ]);
    }
    console.log("Backfill complete.");
  } catch (err) {
    console.error("SQL Error:", err.message);
  } finally {
    client.release();
    pool.end();
  }
}
run();
