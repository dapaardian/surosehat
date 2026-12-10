const {Pool,types}=require('pg');
require('dotenv').config();

types.setTypeParser(1082,value=>value);

const connectionString=process.env.DATABASE_URL||'';
const useSSL=Boolean(connectionString)&&process.env.DATABASE_SSL!=='false';
const pool=new Pool({
  connectionString:connectionString||undefined,
  max:10,
  connectionTimeoutMillis:10000,
  idleTimeoutMillis:30000,
  ssl:useSSL?{rejectUnauthorized:false}:false
});

async function withTransaction(handler){
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const result=await handler(client);
    await client.query('COMMIT');
    return result;
  }catch(error){
    await client.query('ROLLBACK');
    throw error;
  }finally{
    client.release();
  }
}

module.exports={pool,withTransaction};
