<script setup lang="ts">
import {CalendarDays,MapPin,Users,Sun,Waves,Leaf,LockKeyhole,Menu,X,Info} from 'lucide-vue-next'
import {dateKey,parseDate,addDays} from '~/composables/useRental'
useHead({title:'Casa Sol - Valeria del Mar | Tu estadía en la costa'})
const {data:photos}=useFetch<string[]>('/api/gallery',{default:()=>[],retry:0})
const menuOpen=ref(false)
const checkIn=ref(''),checkOut=ref(''),people=ref(2),message=ref('')
const minDate=dateKey(new Date())
const minOut=computed(()=>checkIn.value?dateKey(addDays(parseDate(checkIn.value),1)):minDate)
watch(checkIn,()=>{if(checkOut.value&&checkOut.value<minOut.value)checkOut.value='';message.value=''})
watch([checkOut,people],()=>message.value='')
const consult=()=>{
 if(!checkIn.value||!checkOut.value||checkOut.value<=checkIn.value){message.value='Seleccioná fechas válidas de ingreso y salida.';return}
 message.value='Esta es una vista de diseño. Cuando habilitemos el portal, podrás consultar la disponibilidad y solicitar tu reserva desde acá.'
}
</script>
<template>
<div class="sol-public">
  <div class="sol-preview"><LockKeyhole :size="15"/><span>Vista previa privada del futuro portal</span><NuxtLink to="/admin">Volver a administración</NuxtLink></div>
  <header class="sol-header" id="inicio">
    <a href="#inicio" class="sol-wordmark" aria-label="Casa Sol, inicio">
      <img src="/brand/casa-sol-seal.png" alt="Casa Sol, Valeria del Mar" width="70" height="70">
      <span class="sol-wordmark-text"><b>CASA SOL</b><small>VALERIA DEL MAR</small></span>
    </a>
    <button class="sol-mobile-menu" @click="menuOpen=!menuOpen" :aria-expanded="menuOpen" aria-label="Menú"><X v-if="menuOpen" :size="25"/><Menu v-else :size="25"/></button>
    <nav :class="{open:menuOpen}">
      <a href="#el-departamento" @click="menuOpen=false">El departamento</a><a href="#ubicacion" @click="menuOpen=false">Ubicación</a><a href="#reservas" class="sol-btn" @click="menuOpen=false">Consultar fechas</a>
    </nav>
  </header>
  <main class="sol-main">
    <section class="sol-hero">
      <div class="sol-hero-text">
        <p class="sol-kicker"><span></span> VALERIA DEL MAR · ARGENTINA</p>
        <h1>Tu pausa<br />cerca del <em>mar.</em></h1>
        <p>La unidad 5 está en el primer piso, con acceso por escalera.</p>
        <div class="sol-hero-actions"><a class="sol-btn" href="#reservas">Consultá disponibilidad</a><a class="sol-quiet-link" href="#el-departamento">Conocé Casa Sol</a></div>
      </div>
      <div class="sol-hero-media">
        <img v-if="photos?.length" :src="'/api/gallery/'+photos[0]" alt="Casa Sol en Valeria del Mar" fetchpriority="high">
        <img v-else src="/brand/costa.webp" alt="Ilustración fotográfica de dunas, pastos costeros y el mar al atardecer" width="1350" height="950" fetchpriority="high">
        <span v-if="!photos?.length" class="sol-photo-credit">Imagen ilustrativa del entorno</span>
        <div class="sol-seal-card"><img src="/brand/casa-sol-seal.png" alt="Sello de Casa Sol" width="170" height="170"></div>
      </div>
    </section>
    <section class="sol-reserve" id="reservas">
      <div class="sol-reserve-title"><h2>Planeá tu estadía</h2><p>Elegí tus fechas para consultar disponibilidad.</p></div>
      <form class="sol-reserve-form" @submit.prevent="consult">
        <label><span><CalendarDays :size="17"/> Ingreso</span><input v-model="checkIn" type="date" :min="minDate" required></label>
        <label><span><CalendarDays :size="17"/> Salida</span><input v-model="checkOut" type="date" :min="minOut" required></label>
        <label><span><Users :size="17"/> Huéspedes</span><input v-model.number="people" type="number" min="1" required></label>
        <button class="sol-btn" type="submit">Consultar</button>
      </form>
      <p v-if="message" class="sol-form-message" role="status"><Info :size="18"/>{{message}}</p>
    </section>
    <section class="sol-intro" id="el-departamento">
      <div class="sol-intro-copy">
        <p class="sol-kicker"><span></span> EL DEPARTAMENTO · UNIDAD 5</p>
        <h2>Un lugar para sentirte<br class="hide-mobile"/> como en casa.</h2>
        <p>Casa Sol está en Valeria del Mar, uno de esos rincones de la costa donde el aire de mar y los días tranquilos invitan a desconectar.</p>
        <a class="sol-quiet-link" href="#complejo">Conocé los espacios del complejo</a>
      </div>
      <div class="sol-values">
        <div><span class="sol-value-icon"><Waves :size="26" stroke-width="1.5"/></span><div><h3>El mar</h3><p>Tiempo para salir, caminar y disfrutar de la costa.</p></div></div>
        <div><span class="sol-value-icon"><Leaf :size="26" stroke-width="1.5"/></span><div><h3>La naturaleza</h3><p>Una pausa entre la arena y el verde.</p></div></div>
        <div><span class="sol-value-icon"><Sun :size="26" stroke-width="1.5"/></span><div><h3>Tu tiempo</h3><p>Una estadía a tu propio ritmo.</p></div></div>
      </div>
    </section>
    <PortalGallery v-if="photos?.length" :photos="photos"/>
    <PortalAmenities/>
    <section class="sol-location" id="ubicacion">
      <div><MapPin :size="29" stroke-width="1.5"/><p class="sol-kicker">COSTA ATLÁNTICA</p><h2>Valeria del Mar</h2><p>Partido de Pinamar, Buenos Aires, Argentina.</p></div>
      <div class="sol-location-art" aria-hidden="true"><div class="sol-location-sun"></div><div class="sol-location-horizon"></div><div class="sol-location-dune"></div></div>
    </section>
  </main>
  <footer class="sol-footer">
    <div class="sol-footer-brand"><img src="/brand/casa-sol-seal.png" alt="" width="66" height="66"><div>CASA SOL<small>VALERIA DEL MAR</small></div></div>
    <p>Valeria del Mar, Buenos Aires</p>
    <NuxtLink to="/admin">Administración privada</NuxtLink>
  </footer>
