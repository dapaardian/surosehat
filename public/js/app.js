const $=s=>document.querySelector(s);
let facilities=[],hospitals=[],map,markers=[],markerById=new Map(),routeLayer=null,user=null;

async function api(url,options={}){
  const response=await fetch(url,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||'Permintaan gagal');
  return data;
}
function esc(value=''){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function toast(message){const node=$('#toast');node.textContent=message;node.classList.add('show');setTimeout(()=>node.classList.remove('show'),3200);}
function openModal(id){$('#'+id).classList.add('open');}
function closeModal(id){$('#'+id).classList.remove('open');}
function localDate(date=new Date()){const local=new Date(date.getTime()-date.getTimezoneOffset()*60000);return local.toISOString().slice(0,10);}

async function login(event){
  event.preventDefault();const form=event.currentTarget;form.querySelector('.form-error').textContent='';
  try{await api('/api/login',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});closeModal('loginModal');await init();toast('Anda berhasil masuk ke SuroSehat.');}
  catch(error){form.querySelector('.form-error').textContent=error.message;}
}
async function register(event){
  event.preventDefault();const form=event.currentTarget;form.querySelector('.form-error').textContent='';
  try{await api('/api/register',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});closeModal('registerModal');await init();toast('Akun pasien berhasil dibuat.');}
  catch(error){form.querySelector('.form-error').textContent=error.message;}
}
async function logout(){
  try{await api('/api/logout',{method:'POST'});user=null;await init();window.scrollTo({top:0,behavior:'smooth'});toast('Anda sudah keluar dari akun.');}
  catch(error){toast(error.message);}
}
function renderHeader(){
  const actions=$('#userActions'),nav=$('#mainNav');
  document.body.classList.toggle('signed-in',Boolean(user));
  if(user){
    const isAdmin=['admin','superadmin'].includes(user.role);
    actions.innerHTML=`<span class="user-badge"><i class="bi ${isAdmin?'bi-hospital':'bi-person-circle'}"></i>${esc(user.nama)} · ${isAdmin?'Petugas':'Pasien'}</span><button class="btn btn-quiet" onclick="logout()">Keluar</button>`;
    $('#dashboard').classList.remove('hidden');
    $('#admin').classList.toggle('hidden',!isAdmin);
    $('.patient-panel').classList.toggle('hidden',isAdmin);
    $('.patient-action').classList.toggle('hidden',isAdmin);
    $('.admin-action').classList.toggle('hidden',!isAdmin);
    $('#workspaceRole').textContent=isAdmin?'RUANG PENGELOLA':'RUANG PASIEN';
    $('#workspaceTitle').textContent=`Halo, ${user.nama.split(' ')[0]}.`;
    $('#workspaceSubtitle').textContent=isAdmin?'Status layanan dan antrean Puskesmas Anda tersedia di sini.':'Anda sudah masuk. Pantau kunjungan dan antrean dari ruang pasien.';
    nav.classList.add('app-nav');
  }else{
    actions.innerHTML=`<button class="btn btn-quiet" onclick="openModal('loginModal')">Masuk</button><button class="btn btn-primary" onclick="openModal('registerModal')">Daftar <i class="bi bi-arrow-right"></i></button>`;
    $('#dashboard').classList.add('hidden');$('#admin').classList.add('hidden');
    nav.classList.remove('app-nav');
  }
  document.body.classList.remove('nav-open');
}
async function init(){
  try{const me=await api('/api/me');user=me.user;}catch{user=null;}
  renderHeader();
  await loadFacilities();
  if(user?.role==='pasien')await loadMine();
  if(user&&['admin','superadmin'].includes(user.role)){await loadAdmin();}
}

