require('dotenv').config();
const {Client}=require('pg');

const base=new URL(process.env.DATABASE_URL);
const candidates=[
  base.hostname,
  'aws-1-ap-southeast-1.pooler.supabase.com',
  'aws-0-ap-southeast-2.pooler.supabase.com',
  'aws-1-ap-southeast-2.pooler.supabase.com',
  `db.${base.username.split('.').pop()}.supabase.co`
];

(async()=>{
  for(const host of [...new Set(candidates)]){
    const target=new URL(base.toString());
    target.hostname=host;
    if(host.startsWith('db.'))target.port='5432';
    const client=new Client({connectionString:target.toString(),ssl:{rejectUnauthorized:false},connectionTimeoutMillis:8000});
    try{
      await client.connect();
      const result=await client.query('select current_user as user, current_database() as db');
      console.log(`${host} -> OK (${JSON.stringify(result.rows[0])})`);
    }catch(error){
      console.log(`${host} -> ERROR ${error.code||''} ${error.message}`);
    }finally{
      try{await client.end();}catch{}
    }
  }
})();
