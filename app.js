require('dotenv').config();
const express=require('express');
const path=require('path');
const {createClient}=require('@supabase/supabase-js');
const {pool,withTransaction}=require('./config/database');
const structures=require('./services/structureService');

const app=express();
app.use(express.json());
app.use(express.urlencoded({extended:false}));
app.use(express.static(path.join(__dirname,'public')));

const supabaseUrl=process.env.SUPABASE_URL||'';
const supabaseAnonKey=process.env.SUPABASE_ANON_KEY||'';
const authClient=supabaseUrl&&supabaseAnonKey
  ?createClient(supabaseUrl,supabaseAnonKey,{auth:{persistSession:false,autoRefreshToken:false}})
  :null;

function bearerToken(req){
  const match=(req.headers.authorization||'').match(/^Bearer\s+(.+)$/i);
  return match?match[1].trim():null;
}

async function resolveUser(req){
  const token=bearerToken(req);
  if(!token||!authClient)return null;
  const {data,error}=await authClient.auth.getUser(token);
  if(error||!data.user)return null;
  const existing=await pool.query('SELECT id,nama,email,role,puskesmas_id,nik,no_hp FROM users WHERE id=$1',[data.user.id]);
  if(existing.rows[0])return existing.rows[0];
  const nama=data.user.user_metadata?.nama||(data.user.email||'pasien').split('@')[0];
  const created=await pool.query(
    'INSERT INTO users(id,nama,email,role) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET email=EXCLUDED.email RETURNING id,nama,email,role,puskesmas_id,nik,no_hp',
    [data.user.id,nama,data.user.email||`${data.user.id}@auth.local`,'pasien']
  );
  return created.rows[0]||null;
}

const auth=async(req,res,next)=>{
  try{
    const user=await resolveUser(req);
    if(!user)return res.status(401).json({error:'Silakan masuk terlebih dahulu'});
    req.user=user;
    next();
  }catch(error){
    res.status(503).json({error:'Layanan autentikasi belum siap'});
  }
};

const optionalAuth=async(req,res,next)=>{
  try{req.user=await resolveUser(req);}catch{req.user=null;}
  next();
};

const role=(...roles)=>(req,res,next)=>
  req.user&&roles.includes(req.user.role)?next():res.status(403).json({error:'Akses tidak diizinkan'});

app.get('/api/config',(req,res)=>res.json({supabaseUrl,supabaseAnonKey}));
app.get('/api/me',optionalAuth,(req,res)=>res.json({user:req.user||null}));

app.get('/api/facilities',async(req,res)=>{
  try{
    let sql='SELECT p.*,COUNT(DISTINCT po.id)::int layanan FROM puskesmas p LEFT JOIN poli po ON po.puskesmas_id=p.id AND po.aktif=true WHERE 1=1';
    const args=[];
    if(req.query.q){
      args.push(`%${req.query.q}%`);
      sql+=` AND (p.nama ILIKE $${args.length} OR p.kecamatan ILIKE $${args.length})`;
    }
    if(req.query.kecamatan){
      args.push(req.query.kecamatan);
      sql+=` AND p.kecamatan=$${args.length}`;
    }
    sql+=' GROUP BY p.id ORDER BY p.nama';
    const {rows}=await pool.query(sql,args);
    res.json(structures.createDirectory(rows));
  }catch(error){
    res.status(503).json({error:'Database belum siap'});
  }
});

app.get('/api/facilities/:id',async(req,res)=>{
  try{
    const {rows}=await pool.query('SELECT * FROM puskesmas WHERE id=$1',[req.params.id]);
    if(!rows[0])return res.status(404).json({error:'Fasilitas tidak ditemukan'});
    const facility=rows[0];
    const poli=await pool.query(
      `SELECT po.*,
        COALESCE((SELECT kuota FROM jadwal_poli j WHERE j.poli_id=po.id AND j.hari=EXTRACT(DOW FROM (now() AT TIME ZONE 'Asia/Jakarta')::date)::int LIMIT 1),30)::int kuota,
        (SELECT COUNT(*)::int FROM antrean a WHERE a.poli_id=po.id AND a.tanggal=(now() AT TIME ZONE 'Asia/Jakarta')::date AND a.status IN ('Menunggu','Dipanggil','Sedang Dilayani')) terdaftar
       FROM poli po WHERE po.puskesmas_id=$1 AND po.aktif=true ORDER BY po.nama`,
      [req.params.id]
    );
    facility.poli=poli.rows;
    res.json(facility);
  }catch(error){
    res.status(503).json({error:'Database belum siap'});
  }
});

