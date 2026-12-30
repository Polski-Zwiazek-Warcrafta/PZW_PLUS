<template>
  <div class="art" aria-hidden="true">
    <img
      src="../../assets/wieza.png"
      alt=""
      style="left: 0%; top: 6%; width: 21.7%; height: 97.7%"
    />
    <img
      src="../../assets/drzewiec.png"
      alt=""
      style="left: 67.9%; top: 5%; width: 32.1%; height: 94.7%"
    />
    <img
      src="../../assets/ogien.png"
      alt=""
      style="left: 17.6%; top: 4%; width: 23.1%; height: 60.7%"
    />
    <img
      src="../../assets/graczreakcja.png"
      alt=""
      style="left: 26.7%; top: 0.7%; width: 50.8%; height: 98.7%; mix-blend-mode: normal"
    />
    <img
      src="../../assets/peon.png"
      alt=""
      style="left: 7.8%; top: 48.3%; width: 23.1%; height: 52.3%"
    />
  </div>
</template>
<style scoped>
.art {
  position: relative;
  align-self: end;
  width: min(51%, 756px);
  aspect-ratio: 756/300;
  flex: none;
}
.art img {
  position: absolute;
  object-fit: contain;
  mix-blend-mode: screen;
}
@media (max-width: 680px) {
  .art {
    width: 100%;
  }
}
</style>
