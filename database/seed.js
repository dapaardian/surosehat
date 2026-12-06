require('dotenv').config();
const pool=require('../config/database');
const bcrypt=require('bcryptjs');
const districts=require('./districts');
const facilities=require('./puskesmas-surabaya');
const source='Nama dan kontak: Direktori UPTD Dinkes Surabaya; koordinat: Buku Data Dasar Puskesmas Jawa Timur 2019';

(async()=>{
  try{
    const hash=await bcrypt.hash('SuroSehat123!',10);
    for(const district of districts){
      await pool.query("INSERT INTO wilayah(nama,jenis) SELECT ?,'kecamatan' WHERE NOT EXISTS(SELECT 1 FROM wilayah WHERE nama=?)",[district,district]);
    }

    for(const facility of facilities){
      let rows=await pool.query('SELECT id FROM puskesmas WHERE nama=? LIMIT 1',[facility.nama]);
      let record=rows[0][0];
      if(!record){
        rows=await pool.query('SELECT id FROM puskesmas WHERE kecamatan=? AND is_simulated=TRUE ORDER BY id LIMIT 1',[facility.kecamatan]);
        record=rows[0][0];
      }
      if(record){
        await pool.query('UPDATE puskesmas SET nama=?,alamat=?,kecamatan=?,telepon=?,latitude=?,longitude=?,is_simulated=FALSE,sumber_data=? WHERE id=?',[facility.nama,facility.alamat,facility.kecamatan,facility.telepon,facility.latitude,facility.longitude,source,record.id]);
      }else{
        await pool.query('INSERT INTO puskesmas(nama,alamat,kecamatan,telepon,latitude,longitude,is_simulated,sumber_data) VALUES(?,?,?,?,?,?,FALSE,?)',[facility.nama,facility.alamat,facility.kecamatan,facility.telepon,facility.latitude,facility.longitude,source]);
      }

      const [[saved]]=await pool.query('SELECT id FROM puskesmas WHERE nama=? LIMIT 1',[facility.nama]);
      for(const poliName of ['Umum','Ibu dan Anak','Gigi']){
        await pool.query('INSERT INTO poli(puskesmas_id,nama,durasi_menit) SELECT ?,?,15 WHERE NOT EXISTS(SELECT 1 FROM poli WHERE puskesmas_id=? AND nama=?)',[saved.id,poliName,saved.id,poliName]);
        const [[poli]]=await pool.query('SELECT id FROM poli WHERE puskesmas_id=? AND nama=?',[saved.id,poliName]);
        await pool.query("INSERT INTO jadwal_poli(poli_id,hari,jam_mulai,jam_selesai,kuota) SELECT ?,?,'08:00','12:00',30 WHERE NOT EXISTS(SELECT 1 FROM jadwal_poli WHERE poli_id=? AND hari=?)",[poli.id,new Date().getDay(),poli.id,new Date().getDay()]);
      }
    }

    const hospitals=[
      ['RSUD Dr. Soetomo','Jl. Mayjen Prof. Dr. Moestopo No. 6, Surabaya',-7.266837,112.757272],
      ['RSUD Bhakti Dharma Husada','Jl. Kendung No. 115-117, Surabaya',-7.255668,112.636182],
      ['RSUD dr. Mohamad Soewandhie','Jl. Tambak Rejo No. 45-47, Surabaya',-7.245944,112.758083]
    ];
    for(const [name,address,latitude,longitude] of hospitals){
      await pool.query('INSERT INTO rumah_sakit(nama,alamat,latitude,longitude,is_simulated) SELECT ?,?,?,?,FALSE WHERE NOT EXISTS(SELECT 1 FROM rumah_sakit WHERE nama=?)',[name,address,latitude,longitude,name]);
      await pool.query('UPDATE rumah_sakit SET alamat=?,latitude=?,longitude=?,is_simulated=FALSE WHERE nama=?',[address,latitude,longitude,name]);
    }

    await pool.query("UPDATE users SET email=REPLACE(email,'@demo.surosehat.id','@akun.surosehat.local'),nama=CASE role_id WHEN 1 THEN 'Pasien SuroSehat' WHEN 2 THEN 'Administrator Puskesmas' ELSE 'Administrator Kota' END WHERE email LIKE '%@demo.surosehat.id'");
    const [[adminFacility]]=await pool.query("SELECT id FROM puskesmas WHERE nama='Puskesmas Benowo' LIMIT 1");
    const accounts=[
      ['pasien@akun.surosehat.local','Pasien SuroSehat',1,null],
      ['admin@akun.surosehat.local','Administrator Puskesmas',2,adminFacility.id],
      ['superadmin@akun.surosehat.local','Administrator Kota',3,null]
    ];
    for(const [email,name,roleId,facilityId] of accounts){
      await pool.query('INSERT INTO users(nama,email,password_hash,role_id,puskesmas_id) SELECT ?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM users WHERE email=?)',[name,email,hash,roleId,facilityId,email]);
    }
    await pool.query("UPDATE users SET puskesmas_id=? WHERE email='admin@akun.surosehat.local'",[adminFacility.id]);
    console.log(`Data Puskesmas (${facilities.length} entri) dan akun awal berhasil disiapkan.`);
    console.log('Kata sandi awal akun lokal: SuroSehat123!');
  }catch(error){console.error(error);process.exitCode=1;}
  finally{await pool.end();}
})();
