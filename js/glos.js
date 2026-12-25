// Czat głosowy w pokoju: dźwięk leci bezpośrednio między urządzeniami (WebRTC), łącze w pokoju tylko ustawia połączenie (sygnalizacja).
// Mikrofon jest domyślnie wyłączony; włącza się tylko na czas trzymania przycisku (naciśnij i mów).
// Bezpośrednie połączenie pokazuje drugiej stronie adres IP (jak w każdej rozmowie WebRTC bez własnego przekaźnika); bez TURN czasem się nie uda w ogóle.
// Własny serwer STUN/TURN dopisuje się tu na początku, podobnie jak własny broker w SERWERY (js/lacze.js); te darmowe zostają jako zapas.
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];

/**
 * mojeId: własny identyfikator w pokoju (do ustalenia, kto dzwoni pierwszy).
 * wyslijSygnal(do, dane): wysyła sygnalizację do jednego gracza przez łącze pokoju.
 * wyciszeni: Set identyfikatorów graczy, których się nie słyszy (współdzielony z czatem tekstowym).
 */
export function createGlos(mojeId, wyslijSygnal, wyciszeni) {
  const polaczenia = new Map(); // id -> { pc, sender, audio, kolejkaIce }
  let localTrack = null, mowie = false;

  function nowePolaczenie(id) {
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const sender = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender;
    if (localTrack) sender.replaceTrack(localTrack).catch(() => {});
    const p = { pc, sender, audio: null, kolejkaIce: [] };
    pc.onicecandidate = e => { if (e.candidate) wyslijSygnal(id, { ice: e.candidate.toJSON() }); };
    pc.ontrack = e => {
      const a = p.audio ??= new Audio(); a.autoplay = true; a.srcObject = e.streams[0]; a.muted = wyciszeni?.has(id) ?? false;
    };
    polaczenia.set(id, p);
    return p;
  }

  async function polacz(id) {
    if (id === mojeId || polaczenia.has(id)) return;
    const p = nowePolaczenie(id);
    if (mojeId < id) { // niższy identyfikator dzwoni pierwszy, żeby uniknąć dwóch ofert naraz
      try { const oferta = await p.pc.createOffer(); await p.pc.setLocalDescription(oferta); wyslijSygnal(id, { sdp: oferta }); }
      catch (e) { console.warn(e); }
    }
  }
  function rozlacz(id) {
    const p = polaczenia.get(id); if (!p) return;
    p.pc.close(); p.audio?.remove(); polaczenia.delete(id);
  }
  async function odbierz(id, sygnal) {
    if (!sygnal || typeof sygnal !== 'object') return;
    let p = polaczenia.get(id) ?? nowePolaczenie(id);
    try {
      if (sygnal.sdp) {
        await p.pc.setRemoteDescription(sygnal.sdp);
        for (const c of p.kolejkaIce.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
        if (sygnal.sdp.type === 'offer') { const odp = await p.pc.createAnswer(); await p.pc.setLocalDescription(odp); wyslijSygnal(id, { sdp: odp }); }
      } else if (sygnal.ice) {
        if (p.pc.remoteDescription) await p.pc.addIceCandidate(sygnal.ice).catch(() => {}); else p.kolejkaIce.push(sygnal.ice);
      }
    } catch (e) { console.warn(e); }
  }
  /** Włącza/wyłącza mówienie; przy pierwszym włączeniu pyta o mikrofon. Zwraca false, gdy się nie udało. */
  async function mikrofon(wlacz) {
    if (wlacz && !localTrack) {
      try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); localTrack = s.getAudioTracks()[0]; }
      catch (e) { console.warn(e); return false; }
      for (const p of polaczenia.values()) p.sender.replaceTrack(localTrack).catch(() => {});
    }
    if (localTrack) localTrack.enabled = wlacz;
    mowie = wlacz && !!localTrack;
    return mowie === wlacz;
  }
  function wycisz(id, cicho) { const p = polaczenia.get(id); if (p?.audio) p.audio.muted = cicho; }
  function zniszcz() { for (const id of [...polaczenia.keys()]) rozlacz(id); localTrack?.stop(); localTrack = null; mowie = false; }
  return { polacz, rozlacz, odbierz, mikrofon, wycisz, zniszcz, get mowie() { return mowie; } };
}