</div>
</template>
<style scoped>
.sol-public{--sol-ivory:#f8f3e9;--sol-paper:#fffdf7;--sol-sage:#63796e;--sol-dark:#3c5146;--sol-gold:#b98b43;--sol-border:#e2d8c7;background:var(--sol-ivory);color:var(--sol-dark);font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;min-height:100vh;scroll-behavior:smooth}.sol-public h1,.sol-public h2{font-family:Georgia,"Times New Roman",serif;font-weight:400;letter-spacing:-.035em}.sol-preview{display:flex;justify-content:center;align-items:center;gap:8px;background:#52665b;color:#f9f5e9;font-size:13px;padding:10px 18px;flex-wrap:wrap}.sol-preview a{margin-left:12px;text-decoration:underline;text-underline-offset:3px}.sol-header{max-width:1380px;margin:0 auto;padding:24px 48px;display:flex;align-items:center;justify-content:space-between;gap:24px}.sol-wordmark{display:flex;align-items:center;gap:13px;flex-shrink:0}.sol-wordmark img,.sol-footer-brand img{object-fit:contain;border-radius:50%;width:64px;height:64px}.sol-wordmark-text b{display:block;font-size:24px;font-weight:450;letter-spacing:.18em}.sol-wordmark-text small{display:block;font-size:10px;letter-spacing:.24em;margin-top:5px;font-weight:550}.sol-header nav{display:flex;gap:29px;align-items:center;font-size:15px}.sol-header nav>a:not(.sol-btn):hover,.sol-quiet-link:hover{color:#a07837}.sol-btn{background:var(--sol-sage);color:white;border:1px solid var(--sol-sage);padding:14px 23px;font-size:15px;font-weight:650;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;min-height:49px;transition:.15s;white-space:nowrap}.sol-btn:hover{background:#465c50;border-color:#465c50}.sol-main{max-width:1380px;margin:auto;padding:0 48px 70px}.sol-hero{display:grid;grid-template-columns:.89fr 1.11fr;min-height:550px;gap:44px;align-items:center;padding:9px 0 0}.sol-hero-text{padding:28px 0 58px 8px;max-width:570px}.sol-kicker{display:flex;align-items:center;gap:9px;letter-spacing:.19em;font-size:12px;font-weight:650;color:#8b713d;margin-bottom:21px}.sol-kicker span{width:24px;height:1px;background:var(--sol-gold)}.sol-hero h1{font-size:clamp(60px,6.8vw,105px);line-height:.98;margin:0 0 28px;color:#3c5146}.sol-hero h1 em{color:#ac8140;font-weight:400}.sol-hero-text>p:not(.sol-kicker){font-size:18px;line-height:1.65;color:#69766a;max-width:450px;margin-bottom:28px}.sol-hero-actions{display:flex;flex-wrap:wrap;gap:20px;align-items:center}.sol-quiet-link{color:var(--sol-dark);border-bottom:1px solid #c4a76a;padding:5px 0;font-size:15px;font-weight:600}.sol-hero-media{position:relative;height:550px;align-self:stretch;min-height:420px;background:#dfd6c1;border-radius:170px 7px 7px 7px;overflow:visible}.sol-hero-media>img{display:block;width:100%;height:100%;object-fit:cover;object-position:center;border-radius:inherit}.sol-photo-credit{position:absolute;bottom:13px;right:14px;font-size:11px;color:#fffdf5;background:#30483ca0;padding:5px 9px;border-radius:3px}.sol-seal-card{position:absolute;bottom:27px;left:-55px;width:135px;height:135px;display:grid;place-items:center;background:#faf4e8;border-radius:50%;border:1px solid #ded5c2;box-shadow:0 8px 30px #273a2922;z-index:1;padding:9px}.sol-seal-card img{width:100%;height:100%;object-fit:contain}.sol-reserve{scroll-margin-top:20px;position:relative;z-index:2;margin:31px 0 90px;padding:25px 27px;display:grid;grid-template-columns:1fr 2.4fr;align-items:center;gap:23px;background:var(--sol-paper);border:1px solid var(--sol-border);box-shadow:0 12px 35px #5a533811;border-radius:7px}.sol-reserve h2{font-size:29px;line-height:1.12}.sol-reserve-title p{font-size:14px;line-height:1.4;margin-top:7px;color:#788174}.sol-reserve-form{display:grid;grid-template-columns:1.25fr 1.25fr .75fr auto;gap:12px;align-items:end}.sol-reserve-form label{display:grid;gap:7px;min-width:0}.sol-reserve-form label>span{display:flex;align-items:center;gap:6px;font-size:14px;color:#58695e;font-weight:600}.sol-reserve-form input{border:1px solid #dcd3c3;color:#41574b;background:#fffefb;width:100%;min-width:0;padding:12px 10px;min-height:49px;border-radius:4px;font-size:15px}.sol-reserve-form .sol-btn{min-height:49px}.sol-form-message{grid-column:1/-1;color:#725d36;display:flex;gap:10px;align-items:flex-start;padding:11px 14px;background:#f6eddb;border:1px solid #e7d8b4;border-radius:4px;font-size:14px;line-height:1.5}.sol-form-message svg{flex:none}.sol-intro{display:grid;grid-template-columns:1.2fr .8fr;gap:85px;margin:0 14px 80px;scroll-margin-top:30px;align-items:center}.sol-intro h2,.sol-location h2{font-size:clamp(36px,4.1vw,57px);line-height:1.1;margin-bottom:21px}.sol-intro-copy>p:not(.sol-kicker){font-size:17px;line-height:1.75;color:#677467;max-width:575px;margin-bottom:13px}.sol-intro-copy .sol-secondary{font-size:15px;color:#7d867a}.sol-values{display:grid;gap:20px}.sol-values>div{display:flex;gap:17px;align-items:flex-start;padding-bottom:19px;border-bottom:1px solid #ded6c7}.sol-values>div:last-child{border-bottom:0;padding-bottom:0}.sol-values h3{font-family:Georgia,serif;font-weight:400;font-size:24px;margin-bottom:5px}.sol-values p{color:#69786b;font-size:15px;line-height:1.5}.sol-value-icon{color:#a88443;background:#f3e9d5;border:1px solid #e5d5b7;border-radius:50%;height:50px;width:50px;display:grid;place-items:center;flex:none}.sol-location{scroll-margin-top:20px;position:relative;display:flex;justify-content:space-between;align-items:center;min-height:250px;background:#e8e9dd;border:1px solid #dbddcf;border-radius:7px;padding:35px 43px;overflow:hidden}.sol-location>div:first-child{z-index:1}.sol-location svg{color:#917b46;margin-bottom:15px}.sol-location .sol-kicker{margin-bottom:10px}.sol-location h2{margin-bottom:10px;font-size:44px}.sol-location p:not(.sol-kicker){font-size:16px;color:#5b6c5d}.sol-location-art{position:absolute;right:0;bottom:0;width:42%;height:100%;overflow:hidden;opacity:.79}.sol-location-sun{position:absolute;width:115px;height:115px;background:#d8b275;border-radius:50%;right:22%;top:21%}.sol-location-horizon{position:absolute;width:115%;height:65%;background:#a3b4a3;bottom:-32%;right:-8%;border-radius:50% 60% 0 0;transform:rotate(-10deg)}.sol-location-dune{position:absolute;width:115%;height:72%;background:#c4c9b3;bottom:-40%;right:-12%;border-radius:52% 60% 0 0;transform:rotate(10deg)}.sol-footer{display:flex;align-items:center;justify-content:space-between;border-top:1px solid #e5dac8;gap:25px;padding:32px max(48px,calc((100% - 1284px)/2));background:#f0eadf;color:#6b786b;font-size:14px}.sol-footer-brand{display:flex;gap:11px;align-items:center;font-size:19px;letter-spacing:.17em;font-weight:500;color:#485c4f;white-space:nowrap}.sol-footer-brand small{display:block;font-size:9px;letter-spacing:.2em;margin-top:6px}.sol-footer>a{color:#567263;text-decoration:underline;text-underline-offset:3px}.sol-mobile-menu{display:none;border:0;background:none;color:#52665b}
@media(max-width:1050px){.sol-header{padding:21px 30px}.sol-main{padding:0 30px 55px}.sol-hero{gap:30px;min-height:460px}.sol-hero-media{height:470px;border-radius:120px 5px 5px 5px}.sol-hero h1{font-size:clamp(56px,7vw,78px)}.sol-reserve{grid-template-columns:1fr;gap:17px;margin-bottom:65px}.sol-intro{gap:40px;margin:0 5px 65px}.sol-footer{padding:25px 30px}.sol-header nav{gap:20px}.sol-hero-actions{gap:13px}.sol-btn{padding:12px 15px}}
@media(max-width:700px){.sol-preview{font-size:11px;gap:6px;padding:9px 10px}.sol-preview a{margin-left:5px}.sol-header{padding:16px 18px;position:relative;gap:8px}.sol-wordmark img{width:51px;height:51px}.sol-wordmark{gap:9px}.sol-wordmark-text b{font-size:20px;letter-spacing:.14em}.sol-wordmark-text small{font-size:9px;letter-spacing:.2em}.sol-mobile-menu{display:block}.sol-header nav{display:none;position:absolute;top:100%;left:15px;right:15px;z-index:5;padding:16px;background:#fffcf4;border:1px solid #ded3c1;border-radius:5px;box-shadow:0 12px 22px #0001;align-items:stretch;gap:16px}.sol-header nav.open{display:flex;flex-direction:column}.sol-main{padding:0 18px 38px}.sol-hero{display:flex;flex-direction:column;gap:16px;align-items:stretch;min-height:0}.sol-hero-text{padding:26px 3px 4px}.sol-kicker{font-size:10px;margin-bottom:15px;letter-spacing:.16em}.sol-hero h1{font-size:clamp(55px,13vw,78px);margin-bottom:16px}.sol-hero-text>p:not(.sol-kicker){font-size:16px;margin-bottom:23px}.sol-hero-actions .sol-btn,.sol-btn{font-size:14px;padding:12px 14px}.sol-hero-media{height:330px;min-height:0;border-radius:90px 5px 5px 5px}.sol-seal-card{width:92px;height:92px;bottom:15px;left:12px;padding:4px}.sol-photo-credit{font-size:10px;right:7px;bottom:9px}.sol-reserve{margin:17px 0 55px;padding:21px 16px;gap:17px}.sol-reserve h2{font-size:27px}.sol-reserve-form{grid-template-columns:1fr 1fr;gap:12px}.sol-reserve-form label>span{font-size:13px}.sol-reserve-form input{font-size:16px;padding:9px 8px}.sol-reserve-form button{min-height:48px;align-self:end}.sol-intro{display:block;margin:0 4px 50px}.sol-intro h2{font-size:39px;margin-bottom:15px}.sol-intro-copy>p:not(.sol-kicker){font-size:16px}.hide-mobile{display:none}.sol-values{margin-top:32px;gap:17px}.sol-values>div{padding-bottom:15px}.sol-location{padding:27px 22px;min-height:217px}.sol-location-art{width:55%;opacity:.4}.sol-location-sun{width:78px;height:78px;top:30%}.sol-location h2{font-size:37px}.sol-location p:not(.sol-kicker){max-width:225px}.sol-footer{padding:25px 20px;flex-wrap:wrap;gap:17px}.sol-footer p{display:none}.sol-footer-brand{font-size:16px}.sol-footer-brand img{width:49px;height:49px}.sol-footer>a{font-size:12px}}
</style>
