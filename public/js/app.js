const $=s=>document.querySelector(s);
let facilities=[],hospitals=[],map,markers=[],markerById=new Map(),routeLayer=null,user=null;
let supabaseClient=null,session=null,configPromise=null,appReady=false;

async function loadSupabaseConfig(){
  if(!configPromise){
    configPromise=(async()=>{
      const response=await fetch('/api/config');
      const config=await response.json().catch(()=>({}));
      if(!response.ok||!config.supabaseUrl||!config.supabaseAnonKey)throw new Error('Supabase belum dikonfigurasi pada server. Atur .env lalu mulai ulang aplikasi.');
      if(!window.supabase?.createClient)throw new Error('Pustaka Supabase gagal dimuat. Periksa koneksi internet.');
      supabaseClient=window.supabase.createClient(config.supabaseUrl,config.supabaseAnonKey);
      return supabaseClient;
    })();
  }
  return configPromise;
}
async function currentToken(){
  if(!supabaseClient)return null;
  const {data}=await supabaseClient.auth.getSession();
  session=data.session||null;
  return session?.access_token||null;
}
async function api(url,options={}){
  const token=await currentToken();
  const headers={'Content-Type':'application/json',...(options.headers||{})};
  if(token)headers.Authorization=`Bearer ${token}`;
  const response=await fetch(url,{...options,headers});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){
    const err=new Error(data.error||'Permintaan gagal');
    if(data.errors) err.errors=data.errors;
    throw err;
  }
  return data;
}
function authMessage(error){
  const messages={
    'Invalid login credentials':'Email atau kata sandi salah.',
    'Email not confirmed':'Email belum dikonfirmasi. Periksa kotak masuk Anda.',
    'User already registered':'Email sudah terdaftar.',
    'Password should be at least 6 characters':'Kata sandi minimal 6 karakter.',
    'Signups not allowed for this instance':'Pendaftaran akun sedang dinonaktifkan.'
  };
  return messages[error.message]||error.message;
}
function esc(value=''){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function toast(message){const node=$('#toast');node.textContent=message;node.classList.add('show');setTimeout(()=>node.classList.remove('show'),3200);}
function openModal(id){$('#'+id).classList.add('open');}
function closeModal(id){ if(id==='bookingModal') resetBookingForm(); $('#'+id).classList.remove('open'); }
function jakartaDate(date=new Date()){
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
function localDate(date=new Date()){return jakartaDate(date);}
function formatTanggalID(dateStr){
  const raw=String(dateStr||'').slice(0,10);
  const parts=raw.split('-').map(Number);
  if(parts.length!==3 || parts.some(n=>!Number.isFinite(n))) return raw || '-';
  const [y,m,d]=parts;
  return new Date(Date.UTC(y,m-1,d)).toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta',day:'numeric',month:'long',year:'numeric'});
}
function addMinutesToClock(startHHMM,totalMinutes){
  const raw=String(startHHMM||'08:00').trim();
  const m=raw.match(/^(\d{1,2}):(\d{2})/);
  const hh=m?Number(m[1]):8;
  const mm=m?Number(m[2]):0;
  const base=(Number.isFinite(hh)?hh:8)*60+(Number.isFinite(mm)?mm:0)+Math.max(0,Number(totalMinutes)||0);
  const outH=String(Math.floor(base/60)%24).padStart(2,'0');
  const outM=String(base%60).padStart(2,'0');
  return outH+'.'+outM;
}
function setError(formId,message){const node=$('#'+formId);if(node)node.textContent=message||'';}

function showAuthPage(page='login'){
  const login=page==='register'?'register':'login';
  document.body.classList.add('auth-mode');
  document.body.classList.toggle('register-mode',login==='register');
  document.body.classList.remove('signed-in','role-admin');
  $('#authShell').classList.remove('hidden');
  $('#appShell').classList.add('hidden');
  $('#loginPage').classList.toggle('hidden',login!=='login');
  $('#registerPage').classList.toggle('hidden',login!=='register');
  $('#mainNav').classList.add('hidden');
  $('#mobileMenu').classList.add('hidden');
  $('#userActions').innerHTML=login==='login'
    ?`<span class="auth-top-note">Belum punya akun?</span><button class="btn btn-secondary btn-sm" onclick="showAuthPage('register')">Daftar</button>`
    :`<span class="auth-top-note">Sudah punya akun?</span><button class="btn btn-secondary btn-sm" onclick="showAuthPage('login')">Masuk</button>`;
  $('#brandLink').setAttribute('href','#masuk');
  setError('loginError','');setError('registerError','');
  if(location.hash!==(login==='register'?'#daftar':'#masuk'))history.replaceState(null,'',login==='register'?'#daftar':'#masuk');
  window.scrollTo({top:0,behavior:'instant'});
}
function showApp(){
  document.body.classList.remove('auth-mode','register-mode');
  document.body.classList.add('signed-in');
  $('#authShell').classList.add('hidden');
  $('#appShell').classList.remove('hidden');
  $('#mainNav').classList.remove('hidden');
  $('#mobileMenu').classList.remove('hidden');
  $('#brandLink').setAttribute('href','#dashboard');
}

async function login(event){
  event.preventDefault();const form=event.currentTarget;setError('loginError','');
  const submit=form.querySelector('button[type="submit"]');submit.disabled=true;
  try{
    const client=await loadSupabaseConfig();
    const values=Object.fromEntries(new FormData(form));
    const {error}=await client.auth.signInWithPassword({email:String(values.email||'').trim().toLowerCase(),password:values.password||''});
    if(error)throw new Error(authMessage(error));
    form.reset();
    await init({afterAuth:true});
    toast('Anda berhasil masuk ke SuroSehat.');
  }catch(error){setError('loginError',error.message);}
  finally{submit.disabled=false;}
}
async function register(event){
  event.preventDefault();const form=event.currentTarget;setError('registerError','');
  const submit=form.querySelector('button[type="submit"]');submit.disabled=true;
  try{
    const client=await loadSupabaseConfig();
    const {nama,email,password}=Object.fromEntries(new FormData(form));
    if(!nama?.trim()||!/^\S+@\S+\.\S+$/.test(email||'')||(password||'').length<8)throw new Error('Nama, email valid, dan kata sandi minimal 8 karakter wajib diisi.');
    const {data,error}=await client.auth.signUp({email:String(email||'').trim().toLowerCase(),password,options:{data:{nama:nama.trim()}}});
    if(error)throw new Error(authMessage(error));
    if(data.user&&Array.isArray(data.user.identities)&&data.user.identities.length===0)throw new Error('Email sudah terdaftar.');
    if(!data.session){
      form.reset();
      showAuthPage('login');
      setError('loginError','Akun dibuat. Periksa email Anda untuk konfirmasi sebelum masuk.');
      toast('Akun berhasil dibuat.');
      return;
    }
    form.reset();
    await init({afterAuth:true});
    toast('Akun pasien berhasil dibuat.');
  }catch(error){setError('registerError',error.message);}
  finally{submit.disabled=false;}
}
async function logout(){
  try{
    if(supabaseClient)await supabaseClient.auth.signOut();
  }catch(error){console.warn(error.message);}
  user=null;session=null;appReady=false;
  document.body.classList.remove('nav-open','signed-in','role-admin');
  showAuthPage('login');
  toast('Anda sudah keluar dari akun.');
}
function renderHeader(){
  const actions=$('#userActions');
  if(!user){showAuthPage(location.hash==='#daftar'?'register':'login');return;}
  const isAdmin=['admin','superadmin'].includes(user.role);
  showApp();
  document.body.classList.toggle('role-admin',isAdmin);
  actions.innerHTML=`<div class="user-chip"><span class="user-avatar" aria-hidden="true"><i class="bi ${isAdmin?'bi-shield-check':'bi-person'}"></i></span><span class="user-meta"><b>${esc(user.nama)}</b><span>${isAdmin?'Petugas puskesmas':'Pasien'}</span></span></div><button class="btn btn-quiet" onclick="logout()">Keluar</button>`;
  $('#dashboard').classList.remove('hidden');
  $('#admin').classList.toggle('hidden',!isAdmin);
  $('.patient-panel')?.classList.toggle('hidden',isAdmin);
  document.querySelectorAll('.patient-action').forEach(el=>el.classList.toggle('hidden',isAdmin));
  document.querySelectorAll('.admin-action').forEach(el=>el.classList.toggle('hidden',!isAdmin));
  document.querySelectorAll('.patient-only-nav').forEach(el=>el.classList.toggle('hidden',isAdmin));
  document.querySelectorAll('.admin-only-nav').forEach(el=>el.classList.toggle('hidden',!isAdmin));
  $('#facilities')?.classList.toggle('hidden',isAdmin);
  $('#map')?.classList.toggle('hidden',isAdmin);
  $('#services')?.classList.toggle('hidden',isAdmin);
  $('#workspaceRole').textContent=isAdmin?'Ruang petugas':'Ruang pasien';
  $('#workspaceTitle').textContent=isAdmin?'Ringkasan layanan':'Ringkasan';
  $('#workspaceSubtitle').textContent=isAdmin?'Pantau antrean, panggil pasien, dan kelola kuota poli hari ini.':'Antrean dan kunjungan Anda di Puskesmas Surabaya.';
  document.body.classList.remove('nav-open');
}

async function init(options={}){
  try{await loadSupabaseConfig();}catch(error){console.warn(error.message);}
  try{const me=await api('/api/me');user=me.user;}catch{user=null;}
  renderHeader();
  if(!user){
    appReady=false;
    return;
  }
  await loadFacilities();
  if(user.role==='pasien')await loadMine();
  if(['admin','superadmin'].includes(user.role))await loadAdmin();
  appReady=true;
  if(options.afterAuth){
    history.replaceState(null,'','#dashboard');
    window.scrollTo({top:0,behavior:'instant'});
  }
}

async function loadFacilities(){
  try{
    const directory=await api('/api/facilities');facilities=directory.facilities;
    $('#facilityCountInline').textContent=facilities.length;
    const districts=directory.districts;
    const selected=$('#districtFilter').value;
    $('#districtFilter').innerHTML='<option value="">Semua kecamatan</option>'+districts.map(row=>`<option value="${esc(row.nama)}">${esc(row.nama)} - ${row.jumlah}</option>`).join('');
    if(districts.some(row=>row.nama===selected))$('#districtFilter').value=selected;
    $('#routeFrom').innerHTML='<option value="">Pilih Puskesmas asal</option>'+facilities.map(f=>`<option value="${f.id}">${esc(f.nama)}</option>`).join('');
    renderFacilities();initMap();
    hospitals=await api('/api/hospitals');
    $('#routeTo').innerHTML='<option value="">Pilih rumah sakit tujuan</option>'+hospitals.map(h=>`<option value="${h.id}">${esc(h.nama)}</option>`).join('');
    addMarkers();
  }catch(error){console.warn(error);$('#facilityCards').innerHTML='<div class="loading">Direktori belum bisa dimuat. <button class="text-link" onclick="loadFacilities()">Coba lagi</button></div>';}
}
function renderFacilities(){
  const query=$('#searchInput').value.trim().toLowerCase(),district=$('#districtFilter').value,sort=$('#sortFilter').value;
  const list=facilities.filter(f=>(!query||`${f.nama} ${f.kecamatan} ${f.alamat} ${f.telepon||''}`.toLowerCase().includes(query))&&(!district||f.kecamatan===district));
  list.sort((a,b)=>sort==='district'?(a.kecamatan.localeCompare(b.kecamatan,'id')||a.nama.localeCompare(b.nama,'id')):a.nama.localeCompare(b.nama,'id'));
  $('#facilityCards').innerHTML=list.length?list.map(f=>`<article class="facility-row"><div class="facility-info"><h3><button class="facility-link" onclick="showDetail(${f.id})">${esc(f.nama)}</button></h3><p>${esc(f.alamat)}, ${esc(f.kecamatan)}${f.telepon?` <span class="facility-phone">· ${esc(f.telepon)}</span>`:''}</p></div><div class="facility-side"><span class="facility-meta">${Number(f.layanan)||0} poli</span><div class="facility-actions"><button class="icon-btn" aria-label="Lihat lokasi ${esc(f.nama)} di peta" title="Lihat peta" onclick="mapToFacility(${f.id})"><i class="bi bi-geo-alt"></i></button><button class="icon-btn" aria-label="Lihat layanan ${esc(f.nama)}" title="Lihat layanan" onclick="showDetail(${f.id})"><i class="bi bi-arrow-right"></i></button></div></div></article>`).join(''):'<div class="loading">Tidak ada Puskesmas yang sesuai dengan pencarian.</div>';
}
async function showDetail(id){
  try{
    const f=await api(`/api/facilities/${id}`);
    const poli=f.poli||[];
    $('#detailContent').innerHTML=`<div class="modal-kicker">Puskesmas · ${esc(f.kecamatan)}</div><h2>${esc(f.nama)}</h2><p class="detail-line"><i class="bi bi-geo-alt"></i> ${esc(f.alamat)}</p><p class="detail-line"><i class="bi bi-telephone"></i> ${f.telepon?`<a href="tel:${esc(f.telepon)}">${esc(f.telepon)}</a>`:'Kontak perlu dikonfirmasi'}</p><div class="service-list"><h3>Layanan poli</h3>${poli.length?poli.map(p=>{const used=Number(p.terdaftar)||0,quota=Number(p.kuota)||0,percent=quota?Math.min(100,Math.round(used/quota*100)):0;return `<article class="service-row"><div class="service-info"><strong>${esc(p.nama)}</strong><small>${used} dari ${quota} kuota terpakai hari ini</small><span class="quota-bar"><span style="width:${percent}%"></span></span></div><button class="btn btn-primary btn-sm" onclick="openBooking(${f.id},${p.id},'${esc(f.nama)}','${esc(p.nama)}')">Ambil antrean</button></article>`}).join(''):'<p class="helper-note">Informasi poli belum tersedia. Silakan hubungi Puskesmas.</p>'}<small class="helper-note">Kuota dan waktu layanan dapat berubah. Konfirmasikan ke Puskesmas sebelum berkunjung.</small></div><button class="btn btn-secondary btn-full" onclick="closeModal('detailModal');mapToFacility(${f.id})"><i class="bi bi-geo-alt"></i> Tunjukkan lokasi di peta</button>`;
    openModal('detailModal');
  }catch(error){toast(error.message);}
}
function clearBookingErrors(){
  ['nama_lengkap','nik','no_hp','tanggal'].forEach(name=>{
    const el=document.getElementById('err-'+name); if(el) el.textContent='';
    const input=document.querySelector(`[name="${name}"]`); if(input) input.removeAttribute('aria-invalid');
  });
  const g=document.getElementById('bookingError'); if(g) g.textContent='';
}
function resetBookingForm(){
  const form=document.getElementById('bookingForm');
  if(form){ form.reset(); delete form.dataset.facilityId; delete form.dataset.poliId; }
  clearBookingErrors();
}
function setFieldError(name,message){
  const el=document.getElementById('err-'+name); if(el) el.textContent=message||'';
  const input=document.querySelector(`#bookingForm [name="${name}"]`); if(input && message) input.setAttribute('aria-invalid','true');
}
function normalizePhoneValue(value=''){ return String(value).trim().replace(/[\s-]/g,''); }
function validateBookingForm(values){
  const errors={};
  const nama=String(values.nama_lengkap||'').trim();
  const nik=String(values.nik||'').trim();
  const phone=normalizePhoneValue(values.no_hp||'');
  const tanggal=String(values.tanggal||'').trim();
  if(!nama) errors.nama_lengkap='Nama lengkap wajib diisi.';
  if(!nik) errors.nik='NIK wajib diisi.';
  else if(!/^\d{16}$/.test(nik)) errors.nik='NIK harus terdiri dari 16 digit angka.';
  if(!phone) errors.no_hp='Nomor HP wajib diisi.';
  else if(!/^(\+62|62|0)8[0-9]{7,12}$/.test(phone)) errors.no_hp='Nomor HP tidak valid. Gunakan nomor HP Indonesia yang aktif.';
  if(!tanggal) errors.tanggal='Tanggal kunjungan wajib dipilih.';
  else if(!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)||tanggal<localDate()) errors.tanggal='Tanggal kunjungan tidak valid.';
  return {errors,clean:{nama_lengkap:nama,nik,no_hp:phone,tanggal}};
}
function openBooking(facilityId,poliId,facilityName,poliName){
  if(!user){toast('Masuk terlebih dahulu untuk mengambil antrean.');return;}
  if(['admin','superadmin'].includes(user.role)){toast('Akun petugas tidak digunakan untuk mengambil antrean pasien.');return;}
  const form=$('#bookingForm');
  resetBookingForm();
  form.dataset.facilityId=facilityId;form.dataset.poliId=poliId;
  $('#bookingTitle').textContent='Data pasien & antrean';$('#bookingService').textContent=`${facilityName} - Poli ${poliName}`;
  // Selalu kosong untuk pemesanan baru (jangan isi dari profil/pemesanan sebelumnya/autofill sisa)
  $('#bookingName').value='';
  $('#bookingNik').value='';
  $('#bookingPhone').value='';
  const date=$('#bookingDate');date.min=localDate();date.value=localDate();
  closeModal('detailModal');openModal('bookingModal');
}
async function submitBooking(event){
  event.preventDefault();const form=event.currentTarget;clearBookingErrors();
  if(!user){closeModal('bookingModal');showAuthPage('login');toast('Masuk terlebih dahulu untuk mengambil antrean.');return;}
  const raw=Object.fromEntries(new FormData(form));
  const {errors,clean}=validateBookingForm(raw);
  if(Object.keys(errors).length){
    Object.entries(errors).forEach(([k,v])=>setFieldError(k,v));
    document.getElementById('bookingError').textContent='Periksa kembali data pasien yang ditandai.';
    const first=Object.keys(errors)[0]; const input=form.querySelector(`[name="${first}"]`); if(input) input.focus();
    return;
  }
  const submit=$('#bookingSubmit'); if(submit) submit.disabled=true;
  try{
    const queue=await api('/api/queues',{method:'POST',body:JSON.stringify({puskesmas_id:Number(form.dataset.facilityId),poli_id:Number(form.dataset.poliId),...clean})});
    await loadMine();
    $('#bookingSuccessName').textContent=queue.nama_pasien||clean.nama_lengkap;
    $('#bookingSuccessNumber').textContent=queue.nomor||'-';
    const jam=(queue.perkiraan_jam || (queue.jam_mulai||'08:00').toString().slice(0,5).replace(':','.'));
    const metaWaktu = queue.perkiraan_jam ? `Perkiraan datang pukul ${jam}` : `Jam mulai layanan pukul ${jam}`;
    $('#bookingSuccessMeta').textContent=`${$('#bookingService').textContent} - ${formatTanggalID(clean.tanggal)} - ${metaWaktu}`;
    closeModal('bookingModal'); // reset via close handler
    openModal('bookingSuccessModal');
  }catch(error){
    const map=error.errors||{};
    if(Object.keys(map).length){ Object.entries(map).forEach(([k,v])=>setFieldError(k,v)); }
    document.getElementById('bookingError').textContent=error.message||'Antrean gagal dibuat.';
  }finally{ if(submit) submit.disabled=false; }
}
function renderQueueCard(q,today,showActions){
  const position=Number(q.di_depan)||0;
  const waiting=['Menunggu','Dipanggil','Sedang Dilayani'].includes(q.status);
  const date=String(q.tanggal).slice(0,10);
  const isFuture=date>today;
  const isToday=date===today;
  const durasiRaw=Number(q.durasi_menit);
  const hasDurasi=Number.isFinite(durasiRaw)&&durasiRaw>0;
  const jamMulaiRaw=(q.jam_mulai||'08:00').toString().slice(0,5);
  const jamMulai=/^\d{1,2}:\d{2}$/.test(jamMulaiRaw)?jamMulaiRaw:'08:00';
  const estMin=position*(hasDurasi?durasiRaw:0);
  const estTime=hasDurasi?addMinutesToClock(jamMulai,estMin):null;
  const stateClass=q.status==='Dipanggil'||q.status==='Sedang Dilayani'?'status-called':['Selesai','Dilewati','Dibatalkan'].includes(q.status)?'status-done':'';
  let infoLine='';
  let subLine='';
  if(waiting){
    if(hasDurasi){
      if(q.status==='Menunggu' && position===0){
        infoLine = `Nomor antrean ${esc(q.nomor)} · Datang pukul ${estTime}`;
        subLine = isFuture ? 'Perkiraan waktu kedatangan' : 'Belum ada pasien aktif di depan Anda';
      }else{
        infoLine = `Nomor antrean ${esc(q.nomor)} · Perkiraan pukul ${estTime}`;
        subLine = position===0 ? 'Belum ada pasien aktif di depan Anda' : (isToday ? `${position} pasien aktif di depan Anda` : `${position} pasien di depan (perkiraan)`);
      }
    }else{
      infoLine = `Nomor antrean ${esc(q.nomor)} · Jam mulai layanan ${jamMulai.replace(':','.')}`;
      subLine = position===0 ? 'Belum ada pasien aktif di depan Anda' : `${position} pasien aktif di depan Anda`;
    }
  }else{
    infoLine = q.status==='Dibatalkan' ? 'Antrean dibatalkan' : 'Riwayat kunjungan';
    subLine = `Status: ${esc(q.status)}`;
  }
  const showProgress=waiting && hasDurasi;
  const progress = showProgress ? Math.max(.08,Math.min(1,(100-position*8)/100)) : (waiting?0.08:1);
  const canCancel=showActions && q.status==='Menunggu';
  return `<article class="queue-card ${waiting?'':'is-history'}"><div class="queue-stub"><span class="queue-stub-label">Antrean</span><span class="queue-number">${esc(q.nomor)}</span></div><div class="queue-body"><div class="queue-top"><h3>${esc(q.puskesmas)}</h3><span class="status ${stateClass}"><span class="status-dot"></span>${esc(q.status)}</span></div><p class="queue-meta">Poli ${esc(q.poli)} · ${esc(formatTanggalID(date))} · Mulai ${jamMulai.replace(':','.')}</p><div class="queue-wait"><span>${infoLine}</span><span>${subLine}</span></div><div class="queue-progress"><span style="transform:scaleX(${progress})"></span></div><div class="queue-actions">${canCancel?'<button class="text-btn danger" onclick="cancelQueue('+q.id+')">Batalkan antrean</button>':''}</div></div></article>`;
}
async function loadMine(opts={}){
  if(!user||['admin','superadmin'].includes(user.role))return;
  const btn=$('#refreshMineBtn');
  const historyWrap=$('#queueHistoryWrap');
  const historyList=$('#myQueueHistory');
  if(btn){ btn.disabled=true; btn.innerHTML='<i class="bi bi-arrow-clockwise" aria-hidden="true"></i> Memuat...'; }
  $('#myQueues').innerHTML='<div class="loading">Memuat antrean...</div>';
  if(historyList) historyList.innerHTML='';
  try{
    const queuesRaw=await api('/api/queues/mine?_=' + Date.now());
    const queues=Array.isArray(queuesRaw)?queuesRaw:[];
    const today=localDate();
    const statusOf=q=>String(q?.status||'').trim();
    const isActiveStatus=q=>['Menunggu','Dipanggil','Sedang Dilayani'].includes(statusOf(q));
    const isHistoryStatus=q=>['Selesai','Dibatalkan','Dilewati'].includes(statusOf(q));
    // Satu antrean hanya boleh dirender di satu bagian.
    const nowJakarta=new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Jakarta'}));
    const nowMinutes=nowJakarta.getHours()*60+nowJakarta.getMinutes();
    const isPastAppointment=q=>{
      const date=String(q?.tanggal||'').slice(0,10);
      if(!date) return false;
      if(date < today) return true;
      if(date > today) return false;
      const durasiRaw=Number(q?.durasi_menit);
      const hasDurasi=Number.isFinite(durasiRaw)&&durasiRaw>0;
      const jamMulaiRaw=(q?.jam_mulai||'08:00').toString().slice(0,5);
      const jamMulai=/^\d{1,2}:\d{2}$/.test(jamMulaiRaw)?jamMulaiRaw:'08:00';
      const [hh,mm]=jamMulai.split(':').map(Number);
      const startMin=(Number(hh)||0)*60+(Number(mm)||0);
      const diDepan=Math.max(0,Number(q?.di_depan)||0);
      if(hasDurasi) return nowMinutes > (startMin + (diDepan*durasiRaw));
      return false; // tanpa durasi: jangan tebak kedaluwarsa pada hari yang sama
    };
    // Riwayat: Selesai/Dilewati/Dibatalkan, atau antrean aktif yang tanggal/waktunya sudah lewat.
    // Antrean dibatalkan/kedaluwarsa tidak ditampilkan sebagai antrean aktif/jadwal mendatang.
    const history=queues.filter(q=> isHistoryStatus(q) || (isActiveStatus(q) && isPastAppointment(q)));
    const historyIds=new Set(history.map(q=>String(q?.id??'')));
    const activeCurrent=queues.filter(q=>isActiveStatus(q) && !historyIds.has(String(q?.id??'')));
    const upcoming=activeCurrent; // activeCurrent sudah pasti belum lewat
    const activeOrdered=[...activeCurrent].sort((a,b)=>String(a?.tanggal||'').localeCompare(String(b?.tanggal||'')) || Number(a?.nomor||0)-Number(b?.nomor||0));
    const historyOrdered=[...history].sort((a,b)=>String(b?.tanggal||'').localeCompare(String(a?.tanggal||'')) || Number(b?.nomor||0)-Number(a?.nomor||0));
    // "di depan" dihitung hanya dari antrean aktif yang masih berlaku (dibatalkan/kedaluwarsa tidak dihitung).
    const aheadMap=new Map();
    activeCurrent.forEach(q=>{
      const key=String(q?.puskesmas_id??'')+'|'+String(q?.poli_id??'')+'|'+String(q?.tanggal||'').slice(0,10);
      if(!aheadMap.has(key)) aheadMap.set(key, []);
      aheadMap.get(key).push(Number(q?.nomor)||0);
    });
    for(const arr of aheadMap.values()) arr.sort((a,b)=>a-b);
    const activeDisplay=activeOrdered.map(q=>{
      const key=String(q?.puskesmas_id??'')+'|'+String(q?.poli_id??'')+'|'+String(q?.tanggal||'').slice(0,10);
      const arr=aheadMap.get(key)||[];
      const n=Number(q?.nomor)||0;
      return {...q, di_depan: arr.filter(x=>x<n).length};
    });
    // Ringkasan hanya dari antrean aktif yang masih berlaku (bukan dibatalkan/kedaluwarsa).
    $('#workspaceStats').innerHTML=[[activeCurrent.length,'Antrean aktif'],[upcoming.length,'Kunjungan terjadwal'],[history.length,'Riwayat antrean']].map(([value,label])=>`<div class="workspace-stat"><strong>${value}</strong><small>${label}</small></div>`).join('');
    $('#myQueues').innerHTML=activeDisplay.length
      ? activeDisplay.map(q=>renderQueueCard(q,today,true)).join('')
      : '<div class="loading">Tidak ada antrean aktif. Antrean yang dibatalkan atau sudah lewat ada di Riwayat antrean.</div>';
    if(historyWrap&&historyList){
      historyWrap.classList.toggle('hidden',historyOrdered.length===0);
      historyList.innerHTML=historyOrdered.map(q=>renderQueueCard(q,today,false)).join('');
    }
    if(opts.manual) toast('Data antrean diperbarui.');
  }catch(error){
    $('#myQueues').innerHTML=`<div class="loading">Gagal memuat antrean. <button class="text-link" onclick="loadMine({manual:true})">Coba lagi</button></div>`;
    if(opts.manual) toast(error.message||'Gagal memuat antrean.');
  }finally{
    if(btn){ btn.disabled=false; btn.innerHTML='<i class="bi bi-arrow-clockwise" aria-hidden="true"></i> Perbarui'; }
  }
}
async function cancelQueue(id){
  if(!confirm('Batalkan antrean ini?'))return;
  try{await api(`/api/queues/${id}/cancel`,{method:'POST'});await loadMine();toast('Antrean telah dibatalkan.');}
  catch(error){toast(error.message);}
}
function nextQueueStatus(status){return({Menunggu:'Dipanggil',Dipanggil:'Sedang Dilayani','Sedang Dilayani':'Selesai'})[status]||null;}
async function loadAdmin(opts={}){
  if(!user||!['admin','superadmin'].includes(user.role))return;
  const queuesBox=document.getElementById('adminQueues');
  const patientsBox=document.getElementById('adminPatients');
  const statsBox=document.getElementById('adminStats');
  const facilitiesBox=document.getElementById('adminFacilities');
  if(queuesBox) queuesBox.innerHTML='<div class="loading">Memuat antrean dari server...</div>';
  if(patientsBox) patientsBox.innerHTML='<div class="loading">Memuat data pasien...</div>';
  try{
    if(user.role==='admin' && !user.puskesmas_id){
      const msg='Akun admin belum ditautkan ke puskesmas (puskesmas_id kosong). Hubungi superadmin untuk memperbaiki penugasan akun.';
      if(queuesBox) queuesBox.innerHTML=`<div class="loading error">${esc(msg)}</div>`;
      if(patientsBox) patientsBox.innerHTML=`<div class="loading error">${esc(msg)}</div>`;
      if(statsBox) statsBox.innerHTML='';
      if(facilitiesBox) facilitiesBox.innerHTML=`<div class="loading error">${esc(msg)}</div>`;
      return;
    }
    const datePick=document.getElementById('adminQueueDate');
    const facilityPick=document.getElementById('adminQueueFacility');
    const dateVal=datePick?datePick.value:'upcoming';
    const facilityVal=facilityPick?facilityPick.value:'all';

    const [statsRes,rowsRes,patientsRes]=await Promise.allSettled([
      api('/api/dashboard?_=' + Date.now()),
      api('/api/admin/facilities?_=' + Date.now()),
      api('/api/admin/patients?_=' + Date.now())
    ]);
    if(statsRes.status!=='fulfilled') throw new Error(statsRes.reason?.message||'Gagal memuat ringkasan.');
    if(rowsRes.status!=='fulfilled') throw new Error(rowsRes.reason?.message||'Gagal memuat daftar puskesmas.');
    const stats=statsRes.value;
    const rows=Array.isArray(rowsRes.value)?rowsRes.value:[];
    const patients=patientsRes.status==='fulfilled' ? patientsRes.value : null;
    const patientsError=patientsRes.status==='rejected' ? (patientsRes.reason?.message||'Gagal memuat data pasien.') : null;

    if(user.role==='admin' && !rows.length){
      const msg='Puskesmas penugasan admin tidak ditemukan. Periksa relasi puskesmas_id akun admin di data pengguna.';
      if(queuesBox) queuesBox.innerHTML=`<div class="loading error">${esc(msg)}</div>`;
      if(patientsBox) patientsBox.innerHTML=`<div class="loading error">${esc(msg)}</div>`;
      if(facilitiesBox) facilitiesBox.innerHTML=`<div class="loading error">${esc(msg)}</div>`;
      return;
    }

    // isi filter puskesmas sesuai kewenangan (dari server)
    if(facilityPick){
      const keep=facilityVal;
      const options=['<option value="all">Semua puskesmas kewenangan</option>']
        .concat(rows.map(f=>`<option value="${f.id}">${esc(f.nama)}${f.kecamatan?' - '+esc(f.kecamatan):''}</option>`));
      facilityPick.innerHTML=options.join('');
      facilityPick.value = rows.some(f=>String(f.id)===String(keep)) ? keep : 'all';
      if(user.role==='admin'){ facilityPick.value=String(user.puskesmas_id||rows[0]?.id||'all'); facilityPick.disabled=true; }
      else { facilityPick.disabled=false; }
    }

    const pickedFacility=facilityPick?facilityPick.value:'all';
    const params=new URLSearchParams();
    params.set('date', dateVal==='all'?'all':(dateVal==='upcoming'?'upcoming':(dateVal==='today'?'today':dateVal)));
    if(pickedFacility && pickedFacility!=='all') params.set('puskesmas_id', pickedFacility);
    params.set('_', String(Date.now()));
    let queues;
    let queuesError=null;
    try{
      queues=await api('/api/queues/today?'+params.toString());
    }catch(err){
      queuesError=err?.message||'Gagal memuat antrean dari server.';
      queues=null;
    }

    const managedFacilityNames=rows.map(f=>f.nama).filter(Boolean);
    const facilityLabel = user.role==='admin'
      ? (managedFacilityNames[0] || ('Puskesmas ID '+(user.puskesmas_id||'-')))
      : 'semua puskesmas';
    const scopeNote=document.getElementById('adminScopeNote');
    if(scopeNote) scopeNote.textContent = user.role==='admin'
      ? ('Menampilkan data untuk: ' + facilityLabel + '.')
      : 'Menampilkan data untuk seluruh Puskesmas.';

    $('#workspaceStats').innerHTML=[[stats.fasilitas,'Fasilitas dikelola'],[stats.pasien,'Pasien terdaftar'],[stats.menunggu,'Menunggu hari ini']].map(([value,label])=>`<div class="workspace-stat"><strong>${Number(value)||0}</strong><small>${label}</small></div>`).join('');
    if(statsBox) statsBox.innerHTML=[['Fasilitas',stats.fasilitas],['Pasien terdaftar',stats.pasien],['Antrean hari ini',stats.antrean_hari_ini],['Total antrean',stats.total_antrean]].map(([label,value])=>`<div class="admin-stat"><b>${Number(value)||0}</b><span>${label}</span></div>`).join('');

    // opsi tanggal: pertahankan pilihan dasar + tambah tanggal dari hasil (tanpa menghapus pilihan user)
    if(datePick){
      const existing=new Set([...datePick.options].map(o=>o.value));
      const addOpt=(val,label)=>{ if(!val||existing.has(val)) return; const o=document.createElement('option'); o.value=val; o.textContent=label; datePick.appendChild(o); existing.add(val); };
      const today=localDate();
      addOpt(today, `Hari ini (${formatTanggalID(today)})`);
      (Array.isArray(queues)?queues:[]).forEach(q=>{ const d=String(q.tanggal||'').slice(0,10); if(d) addOpt(d, formatTanggalID(d)); });
      if([...datePick.options].some(o=>o.value===dateVal)) datePick.value=dateVal;
    }

    if(queuesError){
      if(queuesBox) queuesBox.innerHTML=`<div class="loading error">Gagal memuat antrean: ${esc(queuesError)} <button class="text-link" onclick="loadAdmin()">Coba lagi</button></div>`;
    } else {
      const list=Array.isArray(queues)?queues:[];
      if(queuesBox) queuesBox.innerHTML=list.length?list.map(q=>{
        const next=nextQueueStatus(q.status),skip=q.status==='Menunggu';
        const canManage=user.role==='superadmin'||Number(q.puskesmas_id)===Number(user.puskesmas_id);
        const tanggal=formatTanggalID(String(q.tanggal||'').slice(0,10));
        return `<div class="admin-queue-row"><div><strong>#${q.nomor} ${esc(q.pasien)}</strong><small>${esc(q.puskesmas)} - ${esc(tanggal)}</small></div><span>${esc(q.poli)}</span><span class="queue-status">${esc(q.status)}</span><div class="queue-actions">${canManage&&next?`<button onclick="updateQueue(${q.id},'${next}')">${next==='Dipanggil'?'Panggil':next==='Sedang Dilayani'?'Mulai layanan':'Selesaikan'}</button>`:''}${canManage&&skip?`<button class="skip" onclick="updateQueue(${q.id},'Dilewati')">Lewati</button>`:''}</div></div>`;
      }).join(''):`<div class="loading">Belum ada antrean untuk filter yang dipilih pada ${esc(facilityLabel)}.</div>`;
    }

    if(patientsError){
      if(patientsBox) patientsBox.innerHTML=`<div class="loading error">Gagal memuat pasien: ${esc(patientsError)}</div>`;
    } else {
      const pList=Array.isArray(patients)?patients:[];
      if(patientsBox) patientsBox.innerHTML=pList.length?pList.map(p=>{
        const kontak=[p.email,p.no_hp].filter(Boolean).map(esc).join(' / ')||'-';
        const nik=p.nik_masked?esc(p.nik_masked):'-';
        const antrean=Array.isArray(p.antrean)?p.antrean:[];
        const detail=antrean.length
          ? `<div class="patient-queues">${antrean.map(a=>{
              const tgl=formatTanggalID(String(a.tanggal||'').slice(0,10));
              const namaAntrean = a.nama_pasien || p.nama || 'Pasien (data belum lengkap)';
              return `<div class="patient-queue-item"><div class="patient-queue-main"><strong>#${esc(a.nomor)} ${esc(namaAntrean)}</strong><small>${esc(a.poli||'-')} - ${esc(tgl)}</small><small class="patient-queue-facility">${esc(a.puskesmas||'-')}</small></div><span class="queue-status">${esc(a.status||'-')}</span></div>`;
            }).join('')}</div>`
          : '<div class="patient-queues patient-queues-empty">Belum ada antrean untuk pasien ini pada kewenangan Anda.</div>';
        const toggle = antrean.length
          ? `<details class="patient-queue-toggle"><summary>Lihat rincian antrean (${antrean.length})</summary>${detail}</details>`
          : detail;
        return `<div class="admin-patient-card"><div class="admin-queue-row admin-patient-row"><div><strong>${esc(p.nama)}</strong><small>Terdaftar: ${esc(p.terdaftar||'-')}</small></div><span>NIK: ${nik}</span><span>${kontak}</span><span class="queue-status">${Number(p.jumlah_antrean)||0} antrean</span></div>${toggle}</div>`;
      }).join(''):`<div class="loading">Belum ada pasien terdaftar yang memiliki antrean pada ${esc(facilityLabel)}.</div>`;
    }

    const details=await Promise.all((Array.isArray(rows)?rows:[]).map(async facility=>{try{return{facility,detail:await api(`/api/facilities/${facility.id}`)}}catch{return{facility,detail:{poli:[]}}}}));
    const quotaFacilityHtml=({facility,detail})=>`<div class="quota-facility"><strong class="quota-facility-title">${esc(facility.nama)}</strong>${(detail.poli||[]).map(poli=>`<form class="quota-row" onsubmit="saveQuota(event,${facility.id},${poli.id})"><span><strong>${esc(poli.nama)}</strong><small>Kuota sekarang ${Number(poli.kuota)||30}</small></span><input name="kuota" type="number" min="1" max="500" value="${Number(poli.kuota)||30}" aria-label="Kuota ${esc(poli.nama)}"><button>Simpan</button></form>`).join('')||'<small class="helper-note">Belum ada poli terdaftar.</small>'}</div>`;
    if(facilitiesBox){
      if(user.role==='superadmin'){
        const regions=new Map();
        details.forEach(item=>{const region=String(item.facility.kecamatan||'Wilayah belum ditentukan');if(!regions.has(region))regions.set(region,[]);regions.get(region).push(item);});
        facilitiesBox.innerHTML=[...regions.entries()].sort(([a],[b])=>a.localeCompare(b,'id')).map(([region,items],index)=>`<details class="quota-region" ${index===0?'open':''}><summary><span>${esc(region)} <small>${items.length} Puskesmas</small></span><i class="bi bi-chevron-down" aria-hidden="true"></i></summary><div class="quota-region-body">${items.map(quotaFacilityHtml).join('')}</div></details>`).join('')||'<div class="loading">Belum ada fasilitas yang dapat dikelola.</div>';
      }else{
        facilitiesBox.innerHTML=details.map(quotaFacilityHtml).join('')||'<div class="loading">Belum ada fasilitas yang dapat dikelola.</div>';
      }
    }
    if(opts.manual) toast('Data panel diperbarui.');
  }catch(error){
    if(queuesBox) queuesBox.innerHTML=`<div class="loading error">Gagal memuat panel: ${esc(error.message||'Terjadi kesalahan.')} <button class="text-link" onclick="loadAdmin()">Coba lagi</button></div>`;
    toast(error.message||'Gagal memuat panel.');
  }
}
document.addEventListener('click',event=>{
  const button=event.target.closest('.password-toggle');
  if(!button)return;
  const input=button.parentElement.querySelector('input');
  if(!input)return;
  const visible=input.type==='password';
  input.type=visible?'text':'password';
  button.setAttribute('aria-pressed',String(visible));
  button.setAttribute('aria-label',visible?'Sembunyikan kata sandi':'Tampilkan kata sandi');
  button.innerHTML=`<i class="bi ${visible?'bi-eye-slash':'bi-eye'}" aria-hidden="true"></i>`;
});
async function updateQueue(id,status){
  try{await api(`/api/queues/${id}/status`,{method:'PATCH',body:JSON.stringify({status})});await loadAdmin();toast(`Status antrean diubah: ${status}.`);}
  catch(error){toast(error.message);}
}
async function saveQuota(event,id,poliId){
  event.preventDefault();const form=event.currentTarget;
  try{await api(`/api/admin/facilities/${id}/quota`,{method:'POST',body:JSON.stringify({kuota:Number(new FormData(form).get('kuota')),poli_id:poliId})});await loadAdmin();toast('Kuota poli diperbarui. Perubahan dapat dibatalkan.');}
  catch(error){toast(error.message);}
}
async function undoAdmin(){try{await api('/api/admin/undo',{method:'POST'});await loadAdmin();toast('Perubahan kuota terakhir dipulihkan.');}catch(error){toast(error.message);}}

function initMap(){
  if(map||!window.L)return;
  map=L.map('mapCanvas',{scrollWheelZoom:false}).setView([-7.2575,112.7521],11);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; OpenStreetMap contributors',maxZoom:19}).addTo(map);
}
function addMarkers(){
  if(!map)return;markers.forEach(marker=>marker.remove());markers=[];markerById.clear();
  facilities.forEach(f=>{if(f.latitude&&f.longitude){const marker=L.circleMarker([f.latitude,f.longitude],{radius:7,color:'#fffdf8',weight:2,fillColor:'#287F75',fillOpacity:1}).addTo(map).bindPopup(`<b>${esc(f.nama)}</b><br>${esc(f.kecamatan)}<br><button class="popup-link" onclick="showDetail(${f.id})">Lihat layanan</button>`);markers.push(marker);markerById.set(String(f.id),marker);}});
  const puskesmasCount=markers.length;
  hospitals.forEach(h=>{if(h.latitude&&h.longitude){const marker=L.circleMarker([h.latitude,h.longitude],{radius:7,color:'#fffdf8',weight:2,fillColor:'#155E58',fillOpacity:1}).addTo(map).bindPopup(`<b>${esc(h.nama)}</b><br>${esc(h.alamat||'Surabaya')}`);markers.push(marker);}});
  if(puskesmasCount)map.fitBounds(L.featureGroup(markers.slice(0,puskesmasCount)).getBounds(),{padding:[24,24],maxZoom:12});
}
function mapToFacility(id){
  const marker=markerById.get(String(id));if(!marker||!map){toast('Lokasi fasilitas belum tersedia.');return;}
  $('#map').scrollIntoView({behavior:'smooth'});setTimeout(()=>{map.invalidateSize();map.setView(marker.getLatLng(),15);marker.openPopup();},350);
}
async function findRoute(){
  const facility=facilities.find(x=>String(x.id)===$('#routeFrom').value),hospital=hospitals.find(x=>String(x.id)===$('#routeTo').value),output=$('#routeResult');
  if(!facility||!hospital){output.textContent='Pilih Puskesmas asal dan rumah sakit tujuan.';output.className='route-result error';return;}
  if(!facility.latitude||!facility.longitude||!hospital.latitude||!hospital.longitude){output.textContent='Koordinat rumah sakit tujuan belum tersedia untuk menampilkan rute.';output.className='route-result error';return;}
  output.textContent='Mencari rute...';
  try{
    const route=await api(`/api/routes?facility=${facility.id}&hospital=${hospital.id}`);
    if(routeLayer)routeLayer.remove();
    routeLayer=L.geoJSON(route.geometry,{style:{color:'#287F75',weight:4,opacity:.9}}).addTo(map);
    map.fitBounds(routeLayer.getBounds(),{padding:[25,25]});
    output.textContent=`Rute terpendek dari ${route.alternatives} pilihan - ${(route.distance/1000).toFixed(1)} km - estimasi ${(route.duration/60).toFixed(0)} menit.`;
    output.className='route-result';
  }catch(error){output.textContent=error.message||'Layanan rute sedang tidak tersedia. Silakan buka lokasi pada peta untuk melihat arah.';output.className='route-result error';}
}

$('#searchInput').addEventListener('input',renderFacilities);
$('#districtFilter').addEventListener('change',renderFacilities);
$('#sortFilter').addEventListener('change',renderFacilities);
$('#mainNav').addEventListener('click',event=>{if(event.target.closest('a'))document.body.classList.remove('nav-open');});
document.querySelectorAll('.modal').forEach(modal=>modal.addEventListener('click',event=>{
  if(event.target!==modal) return;
  if(modal.id==='bookingModal') resetBookingForm();
  modal.classList.remove('open');
}));
window.addEventListener('hashchange',()=>{
  if(!user){
    showAuthPage(location.hash==='#daftar'?'register':'login');
  }
});
init();