async function loadFacilities(){
  try{
    const directory=await api('/api/facilities');facilities=directory.facilities;
    $('#facilityCount').textContent=facilities.length;$('#facilityCountInline').textContent=facilities.length;
    const districts=directory.districts;
    const selected=$('#districtFilter').value;
    $('#districtFilter').innerHTML='<option value="">Semua kecamatan</option>'+districts.map(row=>`<option value="${esc(row.nama)}">${esc(row.nama)} · ${row.jumlah}</option>`).join('');
    if(districts.some(row=>row.nama===selected))$('#districtFilter').value=selected;
    $('#routeFrom').innerHTML='<option value="">Pilih Puskesmas asal</option>'+facilities.map(f=>`<option value="${f.id}">${esc(f.nama)}</option>`).join('');
    renderFacilities();initMap();
    hospitals=await api('/api/hospitals');
    $('#routeTo').innerHTML='<option value="">Pilih rumah sakit tujuan</option>'+hospitals.map(h=>`<option value="${h.id}">${esc(h.nama)}</option>`).join('');
    addMarkers();
  }catch(error){$('#facilityCards').innerHTML=`<div class="loading">${esc(error.message)}. Pastikan MySQL Laragon aktif dan jalankan <code>npm.cmd run seed</code>.</div>`;}
}
function renderFacilities(){
  const query=$('#searchInput').value.trim().toLowerCase(),district=$('#districtFilter').value,sort=$('#sortFilter').value;
  const list=facilities.filter(f=>(!query||`${f.nama} ${f.kecamatan} ${f.alamat} ${f.telepon||''}`.toLowerCase().includes(query))&&(!district||f.kecamatan===district));
  list.sort((a,b)=>sort==='district'?(a.kecamatan.localeCompare(b.kecamatan,'id')||a.nama.localeCompare(b.nama,'id')):a.nama.localeCompare(b.nama,'id'));
  $('#facilityCards').innerHTML=list.length?list.map(f=>`<article class="facility-card"><div class="facility-head"><span class="facility-mark"><i class="bi bi-hospital"></i></span><span class="status">${f.layanan||0} layanan poli</span></div><h3>${esc(f.nama)}</h3><p><i class="bi bi-geo-alt"></i> ${esc(f.alamat)}, ${esc(f.kecamatan)}</p><div class="facility-meta"><span><i class="bi bi-telephone"></i> ${f.telepon?`<a href="tel:${esc(f.telepon)}">${esc(f.telepon)}</a>`:'Kontak belum tersedia'}</span></div><div class="facility-actions"><button class="small-btn" onclick="showDetail(${f.id})">Lihat layanan <i class="bi bi-arrow-right"></i></button><button class="small-btn map-link" onclick="mapToFacility(${f.id})"><i class="bi bi-map"></i> Lihat peta</button></div></article>`).join(''):'<div class="loading">Tidak ada Puskesmas yang sesuai dengan pencarian.</div>';
}
async function showDetail(id){
  try{
    const f=await api(`/api/facilities/${id}`);
    const poli=f.poli||[];
    $('#detailContent').innerHTML=`<div class="eyebrow">PUSKESMAS · ${esc(f.kecamatan)}</div><h2>${esc(f.nama)}</h2><p><i class="bi bi-geo-alt"></i> ${esc(f.alamat)}</p><p><i class="bi bi-telephone"></i> ${f.telepon?`<a href="tel:${esc(f.telepon)}">${esc(f.telepon)}</a>`:'Kontak perlu dikonfirmasi'}</p><div class="service-list"><h3>Layanan poli</h3>${poli.length?poli.map(p=>`<article class="service-row"><div><strong>${esc(p.nama)}</strong><small>${Number(p.terdaftar)||0} dari ${Number(p.kuota)||0} kuota terpakai hari ini</small></div><button class="btn btn-primary" onclick="openBooking(${f.id},${p.id},'${esc(f.nama)}','${esc(p.nama)}')">Ambil antrean</button></article>`).join(''):'<p>Informasi poli belum tersedia. Silakan hubungi Puskesmas.</p>'}<small class="helper-note">Kuota dan waktu layanan dapat berubah. Konfirmasikan ke Puskesmas sebelum berkunjung.</small></div><button class="btn btn-outline btn-full" onclick="closeModal('detailModal');mapToFacility(${f.id})"><i class="bi bi-map"></i> Tunjukkan lokasi di peta</button>`;
    openModal('detailModal');
  }catch(error){toast(error.message);}
}
function openBooking(facilityId,poliId,facilityName,poliName){
  const form=$('#bookingForm');form.dataset.facilityId=facilityId;form.dataset.poliId=poliId;form.querySelector('.form-error').textContent='';
  $('#bookingTitle').textContent='Pilih tanggal kunjungan';$('#bookingService').textContent=`${facilityName} · Poli ${poliName}`;
  const date=$('#bookingDate');date.min=localDate();date.value=localDate();closeModal('detailModal');openModal('bookingModal');
}
async function submitBooking(event){
  event.preventDefault();const form=event.currentTarget;form.querySelector('.form-error').textContent='';
  if(!user){closeModal('bookingModal');openModal('loginModal');toast('Masuk terlebih dahulu untuk mengambil antrean.');return;}
  try{
    const queue=await api('/api/queues',{method:'POST',body:JSON.stringify({puskesmas_id:Number(form.dataset.facilityId),poli_id:Number(form.dataset.poliId),tanggal:$('#bookingDate').value})});
    closeModal('bookingModal');await loadMine();toast(`Antrean berhasil diambil. Nomor Anda ${queue.nomor}.`);
    $('#dashboard').scrollIntoView({behavior:'smooth'});
  }catch(error){form.querySelector('.form-error').textContent=error.message;}
}
async function loadMine(){
  if(!user)return;
  try{
    const queues=await api('/api/queues/mine');
    const active=queues.filter(q=>!['Selesai','Dibatalkan','Dilewati'].includes(q.status));
    const upcoming=queues.filter(q=>String(q.tanggal).slice(0,10)>=localDate()&&q.status!=='Dibatalkan');
    $('#workspaceStats').innerHTML=[['bi-ticket-perforated',active.length,'Antrean aktif'],['bi-calendar2-check',upcoming.length,'Kunjungan terjadwal'],['bi-clock-history',queues.length,'Riwayat antrean']].map(([icon,value,label])=>`<div class="workspace-stat"><span class="workspace-stat-icon"><i class="bi ${icon}"></i></span><span><strong>${value}</strong><small>${label}</small></span></div>`).join('');
    $('#myQueues').innerHTML=queues.length?queues.map(q=>{
      const position=Number(q.di_depan)||0,waiting=['Menunggu','Dipanggil','Sedang Dilayani'].includes(q.status),wait=position*(Number(q.durasi_menit)||15);
      const date=String(q.tanggal).slice(0,10);const stateClass=q.status==='Dipanggil'||q.status==='Sedang Dilayani'?'status-called':['Selesai','Dilewati'].includes(q.status)?'status-done':'';
      return `<article class="patient-queue-card"><div class="queue-card-top"><span class="queue-number">#${q.nomor}</span><span class="queue-status ${stateClass}"><i class="bi bi-circle-fill"></i>${esc(q.status)}</span></div><h3>${esc(q.puskesmas)}</h3><p>Poli ${esc(q.poli)} · ${esc(date)}</p><div class="queue-progress"><span style="width:${waiting?Math.max(8,Math.min(100,100-position*8)):100}%"></span></div><div class="queue-card-actions"><small>${waiting?position===0?'Giliran Anda segera.':`${position} pasien di depan · perkiraan ${wait} menit.`:'Riwayat kunjungan'}</small>${q.status==='Menunggu'?`<button onclick="cancelQueue(${q.id})">Batalkan antrean</button>`:''}</div></article>`;
    }).join(''):'<div class="loading">Belum ada antrean. Pilih Puskesmas untuk merencanakan kunjungan.</div>';
  }catch(error){$('#myQueues').innerHTML=`<div class="loading">${esc(error.message)}</div>`;}
}
async function cancelQueue(id){
  if(!confirm('Batalkan antrean ini?'))return;
  try{await api(`/api/queues/${id}/cancel`,{method:'POST'});await loadMine();toast('Antrean telah dibatalkan.');}
  catch(error){toast(error.message);}
}
function nextQueueStatus(status){return({Menunggu:'Dipanggil',Dipanggil:'Sedang Dilayani','Sedang Dilayani':'Selesai'})[status]||null;}
async function loadAdmin(){
  try{
    const stats=await api('/api/dashboard'),queues=await api('/api/queues/today'),rows=await api('/api/admin/facilities');
    $('#workspaceStats').innerHTML=[['bi-hospital',stats.fasilitas,'Fasilitas dikelola'],['bi-people',stats.pasien,'Pasien terdaftar'],['bi-ticket-perforated',stats.menunggu,'Menunggu dipanggil']].map(([icon,value,label])=>`<div class="workspace-stat"><span class="workspace-stat-icon"><i class="bi ${icon}"></i></span><span><strong>${Number(value)||0}</strong><small>${label}</small></span></div>`).join('');
    $('#adminStats').innerHTML=[['Fasilitas',stats.fasilitas],['Pasien',stats.pasien],['Antrean hari ini',stats.antrean_hari_ini],['Menunggu',stats.menunggu]].map(([label,value])=>`<div class="admin-stat"><b>${Number(value)||0}</b><span>${label}</span></div>`).join('');
    $('#adminQueues').innerHTML=queues.length?queues.map(q=>{
      const next=nextQueueStatus(q.status),skip=q.status==='Menunggu';
      return `<div class="admin-queue-row"><div><strong>#${q.nomor} ${esc(q.pasien)}</strong><small>${esc(q.puskesmas)}</small></div><span>${esc(q.poli)}</span><span class="queue-status">${esc(q.status)}</span><div class="queue-actions">${next?`<button onclick="updateQueue(${q.id},'${next}')">${next==='Dipanggil'?'Panggil':next==='Sedang Dilayani'?'Mulai layanan':'Selesaikan'}</button>`:''}${skip?`<button class="skip" onclick="updateQueue(${q.id},'Dilewati')">Lewati</button>`:''}</div></div>`;
    }).join(''):'<div class="loading">Belum ada antrean hari ini.</div>';
    const details=await Promise.all(rows.map(async facility=>{try{return{facility,detail:await api(`/api/facilities/${facility.id}`)}}catch{return{facility,detail:{poli:[]}}}}));
    $('#adminFacilities').innerHTML=details.map(({facility,detail})=>`<div class="quota-facility"><strong class="quota-facility-title">${esc(facility.nama)}</strong>${(detail.poli||[]).map(poli=>`<form class="quota-row" onsubmit="saveQuota(event,${facility.id},${poli.id})"><span><strong>${esc(poli.nama)}</strong><small>Kuota sekarang ${Number(poli.kuota)||30}</small></span><input name="kuota" type="number" min="1" max="500" value="${Number(poli.kuota)||30}" aria-label="Kuota ${esc(poli.nama)}"><button>Simpan</button></form>`).join('')||'<small class="helper-note">Belum ada poli terdaftar.</small>'}</div>`).join('')||'<div class="loading">Belum ada fasilitas yang dapat dikelola.</div>';
  }catch(error){toast(error.message);}
}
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
  facilities.forEach(f=>{if(f.latitude&&f.longitude){const marker=L.circleMarker([f.latitude,f.longitude],{radius:8,color:'#fff',weight:2,fillColor:'#317f82',fillOpacity:1}).addTo(map).bindPopup(`<b>${esc(f.nama)}</b><br>${esc(f.kecamatan)}<br><button class="popup-link" onclick="showDetail(${f.id})">Lihat layanan</button>`);markers.push(marker);markerById.set(String(f.id),marker);}});
  const puskesmasCount=markers.length;
  hospitals.forEach(h=>{if(h.latitude&&h.longitude){const marker=L.marker([h.latitude,h.longitude]).addTo(map).bindPopup(`<b>${esc(h.nama)}</b><br>${esc(h.alamat||'Surabaya')}`);markers.push(marker);}});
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
  output.textContent='Mencari rute…';
  try{
    const route=await api(`/api/routes?facility=${facility.id}&hospital=${hospital.id}`);
    if(routeLayer)routeLayer.remove();
    routeLayer=L.geoJSON(route.geometry,{style:{color:'#317f82',weight:5,opacity:.85}}).addTo(map);
    map.fitBounds(routeLayer.getBounds(),{padding:[25,25]});
    output.textContent=`Rute terpendek dari ${route.alternatives} pilihan · ${(route.distance/1000).toFixed(1)} km · estimasi ${(route.duration/60).toFixed(0)} menit.`;
    output.className='route-result';
  }catch(error){output.textContent=error.message||'Layanan rute sedang tidak tersedia. Silakan buka lokasi pada peta untuk melihat arah.';output.className='route-result error';}
}

$('#searchInput').addEventListener('input',renderFacilities);
$('#districtFilter').addEventListener('change',renderFacilities);
$('#sortFilter').addEventListener('change',renderFacilities);
$('#mainNav').addEventListener('click',event=>{if(event.target.closest('a'))document.body.classList.remove('nav-open');});
document.querySelectorAll('.modal').forEach(modal=>modal.addEventListener('click',event=>{if(event.target===modal)modal.classList.remove('open');}));
init();