app.get('/api/hospitals',async(req,res)=>{
  try{
    const {rows}=await pool.query('SELECT * FROM rumah_sakit ORDER BY nama');
    res.json(rows);
  }catch(error){
    res.status(503).json({error:'Database belum siap'});
  }
});

function normalizePhone(value=''){
  return String(value).trim().replace(/[\s-]/g,'');
}
function isValidPhone(value=''){
  const phone=normalizePhone(value);
  return /^(\+62|62|0)8[0-9]{7,12}$/.test(phone);
}
function jakartaToday(){
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
function maskNik(value=''){
  const nik=String(value||'').replace(/\D/g,'');
  if(nik.length!==16) return '****************';
  return nik.slice(0,4)+'********'+nik.slice(-4);
}

let queueCounterReady;
async function ensureQueueCounter(){
  if(queueCounterReady) return queueCounterReady;
  queueCounterReady = (async()=>{
    await pool.query("alter table public.antrean add column if not exists nama_pasien varchar(120)");
    await pool.query(`update public.antrean a set nama_pasien = u.nama
      from public.users u
      where a.user_id = u.id and (a.nama_pasien is null or btrim(a.nama_pasien) = '')`);
    await pool.query(`create table if not exists public.antrean_counter (
      puskesmas_id bigint not null references public.puskesmas(id) on delete cascade,
      poli_id bigint not null references public.poli(id) on delete cascade,
      tanggal date not null,
      last_nomor int not null default 0 check (last_nomor >= 0),
      primary key (puskesmas_id, poli_id, tanggal)
    )`);
    await pool.query(`insert into public.antrean_counter(puskesmas_id,poli_id,tanggal,last_nomor)
      select puskesmas_id,poli_id,tanggal,max(nomor)
      from public.antrean
      group by puskesmas_id,poli_id,tanggal
      on conflict (puskesmas_id,poli_id,tanggal)
      do update set last_nomor = greatest(public.antrean_counter.last_nomor, excluded.last_nomor)`);
  })().catch(err=>{ queueCounterReady=null; throw err; });
  return queueCounterReady;
}

app.post('/api/queues',auth,async(req,res)=>{
  try{
    if(req.user?.role!=='pasien') return res.status(403).json({error:'Hanya akun pasien yang dapat mengambil antrean.'});
    const {puskesmas_id,poli_id,tanggal,nama_lengkap,nik,no_hp}=req.body;
    const nama=String(nama_lengkap||'').trim();
    const nikClean=String(nik||'').trim();
    const phone=normalizePhone(no_hp||'');
    const errors={};
    if(!nama) errors.nama_lengkap='Nama lengkap wajib diisi.';
    if(!nikClean) errors.nik='NIK wajib diisi.';
    else if(!/^\d{16}$/.test(nikClean)) errors.nik='NIK harus terdiri dari 16 digit angka.';
    if(!phone) errors.no_hp='Nomor HP wajib diisi.';
    else if(!isValidPhone(phone)) errors.no_hp='Nomor HP tidak valid. Gunakan nomor HP Indonesia yang aktif.';
    if(!/^\d{4}-\d{2}-\d{2}$/.test(tanggal||'')||tanggal<jakartaToday())
      errors.tanggal='Tanggal kunjungan tidak valid.';
    if(Object.keys(errors).length) return res.status(400).json({error:'Periksa kembali data pasien.',errors});

    await ensureQueueCounter();
    const queue=await withTransaction(async client=>{
      const target=await client.query('SELECT id,puskesmas_id FROM poli WHERE id=$1 AND aktif=true FOR UPDATE',[poli_id]);
      const poli=target.rows[0];
      if(!poli||String(poli.puskesmas_id)!==String(puskesmas_id))
        throw Object.assign(new Error('Poli tidak valid'),{status:400});
      const duplicate=await client.query(
        "SELECT id FROM antrean WHERE user_id=$1 AND poli_id=$2 AND tanggal=$3 AND status<>'Dibatalkan'",
        [req.user.id,poli_id,tanggal]
      );
      if(duplicate.rows.length)
        throw Object.assign(new Error('Anda sudah memiliki antrean untuk poli dan tanggal tersebut'),{status:409});
      const quota=await client.query(
        "SELECT COALESCE((SELECT kuota FROM jadwal_poli WHERE poli_id=$1 AND hari=EXTRACT(DOW FROM $2::date)::int LIMIT 1),30)::int kuota",
        [poli_id,tanggal]
      );
      const count=await client.query(
        "SELECT COUNT(*)::int total FROM antrean WHERE poli_id=$1 AND tanggal=$2 AND status<>'Dibatalkan'",
        [poli_id,tanggal]
      );
      if(count.rows[0].total>=quota.rows[0].kuota)
        throw Object.assign(new Error('Kuota antrean hari tersebut telah penuh'),{status:409});

      await client.query('UPDATE users SET nama=$1, nik=$2, no_hp=$3 WHERE id=$4',[nama,nikClean,phone,req.user.id]);

      // Kunci counter per (puskesmas, poli, tanggal) agar pemesanan bersamaan tidak dapat nomor sama.
      const pid=poli.puskesmas_id; const qid=poli.id;
      await client.query(
        'INSERT INTO antrean_counter(puskesmas_id,poli_id,tanggal,last_nomor) VALUES($1,$2,$3,0) ON CONFLICT (puskesmas_id,poli_id,tanggal) DO NOTHING',
        [pid,qid,tanggal]
      );
      const counter=await client.query(
        'SELECT last_nomor FROM antrean_counter WHERE puskesmas_id=$1 AND poli_id=$2 AND tanggal=$3 FOR UPDATE',
        [pid,qid,tanggal]
      );
      // Sumber nomor: terbesar antara counter dan nomor maksimum yang sudah pernah diterbitkan
      // pada kombinasi Puskesmas+poli+tanggal yang sama (termasuk antrean dibatalkan).
      const maxRow=await client.query(
        'SELECT COALESCE(MAX(nomor),0)::int mx FROM antrean WHERE puskesmas_id=$1 AND poli_id=$2 AND tanggal=$3',
        [pid,qid,tanggal]
      );
      let nomor=Math.max(Number(counter.rows[0]?.last_nomor||0), Number(maxRow.rows[0]?.mx||0)) + 1;

      // Jangan pakai ulang nomor yang sudah pernah diterbitkan (termasuk yang dibatalkan).
      const used=await client.query(
        'SELECT nomor FROM antrean WHERE puskesmas_id=$1 AND poli_id=$2 AND tanggal=$3 AND nomor>=$4 ORDER BY nomor FOR UPDATE',
        [pid,qid,tanggal,nomor]
      );
      const usedSet=new Set(used.rows.map(r=>Number(r.nomor)));
      while(usedSet.has(nomor)) nomor++;

      const inserted=await client.query(
        'INSERT INTO antrean(user_id,puskesmas_id,poli_id,tanggal,nomor,nama_pasien) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',
        [req.user.id,pid,qid,tanggal,nomor,nama]
      );
      await client.query(
        'UPDATE antrean_counter SET last_nomor=$4 WHERE puskesmas_id=$1 AND poli_id=$2 AND tanggal=$3',
        [pid,qid,tanggal,nomor]
      );

      const schedule=await client.query(
        "SELECT jam_mulai::text as jam_mulai FROM jadwal_poli WHERE poli_id=$1 AND hari=EXTRACT(DOW FROM $2::date)::int ORDER BY id LIMIT 1",
        [qid,tanggal]
      );
      const durasiRaw=Number((await client.query('SELECT durasi_menit FROM poli WHERE id=$1',[qid])).rows[0]?.durasi_menit);
      const hasDurasi=Number.isFinite(durasiRaw)&&durasiRaw>0;
      const diDepan=(await client.query(
        "SELECT COUNT(*)::int c FROM antrean WHERE puskesmas_id=$1 AND poli_id=$2 AND tanggal=$3 AND nomor<$4 AND status IN ('Menunggu','Dipanggil','Sedang Dilayani')",
        [pid,qid,tanggal,nomor]
      )).rows[0].c;
      const jamMulai=(schedule.rows[0]?.jam_mulai||'08:00:00').slice(0,5);
      const addMinutes=(hhmm,min)=>{ const [h,m]=String(hhmm).split(':').map(Number); const base=(Number(h)||0)*60+(Number(m)||0)+Math.max(0,Number(min)||0); return String(Math.floor(base/60)%24).padStart(2,'0')+'.'+String(base%60).padStart(2,'0'); };
      const perkiraanJam=hasDurasi?addMinutes(jamMulai,diDepan*durasiRaw):null;

      return {id:inserted.rows[0].id,nomor,tanggal,status:'Menunggu',nama_pasien:nama,nik_masked:maskNik(nikClean),jam_mulai:jamMulai,durasi_menit:hasDurasi?durasiRaw:null,di_depan:diDepan,perkiraan_jam:perkiraanJam};
    });
    res.status(201).json(queue);
  }catch(error){
    res.status(error.status||500).json({error:error.code==='23505'?'Kuota baru saja diambil pasien lain':error.message,errors:error.errors});
  }
});

app.post('/api/queues/:id/cancel',auth,async(req,res)=>{
  try{
    const result=await pool.query(
      "UPDATE antrean SET status='Dibatalkan' WHERE id=$1 AND user_id=$2 AND status='Menunggu'",
      [req.params.id,req.user.id]
    );
    if(!result.rowCount)return res.status(409).json({error:'Antrean hanya dapat dibatalkan sebelum dipanggil'});
    res.json({ok:true});
  }catch(error){
    res.status(503).json({error:'Antrean gagal dibatalkan'});
  }
});

app.get('/api/queues/mine',auth,async(req,res)=>{
  try{
    const {rows}=await pool.query(
      `SELECT a.*,
        to_char(a.tanggal,'YYYY-MM-DD') as tanggal,
        p.nama puskesmas,po.nama poli,
        COALESCE(j.jam_mulai::text,'08:00:00') as jam_mulai,
        (SELECT COUNT(*)::int FROM antrean x WHERE x.poli_id=a.poli_id AND x.tanggal=a.tanggal AND x.nomor<a.nomor AND x.status IN ('Menunggu','Dipanggil','Sedang Dilayani')) di_depan,
        po.durasi_menit
       FROM antrean a
       JOIN puskesmas p ON p.id=a.puskesmas_id
       JOIN poli po ON po.id=a.poli_id
       LEFT JOIN LATERAL (
         SELECT jp.jam_mulai FROM jadwal_poli jp
         WHERE jp.poli_id=a.poli_id AND jp.hari=EXTRACT(DOW FROM a.tanggal)::int
         ORDER BY jp.id LIMIT 1
       ) j ON true
       WHERE a.user_id=$1 ORDER BY a.tanggal DESC, a.nomor DESC, a.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  }catch(error){
    res.status(503).json({error:'Database belum siap'});
  }
});

app.get('/api/queues/today',auth,role('admin','superadmin'),async(req,res)=>{
  try{
    if(req.user.role==='admin' && !req.user.puskesmas_id){
      return res.status(409).json({error:'Akun admin belum ditautkan ke puskesmas. Hubungi superadmin untuk mengatur puskesmas_id akun ini.'});
    }
    // ?date=today|upcoming|all|YYYY-MM-DD  ?puskesmas_id=ID (superadmin only)
    const rawDate=String(req.query.date||'upcoming').trim().toLowerCase();
    const todayJakarta="(now() AT TIME ZONE 'Asia/Jakarta')::date";
    let dateFilter=`a.tanggal>=${todayJakarta}`;
    const args=[req.user.role, req.user.puskesmas_id||0];
    if(rawDate==='today' || rawDate==='hari-ini'){
      dateFilter=`a.tanggal=${todayJakarta}`;
    } else if(rawDate==='all' || rawDate==='semua'){
      dateFilter='1=1';
    } else if(rawDate==='upcoming' || rawDate==='mendatang' || rawDate===''){
      dateFilter=`a.tanggal>=${todayJakarta}`;
    } else if(/^\d{4}-\d{2}-\d{2}$/.test(rawDate)){
      args.push(rawDate);
      dateFilter=`a.tanggal=${args.length}::date`;
    } else {
      return res.status(400).json({error:'Parameter tanggal tidak valid.'});
    }

    const requestedPuskesmas=String(req.query.puskesmas_id||'').trim();
    let puskesmasFilter='';
    if(requestedPuskesmas && requestedPuskesmas!=='all'){
      const pid=Number(requestedPuskesmas);
      if(!Number.isInteger(pid) || pid<=0) return res.status(400).json({error:'Parameter puskesmas tidak valid.'});
      if(req.user.role==='admin' && pid !== Number(req.user.puskesmas_id||0)){
        return res.status(403).json({error:'Akses puskesmas tidak diizinkan.'});
      }
      args.push(pid);
      puskesmasFilter=` AND a.puskesmas_id=$${args.length}`;
    }

    const {rows}=await pool.query(
      `SELECT a.id,a.user_id,a.puskesmas_id,a.poli_id,to_char(a.tanggal,'YYYY-MM-DD') as tanggal,a.nomor,a.status,a.created_at,
              COALESCE(NULLIF(btrim(a.nama_pasien),''), NULLIF(btrim(u.nama),''), 'Pasien (data belum lengkap)') as pasien,
              a.nama_pasien as nama_pasien_tersimpan,
              u.nama as nama_profil,
              po.nama poli,p.nama puskesmas
       FROM antrean a
       LEFT JOIN users u ON u.id=a.user_id
       JOIN poli po ON po.id=a.poli_id
       JOIN puskesmas p ON p.id=a.puskesmas_id
       WHERE ${dateFilter} AND ($1='superadmin' OR p.id=$2)${puskesmasFilter}
       ORDER BY a.tanggal DESC,a.puskesmas_id,a.poli_id,a.nomor`,
      args
    );
    res.json(rows);
  }catch(error){
    console.error('GET /api/queues/today gagal:', error.message);
    res.status(503).json({error:'Gagal memuat antrean dari server. Coba muat ulang.'});
  }
});

app.patch('/api/queues/:id/status',auth,role('admin','superadmin'),async(req,res)=>{
  const allowed=['Dipanggil','Sedang Dilayani','Selesai','Dilewati'];
  if(!allowed.includes(req.body.status))return res.status(400).json({error:'Status tidak valid'});
  try{
    await withTransaction(async client=>{
      const target=(await client.query('SELECT * FROM antrean WHERE id=$1 FOR UPDATE',[req.params.id])).rows[0];
      if(!target||req.user.role==='admin'&&Number(target.puskesmas_id)!==Number(req.user.puskesmas_id))
        throw Object.assign(new Error('Antrean tidak ditemukan dalam kewenangan Anda'),{status:404});
      const next={Menunggu:['Dipanggil','Dilewati'],Dipanggil:['Sedang Dilayani','Dilewati'],'Sedang Dilayani':['Selesai']};
      if(!next[target.status]?.includes(req.body.status))
        throw Object.assign(new Error('Perubahan status tidak sesuai urutan layanan'),{status:409});
      if(req.body.status==='Dipanggil'){
        const waiting=await client.query(
          "SELECT id FROM antrean WHERE poli_id=$1 AND tanggal=$2 AND status='Menunggu' ORDER BY nomor FOR UPDATE",
          [target.poli_id,target.tanggal]
        );
        const queue=new structures.Queue(waiting.rows);
        const first=queue.dequeue();
        if(!first||Number(first.id)!==Number(target.id))
          throw Object.assign(new Error('Pasien berikutnya harus mengikuti urutan FIFO antrean'),{status:409});
      }
      await client.query('UPDATE antrean SET status=$1 WHERE id=$2',[req.body.status,target.id]);
    });
    res.json({ok:true});
  }catch(error){
    res.status(error.status||503).json({error:error.message});
  }
});

app.get('/api/dashboard',auth,role('admin','superadmin'),async(req,res)=>{
  try{
    const isAdmin=req.user.role==='admin';
    if(isAdmin && !req.user.puskesmas_id){
      return res.status(409).json({error:'Akun admin belum ditautkan ke puskesmas. Hubungi superadmin untuk mengatur puskesmas_id akun ini.'});
    }
    const scope=isAdmin?' AND p.id=$1':'';
    const args=isAdmin?[req.user.puskesmas_id]:[];
    const {rows}=await pool.query(
      `SELECT COUNT(DISTINCT p.id)::int fasilitas,
        (SELECT COUNT(DISTINCT u.id)::int FROM users u WHERE u.role='pasien' ${isAdmin?"AND EXISTS(SELECT 1 FROM antrean ax WHERE ax.user_id=u.id AND ax.puskesmas_id=$1)":""}) pasien,
        (COUNT(DISTINCT an.id) FILTER (WHERE an.tanggal=(now() AT TIME ZONE 'Asia/Jakarta')::date))::int antrean_hari_ini,
        (COUNT(DISTINCT an.id) FILTER (WHERE an.tanggal=(now() AT TIME ZONE 'Asia/Jakarta')::date AND an.status='Selesai'))::int selesai,
        (COUNT(DISTINCT an.id) FILTER (WHERE an.tanggal=(now() AT TIME ZONE 'Asia/Jakarta')::date AND an.status='Menunggu'))::int menunggu,
        COUNT(DISTINCT an.id)::int total_antrean
       FROM puskesmas p LEFT JOIN antrean an ON an.puskesmas_id=p.id
       WHERE 1=1${scope}`,
      args
    );
    res.json(rows[0]);
  }catch(error){
    console.error('GET /api/dashboard gagal:', error.message);
    res.status(503).json({error:'Gagal memuat ringkasan dashboard dari server.'});
  }
});

app.get('/api/admin/facilities',auth,role('admin','superadmin'),async(req,res)=>{
  try{
    const isAdmin=req.user.role==='admin';
    if(isAdmin && !req.user.puskesmas_id){
      return res.status(409).json({error:'Akun admin belum ditautkan ke puskesmas. Hubungi superadmin untuk mengatur puskesmas_id akun ini.'});
    }
    const scope=isAdmin?' WHERE p.id=$1':'';
    const args=isAdmin?[req.user.puskesmas_id]:[];
    const {rows}=await pool.query(
      `SELECT p.*,COUNT(DISTINCT po.id)::int layanan
       FROM puskesmas p LEFT JOIN poli po ON po.puskesmas_id=p.id AND po.aktif=true
       ${scope} GROUP BY p.id ORDER BY p.nama`,
      args
    );
    res.json(rows);
  }catch(error){
    res.status(503).json({error:'Database belum siap'});
  }
});

app.get('/api/admin/patients',auth,role('admin','superadmin'),async(req,res)=>{
  try{
    const isAdmin=req.user.role==='admin';
    if(isAdmin && !req.user.puskesmas_id){
      return res.status(409).json({error:'Akun admin belum ditautkan ke puskesmas. Hubungi superadmin untuk mengatur puskesmas_id akun ini.'});
    }
    if(isAdmin){
      const fac=await pool.query('SELECT id FROM puskesmas WHERE id=$1',[req.user.puskesmas_id]);
      if(!fac.rows[0]) return res.status(409).json({error:'Puskesmas penugasan admin tidak ditemukan. Periksa relasi puskesmas_id akun admin.'});
    }
    // Superadmin: semua pasien. Admin: pasien yang memiliki antrean pada puskesmas yang dikelola.
    const scope=isAdmin?"AND EXISTS(SELECT 1 FROM antrean ax WHERE ax.user_id=u.id AND ax.puskesmas_id=$1)":"";
    const args=isAdmin?[req.user.puskesmas_id]:[];
    const {rows}=await pool.query(
      `SELECT u.id,u.nama,u.email,u.nik,u.no_hp,
              to_char(u.created_at AT TIME ZONE 'Asia/Jakarta','YYYY-MM-DD HH24:MI') as terdaftar,
              COUNT(a.id)::int as jumlah_antrean,
              COALESCE(json_agg(json_build_object(
                'id',a.id,'nomor',a.nomor,'status',a.status,'poli',po.nama,'puskesmas',p.nama,
                'puskesmas_id',a.puskesmas_id,'tanggal',to_char(a.tanggal,'YYYY-MM-DD'),
                'nama_pasien', COALESCE(NULLIF(btrim(a.nama_pasien),''), NULLIF(btrim(u.nama),''), 'Pasien (data belum lengkap)')
              ) ORDER BY a.tanggal DESC, a.nomor DESC) FILTER (WHERE a.id IS NOT NULL), '[]'::json) as antrean
       FROM users u
       LEFT JOIN antrean a ON a.user_id=u.id ${isAdmin?'AND a.puskesmas_id=$1':''}
       LEFT JOIN poli po ON po.id=a.poli_id
       LEFT JOIN puskesmas p ON p.id=a.puskesmas_id
       WHERE u.role='pasien' ${scope}
       GROUP BY u.id
       ORDER BY MAX(a.created_at) DESC NULLS LAST, u.created_at DESC, u.id DESC
       LIMIT 300`,
      args
    );
    res.json(rows.map(r=>({
      id:r.id,
      nama:r.nama,
      email:r.email,
      no_hp:r.no_hp,
      nik_masked:maskNik(r.nik),
      terdaftar:r.terdaftar,
      jumlah_antrean:r.jumlah_antrean,
      antrean:Array.isArray(r.antrean)?r.antrean:[]
    })));
  }catch(error){
    console.error('GET /api/admin/patients gagal:', error.message);
    res.status(503).json({error:'Gagal memuat data pasien dari server.'});
  }
});

app.post('/api/admin/facilities/:id/quota',auth,role('admin','superadmin'),async(req,res)=>{
  const quota=Number(req.body.kuota);
  if(!Number.isInteger(quota)||quota<1||quota>500)
    return res.status(400).json({error:'Kuota harus antara 1 dan 500'});
  try{
    await withTransaction(async client=>{
      const facility=(await client.query('SELECT * FROM puskesmas WHERE id=$1 FOR UPDATE',[req.params.id])).rows[0];
      if(!facility||req.user.role==='admin'&&Number(facility.id)!==Number(req.user.puskesmas_id))
        throw Object.assign(new Error('Fasilitas tidak ditemukan dalam kewenangan Anda'),{status:404});
      const poliId=req.body.poli_id||null;
      const poli=(await client.query(
        'SELECT id FROM poli WHERE puskesmas_id=$1 AND ($2::bigint IS NULL OR id=$2::bigint) ORDER BY id LIMIT 1',
        [facility.id,poliId]
      )).rows[0];
      if(!poli)throw new Error('Poli belum tersedia');
      const existing=await client.query(
        "SELECT id,kuota FROM jadwal_poli WHERE poli_id=$1 AND hari=EXTRACT(DOW FROM (now() AT TIME ZONE 'Asia/Jakarta')::date)::int LIMIT 1 FOR UPDATE",
        [poli.id]
      );
      const before=existing.rows[0]||null;
      let after;
      if(before){
        after=(await client.query('UPDATE jadwal_poli SET kuota=$1 WHERE id=$2 RETURNING *',[quota,before.id])).rows[0];
      }else{
        after=(await client.query(
          "INSERT INTO jadwal_poli(poli_id,hari,jam_mulai,jam_selesai,kuota) VALUES($1,EXTRACT(DOW FROM (now() AT TIME ZONE 'Asia/Jakarta')::date)::int,'08:00','12:00',$2) RETURNING *",
          [poli.id,quota]
        )).rows[0];
      }
      await client.query(
        'INSERT INTO aktivitas_admin(admin_id,entitas,entitas_id,aksi,sebelum,sesudah) VALUES($1,$2,$3,$4,$5,$6)',
        [req.user.id,'jadwal_poli',poli.id,'ubah_kuota',before?JSON.stringify(before):null,JSON.stringify(after)]
      );
    });
    res.json({ok:true,kuota,undoTersedia:true});
  }catch(error){
    res.status(error.status||400).json({error:error.message});
  }
});

app.post('/api/admin/undo',auth,role('admin','superadmin'),async(req,res)=>{
  try{
    await withTransaction(async client=>{
      const activities=await client.query(
        "SELECT * FROM aktivitas_admin WHERE admin_id=$1 AND aksi='ubah_kuota' ORDER BY id DESC LIMIT 100 FOR UPDATE",
        [req.user.id]
      );
      const undoStack=new structures.Stack(100);
      [...activities.rows].reverse().forEach(activity=>undoStack.push(activity));
      const activity=undoStack.pop();
      if(!activity)throw Object.assign(new Error('Tidak ada perubahan kuota yang dapat dibatalkan'),{status:404});
      const parseSnapshot=value=>typeof value==='string'?JSON.parse(value):value;
      const before=parseSnapshot(activity.sebelum);
      const after=parseSnapshot(activity.sesudah);
      const current=await client.query('SELECT kuota FROM jadwal_poli WHERE id=$1 FOR UPDATE',[after.id]);
      if(!current.rows[0]||Number(current.rows[0].kuota)!==Number(after.kuota))
        throw Object.assign(new Error('Data telah berubah sejak aksi terakhir; undo dibatalkan demi keamanan'),{status:409});
      if(before)await client.query('UPDATE jadwal_poli SET kuota=$1 WHERE id=$2',[before.kuota,after.id]);
      else await client.query('DELETE FROM jadwal_poli WHERE id=$1',[after.id]);
      await client.query("UPDATE aktivitas_admin SET aksi='undo_ubah_kuota' WHERE id=$1",[activity.id]);
    });
    res.json({ok:true});
  }catch(error){
    res.status(error.status||500).json({error:error.message});
  }
});

app.get('/api/routes',async(req,res)=>{
  try{
    const from=(await pool.query('SELECT latitude,longitude FROM puskesmas WHERE id=$1',[req.query.facility])).rows[0];
    const to=(await pool.query('SELECT latitude,longitude FROM rumah_sakit WHERE id=$1',[req.query.hospital])).rows[0];
    if(!from||!to)return res.status(404).json({error:'Lokasi fasilitas tidak ditemukan'});
    if(from.latitude===null||to.latitude===null)
      return res.status(400).json({error:'Koordinat fasilitas tujuan belum tersedia'});
    const url=`https://router.project-osrm.org/route/v1/driving/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?alternatives=true&overview=full&geometries=geojson`;
    const response=await fetch(url);
    const data=await response.json();
    if(!response.ok||data.code!=='Ok'||!data.routes?.length)
      return res.status(502).json({error:'Layanan rute sedang tidak tersedia'});
    const graph=new structures.Graph();
    graph.addVertex('asal');
    graph.addVertex('tujuan');
    data.routes.forEach((route,index)=>{
      const alternative=`rute-${index}`;
      graph.addEdge('asal',alternative,route.distance/2);
      graph.addEdge(alternative,'tujuan',route.distance/2);
    });
    const shortest=graph.dijkstra('asal','tujuan');
    const selected=data.routes[Number(shortest.path[1].slice(5))]||data.routes[0];
    res.json({geometry:selected.geometry,distance:selected.distance,duration:selected.duration,alternatives:data.routes.length});
  }catch(error){
    res.status(502).json({error:'Tidak dapat menghubungi layanan rute saat ini'});
  }
});

app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));

const port=process.env.PORT||3000;
if(!supabaseUrl||!supabaseAnonKey)console.warn('SUPABASE_URL/SUPABASE_ANON_KEY belum diatur. Login dan registrasi belum aktif.');
app.listen(port,()=>console.log(`SuroSehat berjalan di http://localhost:${port}`));
