const SOUND_SEQUENCES = {
  freezeActivated: [420, 620, 920],
  freezeExpired: [820, 560, 360],
  powerUp: [580, 820, 1120]
};

export class SoundEffects {
  constructor() {
    this.context = null;
  }

  play(name) {
    const frequencies = SOUND_SEQUENCES[name];
    if (!frequencies) throw new Error(`Unknown sound effect: ${name}`);

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    if (!this.context) this.context = new AudioContext();

    const playSequence = () => {
      const start = this.context.currentTime;
      frequencies.forEach((frequency, index) => {
        const noteStart = start + index * 0.075;
        const oscillator = this.context.createOscillator();
        const envelope = this.context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, noteStart);
        envelope.gain.setValueAtTime(0.0001, noteStart);
        envelope.gain.exponentialRampToValueAtTime(0.09, noteStart + 0.012);
        envelope.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.12);
        oscillator.connect(envelope);
        envelope.connect(this.context.destination);
        oscillator.start(noteStart);
        oscillator.stop(noteStart + 0.125);
      });
    };

    if (this.context.state === "suspended") {
      this.context.resume().then(playSequence).catch((error) => {
        console.error("Unable to resume audio for game sound effects.", error);
      });
    } else {
      playSequence();
    }
    return true;
  }
}
