require('dotenv').config();
const fs=require('node:fs');
const path=require('node:path');
const {pool}=require('../config/database');

async function setup(){
  if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL belum diatur di .env');
  const schema=fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8');
  await pool.query(schema);
  console.log('Skema Supabase (tabel, trigger auth, dan RLS) berhasil disiapkan.');
}
setup()
  .catch(error=>{console.error('Setup database gagal:',error.message);process.exitCode=1;})
  .finally(()=>pool.end());
