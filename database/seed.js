require('dotenv').config();
const {createClient}=require('@supabase/supabase-js');
const {pool}=require('../config/database');
const districts=require('./districts');
const facilities=require('./puskesmas-surabaya');
const source='Nama dan kontak: Direktori UPTD Dinkes Surabaya; koordinat: Buku Data Dasar Puskesmas Jawa Timur 2019';

async function seedAccounts(){
  const url=process.env.SUPABASE_URL;
  const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!serviceKey){
    console.warn('SUPABASE_SERVICE_ROLE_KEY belum diatur; pembuatan akun demo dilewati.');
    return;
  }
  const admin=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const facility=(await pool.query("SELECT id FROM puskesmas WHERE nama='Puskesmas Benowo' LIMIT 1")).rows[0];
  const accounts=[
    ['pasien@akun.surosehat.local','Pasien SuroSehat','pasien',null],
    ['admin@akun.surosehat.local','Administrator Puskesmas','admin',facility?facility.id:null],
    ['superadmin@akun.surosehat.local','Administrator Kota','superadmin',null]
  ];
  for(const [email,nama,role,puskesmasId] of accounts){
    const created=await admin.auth.admin.createUser({
      email,
      password:'SuroSehat123!',
      email_confirm:true,
      user_metadata:{nama}
    });
    let userId=created.data?.user?.id;
    if(created.error){
      const profile=await pool.query('SELECT id FROM users WHERE email=$1',[email]);
      userId=profile.rows[0]?.id;
      if(!userId){
        const listed=await admin.auth.admin.listUsers({page:1,perPage:1000});
        userId=listed.data?.users?.find(user=>user.email===email)?.id;
      }
      if(!userId)throw created.error;
      await admin.auth.admin.updateUserById(userId,{
        password:'SuroSehat123!',
        email_confirm:true,
        user_metadata:{nama}
      });
    }
    await pool.query(
      `INSERT INTO users(id,nama,email,role,puskesmas_id) VALUES($1,$2,$3,$4,$5)
       ON CONFLICT(id) DO UPDATE SET nama=EXCLUDED.nama,email=EXCLUDED.email,role=EXCLUDED.role,puskesmas_id=EXCLUDED.puskesmas_id`,
      [userId,nama,email,role,puskesmasId]
    );
  }
}

(async()=>{
  try{
    if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL belum diatur di .env');
    for(const district of districts){
      await pool.query(
        "INSERT INTO wilayah(nama,jenis) VALUES($1,'kecamatan') ON CONFLICT(nama,jenis) DO NOTHING",
        [district]
      );
    }

    for(const facility of facilities){
      let record=(await pool.query('SELECT id FROM puskesmas WHERE nama=$1 LIMIT 1',[facility.nama])).rows[0];
      if(!record){
        record=(await pool.query('SELECT id FROM puskesmas WHERE kecamatan=$1 AND is_simulated=true ORDER BY id LIMIT 1',[facility.kecamatan])).rows[0];
      }
      if(record){
        await pool.query(
          'UPDATE puskesmas SET nama=$1,alamat=$2,kecamatan=$3,telepon=$4,latitude=$5,longitude=$6,is_simulated=false,sumber_data=$7 WHERE id=$8',
          [facility.nama,facility.alamat,facility.kecamatan,facility.telepon,facility.latitude,facility.longitude,source,record.id]
        );
      }else{
        await pool.query(
          'INSERT INTO puskesmas(nama,alamat,kecamatan,telepon,latitude,longitude,is_simulated,sumber_data) VALUES($1,$2,$3,$4,$5,$6,false,$7)',
          [facility.nama,facility.alamat,facility.kecamatan,facility.telepon,facility.latitude,facility.longitude,source]
        );
      }

      const saved=(await pool.query('SELECT id FROM puskesmas WHERE nama=$1 LIMIT 1',[facility.nama])).rows[0];
      for(const poliName of ['Umum','Ibu dan Anak','Gigi']){
        await pool.query(
          'INSERT INTO poli(puskesmas_id,nama,durasi_menit) VALUES($1,$2,15) ON CONFLICT(puskesmas_id,nama) DO NOTHING',
          [saved.id,poliName]
        );
        const poli=(await pool.query('SELECT id FROM poli WHERE puskesmas_id=$1 AND nama=$2',[saved.id,poliName])).rows[0];
        await pool.query(
          "INSERT INTO jadwal_poli(poli_id,hari,jam_mulai,jam_selesai,kuota) VALUES($1,EXTRACT(DOW FROM CURRENT_DATE)::int,'08:00','12:00',30) ON CONFLICT(poli_id,hari) DO UPDATE SET jam_mulai='08:00'",
          [poli.id]
        );
      }
    }

    const hospitals=[
      ['RSUD Dr. Soetomo','Jl. Mayjen Prof. Dr. Moestopo No. 6, Surabaya',-7.266837,112.757272],
      ['RSUD Bhakti Dharma Husada','Jl. Kendung No. 115-117, Surabaya',-7.255668,112.636182],
      ['RSUD dr. Mohamad Soewandhie','Jl. Tambak Rejo No. 45-47, Surabaya',-7.245944,112.758083]
    ];
    for(const [name,address,latitude,longitude] of hospitals){
      const existing=(await pool.query('SELECT id FROM rumah_sakit WHERE nama=$1 LIMIT 1',[name])).rows[0];
      if(existing){
        await pool.query('UPDATE rumah_sakit SET alamat=$1,latitude=$2,longitude=$3,is_simulated=false WHERE id=$4',[address,latitude,longitude,existing.id]);
      }else{
        await pool.query('INSERT INTO rumah_sakit(nama,alamat,latitude,longitude,is_simulated) VALUES($1,$2,$3,$4,false)',[name,address,latitude,longitude]);
      }
    }

    await seedAccounts();
    console.log(`Data Puskesmas (${facilities.length} entri) dan akun awal berhasil disiapkan.`);
    console.log('Kata sandi awal akun demo: SuroSehat123!');
  }catch(error){
    console.error(error);
    process.exitCode=1;
  }finally{
    await pool.end();
  }
})();
