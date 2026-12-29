// The sound at the end of a timer: three soft notes, made here so there is no file to load.
let audio: AudioContext | null = null;

/** Browsers only allow sound after a click, so Start calls this. */
export function prepareChime() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    /* no sound on this browser */
  }
}

export function chime() {
  prepareChime();
  if (!audio) return;
  const start = audio.currentTime + 0.05;
  [523.25, 659.25, 783.99].forEach((pitch, i) => {
    const note = audio!.createOscillator();
    const volume = audio!.createGain();
    const at = start + i * 0.28;
    note.frequency.value = pitch;
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(0.25, at + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 1.4);
    note.connect(volume).connect(audio!.destination);
    note.start(at);
    note.stop(at + 1.5);
  });
}
