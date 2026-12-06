require('dotenv').config();
const fs=require('node:fs');
const path=require('node:path');
const mysql=require('mysql2/promise');

async function setup(){
  const database=process.env.DB_NAME||'surosehat_db';
  if(!/^[a-zA-Z0-9_]+$/.test(database))throw new Error('DB_NAME hanya boleh berisi huruf, angka, dan garis bawah.');
  const connection=await mysql.createConnection({host:process.env.DB_HOST||'127.0.0.1',port:Number(process.env.DB_PORT)||3306,user:process.env.DB_USER||'root',password:process.env.DB_PASSWORD||''});
  try{
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await connection.query(`USE \`${database}\``);
    const schema=fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8')
      .split(/\r?\n/).filter(line=>!/^\s*(CREATE DATABASE|USE)\b/i.test(line)).join('\n');
    for(const statement of schema.split(';').map(s=>s.trim()).filter(Boolean))await connection.query(statement);
    for(const table of ['puskesmas','rumah_sakit']){
      const [[oldColumn]]=await connection.query('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND COLUMN_NAME=?',[database,table,'is_demo']);
      const [[newColumn]]=await connection.query('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND COLUMN_NAME=?',[database,table,'is_simulated']);
      if(oldColumn&&!newColumn)await connection.query(`ALTER TABLE \`${table}\` CHANGE COLUMN is_demo is_simulated BOOLEAN DEFAULT TRUE`);
    }
    console.log(`Database ${database} dan tabel berhasil disiapkan.`);
  }finally{await connection.end();}
}
setup().catch(error=>{console.error('Setup database gagal:',error.message);process.exitCode=1;});
