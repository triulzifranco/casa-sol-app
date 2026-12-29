<template>
  <section id="complejo" aria-labelledby="titulo-complejo">
    <p>ESPACIOS COMPARTIDOS</p>
    <h2 id="titulo-complejo">Para disfrutar <em>en el complejo</em></h2>
    <ul>
      <li>
        <svg viewBox="0 0 80 64" aria-hidden="true">
          <path d="M25 41V19a6 6 0 0 1 12 0M45 41V19a6 6 0 0 1 12 0M25 25h20M25 33h20"/>
          <path class="accent" d="M8 43q8-6 16 0t16 0 16 0 16 0M8 52q8-6 16 0t16 0 16 0 16 0"/>
        </svg>
        Pileta templada
      </li>
      <li>
        <svg viewBox="0 0 80 64" aria-hidden="true">
          <path d="M17 25h46a23 20 0 0 1-46 0ZM21 31h38M33 44l-7 14m21-14 7 14M30 51h20M11 25h6m46 0h6"/>
          <path class="accent" d="M31 18c4-5-5-6 0-11m9 11c5-6-5-8 0-15m9 15c4-5-5-6 0-11"/>
        </svg>
        Parrillero
      </li>
      <li>
        <svg viewBox="0 0 80 64" aria-hidden="true">
          <path d="M29 56V27m0 12-8-8m8 2 7-7M17 43a12 12 0 0 1-4-21 16 16 0 0 1 32 0 12 12 0 0 1-5 21M55 56V37m-5 8h18l-8-12h5L55 17l-6 10"/>
          <path class="accent" d="M8 56h64M16 55l-3-5m3 5 3-5m23 5 3-5"/>
        </svg>
        Parque amplio
      </li>
      <li>
        <svg viewBox="0 0 80 64" aria-hidden="true">
          <path d="M7 56 19 12h42l12 44M19 12l8 44m34-44-8 44M13 35h10m34 0h10M5 56h24m22 0h24"/>
          <path class="accent" d="M32 12v30m16-30v30m-19 0h22v4H29z"/>
        </svg>
        Juegos infantiles
      </li>
    </ul>
  </section>
</template>

<style scoped>
section {
  scroll-margin-top: 24px;
  margin-bottom: clamp(40px, 6vw, 84px);
  padding: clamp(36px, 5vw, 68px) 4%;
  background: #354f45;
  color: var(--sol-paper);
  border-radius: 8px;
  text-align: center;
}
p {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  color: #ecd09a;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: .18em;
}
p::before, p::after { content: ''; width: 30px; height: 1px; background: currentColor }
h2 { margin: 15px 0 0; font: 400 clamp(32px, 4vw, 52px)/1.1 Georgia, serif; letter-spacing: -.035em }
em { color: #f3d6a2 }
ul {
  list-style: none;
  padding: 0;
  margin: clamp(28px, 4vw, 50px) 0 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
}
li { padding: 4px; font: 400 clamp(18px, 2vw, 25px)/1.2 Georgia, serif; text-wrap: balance }
li + li { border-left: 1px solid #ffffff38 }
svg {
  display: block;
  width: clamp(60px, 6vw, 80px);
  margin: 0 auto 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.accent { stroke: #edc47c }
@media (max-width: 760px) {
  em { display: block }
  ul { grid-template-columns: repeat(2, 1fr); row-gap: 28px }
  li:nth-child(odd) { border: none }
}
</style>
