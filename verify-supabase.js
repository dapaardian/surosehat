require('dotenv').config();
const {spawn}=require('child_process');
const {pool}=require('./config/database');
const {createClient}=require('@supabase/supabase-js');

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

(async()=>{
  const counts=await pool.query(`select
    (select count(*) from public.puskesmas)::int puskesmas,
    (select count(*) from public.poli)::int poli,
    (select count(*) from public.jadwal_poli)::int jadwal,
    (select count(*) from public.rumah_sakit)::int rumah_sakit,
    (select count(*) from public.users)::int pengguna`);
  console.log('COUNTS',counts.rows[0]);

  const users=await pool.query('select email,role,puskesmas_id from public.users order by role,email');
  console.log('USERS',users.rows);

  const supabase=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const tokens={};
  for(const email of ['pasien@akun.surosehat.local','admin@akun.surosehat.local','superadmin@akun.surosehat.local']){
    const {data,error}=await supabase.auth.signInWithPassword({email,password:'SuroSehat123!'});
    if(error)throw new Error(`${email}: ${error.message}`);
    tokens[email]=data.session.access_token;
    console.log('LOGIN OK',email);
  }

  const server=spawn(process.execPath,['app.js'],{cwd:__dirname,stdio:['ignore','pipe','pipe']});
  server.stdout.on('data',chunk=>process.stdout.write(chunk));
  server.stderr.on('data',chunk=>process.stderr.write(chunk));
  await sleep(2500);

  const base='http://localhost:3000';
  const cases=[
    ['/api/me',null],
    ['/api/me',tokens['pasien@akun.surosehat.local']],
    ['/api/facilities',null],
    ['/api/hospitals',null],
    ['/api/queues/mine',tokens['pasien@akun.surosehat.local']],
    ['/api/dashboard',tokens['admin@akun.surosehat.local']],
    ['/api/admin/facilities',tokens['admin@akun.surosehat.local']],
    ['/api/queues/today',tokens['admin@akun.surosehat.local']],
    ['/api/dashboard',tokens['superadmin@akun.surosehat.local']]
  ];
  for(const [path,token] of cases){
    const response=await fetch(base+path,{headers:token?{Authorization:`Bearer ${token}`}:{}});
    const payload=await response.json().catch(()=>({}));
    const label=await response.status+' '+(Array.isArray(payload)?`array(${payload.length})`:JSON.stringify(payload).slice(0,140));
    console.log(path,token?'AUTH':'PUBLIC','->',label);
  }

  server.kill();
  await pool.end();
})().catch(error=>{console.error('VERIFY FAILED:',error);process.exitCode=1;});
